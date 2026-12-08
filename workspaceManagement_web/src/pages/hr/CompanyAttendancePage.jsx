import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import {
  fetchCompanyAttendance,
  getAttendancePhotoUri,
  markAttendanceAsNonAttendance,
} from '../../services/attendanceApi';
import { fetchHrLeaves } from '../../services/leaveApi';
import { PUNCH_DUTY_ROLES, isOnApprovedLeave, isWeekday } from '../../utils/attendanceStats';
import { formatDate, todayStr } from '../../utils/dates';
import DateStepper from '../../components/common/DateStepper';
import { Page } from '../../components/layout/AppShell';
import {
  Alert,
  Button,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  Icon,
  IconButton,
  Loader,
  Modal,
  StatusBadge,
  useInlineFeedback,
  InlineFeedback,
} from '../../components/ui';

// Web port of CompanyAttendanceScreen: company attendance and approved leave
// are read from the backend; missing punches are synthesized for elapsed workdays.
const CompanyAttendancePage = () => {
  const { feedback: actionFeedback, showFeedback, clearFeedback } = useInlineFeedback();
  const { currentUser } = useAuth();
  const { users, loading, error } = useCompanyUsers();
  const today = todayStr();
  const me = currentUser?.id || currentUser?.email;

  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [logs, setLogs] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [trackingStart, setTrackingStart] = useState(today);
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [attendanceError, setAttendanceError] = useState('');
  const [selectedPhotoId, setSelectedPhotoId] = useState(null);
  const [attendanceToVoid, setAttendanceToVoid] = useState(null);
  const [busyAttendanceId, setBusyAttendanceId] = useState(null);

  const refresh = useCallback(async () => {
    if (!currentUser?.email) {
      setAttendanceError('The HR account is missing its email address.');
      setLoadingAttendance(false);
      return;
    }

    setLoadingAttendance(true);
    try {
      const [attendance, companyLeaves] = await Promise.all([
        fetchCompanyAttendance(currentUser.email, selectedDate),
        fetchHrLeaves(currentUser.email),
      ]);
      setLogs(attendance.records);
      setTrackingStart(attendance.trackingStart || today);
      setLeaves(companyLeaves);
      setAttendanceError('');
    } catch (err) {
      setAttendanceError(err.message || 'Could not load company attendance from the database.');
    } finally {
      setLoadingAttendance(false);
    }
  }, [currentUser?.email, selectedDate, today]);

  const confirmNonAttendance = async () => {
    if (!attendanceToVoid || !currentUser?.email) return;

    setBusyAttendanceId(attendanceToVoid.id);
    clearFeedback();
    try {
      await markAttendanceAsNonAttendance({
        hrEmail: currentUser.email,
        userEmail: attendanceToVoid.userId,
        date: attendanceToVoid.date,
      });
      setAttendanceToVoid(null);
      showFeedback(
        'success',
        'Attendance Updated',
        `${attendanceToVoid.userName}'s attendance punches were removed. The employee now appears as absent or on approved leave.`
      );
      await refresh();
    } catch (err) {
      showFeedback('danger', 'Attendance Update Failed', err.message || 'Could not update this attendance record.');
    } finally {
      setBusyAttendanceId(null);
    }
  };

  useEffect(() => {
    refresh();
  }, [refresh]);

  const dateLogs = useMemo(() => {
    const real = logs
      .filter((l) => l.date === selectedDate && String(l.userId).toLowerCase() !== String(me).toLowerCase())
      .map((l) => {
        const verified = l.status === 'PRESENT';
        const user = users.find((item) => String(item.email || item.id).toLowerCase() === String(l.userId).toLowerCase());
        return {
          ...l,
          department: l.department || user?.title || user?.department || '',
          ...(!verified && isOnApprovedLeave(leaves, l.userId, selectedDate)
            ? { status: 'ON_LEAVE', statusCategory: 'APPROVED LEAVE' }
            : {}),
        };
      });
    const seen = new Set(real.map((l) => String(l.userId).toLowerCase()));
    const synth = [];
    if (selectedDate >= trackingStart && selectedDate <= today && isWeekday(selectedDate)) {
      users
        .filter(
          (u) =>
            u.isActive !== false &&
            PUNCH_DUTY_ROLES.includes(u.role) &&
            String(u.email || u.id).toLowerCase() !== String(me).toLowerCase() &&
            !seen.has(String(u.email || u.id).toLowerCase())
        )
        .forEach((u) => {
          const userId = u.email || u.id;
          const onLeave = isOnApprovedLeave(leaves, userId, selectedDate);
          synth.push({
            id: `SYNTH-${userId}-${selectedDate}`,
            userId,
            userName: u.name,
            department: u.title || '',
            date: selectedDate,
            status: onLeave ? 'ON_LEAVE' : 'ABSENT',
            statusCategory: onLeave ? 'APPROVED LEAVE' : 'UNEXCUSED ABSENT',
            synthesized: true,
          });
        });
    }
    return [...real, ...synth];
  }, [logs, users, leaves, selectedDate, today, me, trackingStart]);

  const lists = useMemo(
    () => ({
      present: dateLogs.filter((l) => l.status === 'PRESENT'),
      open: dateLogs.filter((l) => l.status === 'PRESENT' && !l.checkOutTime),
      absent: dateLogs.filter((l) => l.status === 'ABSENT' || l.status === 'ON_LEAVE'),
    }),
    [dateLogs]
  );

  const pills = [
    { id: 'ALL', label: 'All', count: dateLogs.length },
    { id: 'PRESENT', label: 'Present', count: lists.present.length },
    { id: 'OPEN', label: 'Open Punch', count: lists.open.length },
    { id: 'ABSENT', label: 'Absent/Leave', count: lists.absent.length },
  ];

  const sections = [
    (selectedStatus === 'ALL' || selectedStatus === 'PRESENT') && { key: 'p', title: 'PRESENT & VERIFIED', tone: 'success', data: lists.present },
    selectedStatus === 'OPEN' && { key: 'o', title: 'OPEN PUNCH SESSIONS', tone: 'info', data: lists.open },
    (selectedStatus === 'ALL' || selectedStatus === 'ABSENT') && { key: 'a', title: 'ABSENT & LEAVE LOGS', tone: 'danger', data: lists.absent },
  ].filter((s) => s && s.data.length > 0);

  const displayDate = `${formatDate(selectedDate)}${selectedDate === today ? ' (Today)' : ''}`;

  return (
    <Page
      eyebrow="Human Resources"
      title="Company-Wide Attendance Log"
      actions={
        <IconButton icon="refresh" label="Reload punch logs" onClick={refresh} />
      }
    >
      <DateStepper value={selectedDate} onChange={setSelectedDate} label="Filter company attendance by date" />

      <ChipGroup className="mb-12">
        {pills.map((p) => (
          <Chip key={p.id} variant="pill" label={p.label} count={p.count} selected={selectedStatus === p.id} onClick={() => setSelectedStatus(p.id)} />
        ))}
      </ChipGroup>

      {Boolean(error) && <Alert tone="danger" title="Could not load the company roster">{error}</Alert>}
      {Boolean(attendanceError) && <Alert tone="danger" title="Could not load company attendance">{attendanceError}</Alert>}
      <InlineFeedback feedback={actionFeedback} />

      {loading || loadingAttendance ? (
        <Loader label="Loading attendance…" />
      ) : sections.length === 0 ? (
        <EmptyState icon="time" title="No records" message={`No attendance punches recorded for ${displayDate}.`} />
      ) : (
        sections.map((s) => (
          <section key={s.key} className="dir-section">
            <h3 className={`dir-section-title tone-text-${s.tone}`}>
              {s.title} ({s.data.length})
            </h3>
            <ul className="log-grid hr-attendance-grid">
              {s.data.map((item) => (
                <li key={item.id} className="log-card">
                  <div className="log-top">
                    <div>
                      <div className="list-item-title">{item.userName}</div>
                      <div className="list-item-sub">{item.department}</div>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="log-details">
                    <span>
                      <Icon name="time" size={13} />
                      {item.status === 'ON_LEAVE'
                        ? 'Approved Leave — No Punch Required'
                        : item.synthesized
                        ? 'No Punch Recorded'
                        : `${item.checkInTime || 'No Punch'} ${item.checkOutTime ? `→ ${item.checkOutTime}` : '• Open'}`}
                    </span>
                    <span>
                      <Icon name="location" size={13} />
                      {item.status === 'ON_LEAVE' || item.synthesized
                        ? '—'
                        : item.distanceMeters !== undefined
                        ? `${item.distanceMeters}m radius`
                        : 'Manual Log'}
                    </span>
                  </div>
                  {item.checkInPhotoId && (
                    <button className="btn btn-outline btn-xs mt-8" type="button" onClick={() => setSelectedPhotoId(item.checkInPhotoId)}>
                      View Check-in Photo
                    </button>
                  )}
                  {item.status === 'PRESENT' && !item.synthesized && (
                    <Button
                      className="mt-8"
                      size="sm"
                      variant="danger"
                      loading={busyAttendanceId === item.id}
                      disabled={busyAttendanceId !== null}
                      onClick={() => setAttendanceToVoid(item)}
                    >
                      Mark as Non-attendance
                    </Button>
                  )}
                  {Boolean(item.absenceReason) && <p className="note-box tone-danger">Reason: {item.absenceReason}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <p className="footer-note">
        <Icon name="checkmark" size={14} /> Total Displayed: {dateLogs.length} Records • Attendance is synced with the company database.
      </p>
      <Modal open={Boolean(selectedPhotoId)} title="Attendance Check-in Photo" onClose={() => setSelectedPhotoId(null)} width={760}>
        {selectedPhotoId && (
          <img
            src={getAttendancePhotoUri(selectedPhotoId, currentUser?.email || '')}
            alt="Employee check-in"
            style={{ display: 'block', maxWidth: '100%', maxHeight: '70vh', margin: '0 auto' }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(attendanceToVoid)}
        title="Mark as Non-attendance?"
        message={
          attendanceToVoid
            ? `Permanently remove ${attendanceToVoid.userName}'s attendance punches for ${formatDate(attendanceToVoid.date)}? The employee will then appear as absent unless approved leave applies.`
            : ''
        }
        confirmLabel="Mark as Non-attendance"
        tone="danger"
        loading={busyAttendanceId !== null}
        onCancel={() => setAttendanceToVoid(null)}
        onConfirm={confirmNonAttendance}
      />
    </Page>
  );
};

export default CompanyAttendancePage;
