import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useMyTeam from '../../hooks/useMyTeam';
import { loadAttendance } from '../../services/local/attendanceStore';
import { loadLeaves } from '../../services/local/leaveStore';
import { isOnApprovedLeave } from '../../utils/attendanceStats';
import { todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import DateStepper from '../../components/common/DateStepper';
import downloadCsv from '../../components/common/downloadCsv';
import { Alert, Button, Chip, ChipGroup, EmptyState, Icon, Loader, StatusBadge, useToast } from '../../components/ui';

// Web port of TeamAttendanceScreen: the manager's direct reports for a day,
// grouped into checked-in / on approved leave / unexcused absent, plus a real
// CSV export of the day's report.
const TeamAttendancePage = () => {
  const toast = useToast();
  const { team, loading, error } = useMyTeam();
  const [logs] = useState(loadAttendance);
  const [leaves] = useState(loadLeaves);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [activeFilter, setActiveFilter] = useState('ALL');

  const rows = useMemo(() => {
    const dayLogs = logs.filter((l) => l.date === selectedDate);
    return team.map((u) => {
      const log = dayLogs.find((l) => l.userId === u.id && (l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT'));
      if (log) {
        return {
          id: u.id,
          name: u.name,
          title: u.title,
          status: 'PRESENT',
          checkIn: `${log.checkInTime || 'Checked In'}${log.checkOutTime ? ` → ${log.checkOutTime}` : ''}`,
          distance: log.distanceMeters != null ? `${log.distanceMeters}m` : '—',
        };
      }
      if (isOnApprovedLeave(leaves, u.id, selectedDate)) {
        return { id: u.id, name: u.name, title: u.title, status: 'ON_LEAVE', checkIn: 'Approved Leave', distance: 'Excused' };
      }
      return { id: u.id, name: u.name, title: u.title, status: 'ABSENT', checkIn: 'No Punch Recorded', distance: '—' };
    });
  }, [team, logs, leaves, selectedDate]);

  const by = (s) => rows.filter((r) => r.status === s);
  const pills = [
    { id: 'ALL', label: 'All', count: rows.length },
    { id: 'PRESENT', label: 'Present', count: by('PRESENT').length },
    { id: 'ON_LEAVE', label: 'On Leave', count: by('ON_LEAVE').length },
    { id: 'ABSENT', label: 'Absent', count: by('ABSENT').length },
  ];
  const sections = [
    { id: 'PRESENT', title: 'CHECKED-IN & ACTIVE', tone: 'success' },
    { id: 'ON_LEAVE', title: 'ON APPROVED LEAVE', tone: 'info' },
    { id: 'ABSENT', title: 'UNEXCUSED ABSENT', tone: 'danger' },
  ]
    .filter((s) => activeFilter === 'ALL' || activeFilter === s.id)
    .map((s) => ({ ...s, data: by(s.id) }))
    .filter((s) => s.data.length > 0);

  const handleExport = () => {
    if (rows.length === 0) {
      toast.info('Nothing to Export', 'No team members are assigned to you yet.');
      return;
    }
    downloadCsv(
      `team-attendance-${selectedDate}.csv`,
      ['Date', 'Name', 'Email', 'Title', 'Status', 'Punch', 'Distance'],
      rows.map((r) => [selectedDate, r.name, r.id, r.title, r.status, r.checkIn, r.distance])
    );
    toast.success('Report Exported', `Attendance summary for ${selectedDate} downloaded for ${rows.length} team member(s).`);
  };

  return (
    <Page
      eyebrow="Engineering Management"
      title="Assigned Team Attendance"
      actions={
        <>
          <Link to="/manager/leaves">
            <Button variant="outline" icon="calendar">
              Leave Requests
            </Button>
          </Link>
          <Button icon="document-text" onClick={handleExport}>
            Export Daily Report (CSV)
          </Button>
        </>
      }
    >
      <DateStepper value={selectedDate} onChange={setSelectedDate} label="Filter team attendance by date" />
      <ChipGroup className="mb-12">
        {pills.map((p) => (
          <Chip key={p.id} variant="pill" label={p.label} count={p.count} selected={activeFilter === p.id} onClick={() => setActiveFilter(p.id)} />
        ))}
      </ChipGroup>
      {Boolean(error) && <Alert tone="danger" title="Could not load your team">{error}</Alert>}

      {loading ? (
        <Loader label="Loading team…" />
      ) : sections.length === 0 ? (
        <EmptyState
          icon="people"
          title={team.length === 0 ? 'No team yet' : 'No records'}
          message={team.length === 0 ? 'No team members are assigned to you yet.' : 'No attendance records for this filter.'}
        />
      ) : (
        sections.map((s) => (
          <section key={s.id} className="dir-section">
            <h3 className={`dir-section-title tone-text-${s.tone}`}>
              {s.title} ({s.data.length})
            </h3>
            <ul className="log-grid">
              {s.data.map((r) => (
                <li key={r.id} className="log-card">
                  <div className="log-top">
                    <div>
                      <div className="list-item-title">{r.name}</div>
                      <div className="list-item-sub">{r.title}</div>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="log-details">
                    <span>
                      <Icon name="time" size={13} /> {r.checkIn}
                    </span>
                    <span>
                      <Icon name="location" size={13} /> {r.distance}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </Page>
  );
};

export default TeamAttendancePage;
