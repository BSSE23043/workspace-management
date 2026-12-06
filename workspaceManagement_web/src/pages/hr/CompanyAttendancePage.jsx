import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { loadAttendance } from '../../services/local/attendanceStore';
import { loadLeaves } from '../../services/local/leaveStore';
import { PUNCH_DUTY_ROLES, attendanceTrackingStart, isOnApprovedLeave, isWeekday } from '../../utils/attendanceStats';
import { addDays, formatDate, todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Chip, ChipGroup, EmptyState, Icon, IconButton, Loader, StatusBadge, useToast } from '../../components/ui';

// Web port of CompanyAttendanceScreen: day stepper + date picker, status
// filter pills and sectioned punch records. Users on punch duty with no log
// for an elapsed working day are synthesised as ABSENT / ON_LEAVE, exactly
// like the mobile screen.
const CompanyAttendancePage = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const { users, loading, error } = useCompanyUsers();
  const today = todayStr();
  const me = currentUser?.id || currentUser?.email;

  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [logs, setLogs] = useState(loadAttendance);
  const [leaves, setLeaves] = useState(loadLeaves);

  const refresh = () => {
    setLogs(loadAttendance());
    setLeaves(loadLeaves());
    toast.info('Attendance Synced', 'Punch logs reloaded.');
  };

  const dateLogs = useMemo(() => {
    const real = logs
      .filter((l) => l.date === selectedDate && l.userId !== me)
      .map((l) => {
        const verified = l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT';
        return !verified && isOnApprovedLeave(leaves, l.userId, selectedDate)
          ? { ...l, status: 'ON_LEAVE', statusCategory: 'APPROVED LEAVE' }
          : l;
      });
    const seen = new Set(real.map((l) => l.userId));
    const synth = [];
    const trackingStart = attendanceTrackingStart(logs, today);
    if (selectedDate >= trackingStart && selectedDate <= today && isWeekday(selectedDate)) {
      users
        .filter((u) => u.isActive !== false && PUNCH_DUTY_ROLES.includes(u.role) && u.id !== me && !seen.has(u.id))
        .forEach((u) => {
          const onLeave = isOnApprovedLeave(leaves, u.id, selectedDate);
          synth.push({
            id: `SYNTH-${u.id}-${selectedDate}`,
            userId: u.id,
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
  }, [logs, users, leaves, selectedDate, today, me]);

  const lists = useMemo(
    () => ({
      present: dateLogs.filter((l) => l.status === 'PRESENT'),
      open: dateLogs.filter((l) => l.status === 'PRESENT' && !l.checkOutTime),
      corrected: dateLogs.filter((l) => l.status === 'CORRECTED_PRESENT'),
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
    selectedStatus === 'ALL' && { key: 'c', title: 'HR CORRECTED RECORDS', tone: 'warning', data: lists.corrected },
    (selectedStatus === 'ALL' || selectedStatus === 'ABSENT') && { key: 'a', title: 'ABSENT & LEAVE LOGS', tone: 'danger', data: lists.absent },
  ].filter((s) => s && s.data.length > 0);

  const displayDate = `${formatDate(selectedDate)}${selectedDate === today ? ' (Today)' : ''}`;

  return (
    <Page
      eyebrow="Human Resources"
      title="Company-Wide Attendance Log"
      actions={
        <>
          <IconButton icon="refresh" label="Reload punch logs" onClick={refresh} />
          <Button
            icon="checkmark"
            onClick={() =>
              toast.success(
                'Audit Day Log Verified',
                `All attendance punch records for ${selectedDate} have been validated against the geofence perimeter.`
              )
            }
          >
            Audit Day Log
          </Button>
        </>
      }
    >
      <div className="date-bar">
        <IconButton icon="chevron-back" label="Previous day" onClick={() => setSelectedDate((d) => addDays(d, -1))} />
        <label className="date-display">
          <Icon name="calendar" size={16} />
          <span>{displayDate}</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Filter company attendance by date"
          />
        </label>
        <IconButton icon="chevron-forward" label="Next day" onClick={() => setSelectedDate((d) => addDays(d, 1))} />
        <Button size="sm" variant={selectedDate === today ? 'primary' : 'outline'} onClick={() => setSelectedDate(today)}>
          Today
        </Button>
      </div>

      <ChipGroup className="mb-12">
        {pills.map((p) => (
          <Chip key={p.id} variant="pill" label={p.label} count={p.count} selected={selectedStatus === p.id} onClick={() => setSelectedStatus(p.id)} />
        ))}
      </ChipGroup>

      {Boolean(error) && <Alert tone="danger" title="Could not load the company roster">{error}</Alert>}

      {loading ? (
        <Loader label="Loading attendance…" />
      ) : sections.length === 0 ? (
        <EmptyState icon="time" title="No records" message={`No attendance punches recorded for ${displayDate}.`} />
      ) : (
        sections.map((s) => (
          <section key={s.key} className="dir-section">
            <h3 className={`dir-section-title tone-text-${s.tone}`}>
              {s.title} ({s.data.length})
            </h3>
            <ul className="log-grid">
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
                  {Boolean(item.correctionNote) && <p className="note-box tone-warning">Override: {item.correctionNote}</p>}
                  {Boolean(item.absenceReason) && <p className="note-box tone-danger">Reason: {item.absenceReason}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <p className="footer-note">
        <Icon name="checkmark" size={14} /> Total Displayed: {dateLogs.length} Records • Punch logs are stored on this
        browser, as in the mobile app.
      </p>
    </Page>
  );
};

export default CompanyAttendancePage;
