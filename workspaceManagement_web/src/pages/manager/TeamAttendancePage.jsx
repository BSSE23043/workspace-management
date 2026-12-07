import { useCallback, useEffect, useMemo, useState } from 'react';
import useMyTeam from '../../hooks/useMyTeam';
import { useAuth } from '../../context/AuthContext';
import { fetchTeamAttendance, fetchTeamAttendanceCsv } from '../../services/managerApi';
import { todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import DateStepper from '../../components/common/DateStepper';
import { Alert, Button, Chip, ChipGroup, EmptyState, Icon, IconButton, InlineFeedback, Loader, StatusBadge, useInlineFeedback } from '../../components/ui';

// Web port of TeamAttendanceScreen: the manager's direct reports for a day,
// grouped into checked-in / absent, plus a backend-generated CSV export.
const TeamAttendancePage = () => {
  const { feedback, showFeedback } = useInlineFeedback();
  const { currentUser } = useAuth();
  const { team, loading, error } = useMyTeam();
  const [logs, setLogs] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [activeFilter, setActiveFilter] = useState('ALL');

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoadingData(false);
      setDataError('A manager account is required to load attendance.');
      return;
    }
    setLoadingData(true);
    try {
      setLogs(await fetchTeamAttendance(currentUser.email, selectedDate));
      setDataError('');
    } catch (err) {
      setDataError(err.message || 'Could not load team attendance from the database.');
    } finally {
      setLoadingData(false);
    }
  }, [currentUser?.email, selectedDate]);

  useEffect(() => {
    reload();
  }, [reload]);

  const rows = useMemo(() => {
    const dayLogs = new Map(logs.map((l) => [String(l.userId || l.id).toLowerCase(), l]));
    return team.map((u) => {
      const log = dayLogs.get(String(u.email || u.id).toLowerCase());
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
      return { id: u.id, name: u.name, title: u.title, status: 'ABSENT', checkIn: 'No Punch Recorded', distance: '—' };
    });
  }, [team, logs]);

  const by = (s) => rows.filter((r) => r.status === s);
  const pills = [
    { id: 'ALL', label: 'All', count: rows.length },
    { id: 'PRESENT', label: 'Present', count: by('PRESENT').length },
    { id: 'ABSENT', label: 'Absent', count: by('ABSENT').length },
  ];
  const sections = [
    { id: 'PRESENT', title: 'CHECKED-IN & ACTIVE', tone: 'success' },
    { id: 'ABSENT', title: 'UNEXCUSED ABSENT', tone: 'danger' },
  ]
    .filter((s) => activeFilter === 'ALL' || activeFilter === s.id)
    .map((s) => ({ ...s, data: by(s.id) }))
    .filter((s) => s.data.length > 0);

  const handleExport = async () => {
    if (rows.length === 0) {
      showFeedback('info', 'Nothing to Export', 'No team members are assigned to you yet.');
      return;
    }
    try {
      const csv = await fetchTeamAttendanceCsv(currentUser.email, selectedDate);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `team-attendance-${selectedDate}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showFeedback('success', 'Report Exported', `Attendance summary for ${selectedDate} downloaded.`);
    } catch (err) {
      showFeedback('danger', 'Attendance Export Error', err.message || 'The attendance CSV could not be generated.');
    }
  };

  return (
    <Page
      eyebrow="Engineering Management"
      title="Assigned Team Attendance"
      actions={
        <>
          <Button icon="document-text" onClick={handleExport}>
            Export Daily Report (CSV)
          </Button>
          <IconButton icon="refresh" label="Reload attendance" onClick={reload} />
        </>
      }
    >
      <InlineFeedback feedback={feedback} />
      <DateStepper value={selectedDate} onChange={setSelectedDate} label="Filter team attendance by date" />
      <ChipGroup className="mb-12">
        {pills.map((p) => (
          <Chip key={p.id} variant="pill" label={p.label} count={p.count} selected={activeFilter === p.id} onClick={() => setActiveFilter(p.id)} />
        ))}
      </ChipGroup>
      {Boolean(error) && <Alert tone="danger" title="Could not load your team">{error}</Alert>}
      {Boolean(dataError) && <Alert tone="danger" title="Could not load team attendance">{dataError}</Alert>}

      {loading || loadingData ? (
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
