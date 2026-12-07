import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useMyTeam from '../../hooks/useMyTeam';
import { loadTasks } from '../../services/taskApi';
import { fetchManagerRequirements, fetchTeamAttendance } from '../../services/managerApi';
import { todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, Icon, IconButton, Loader, SectionTitle, StatCard, StatGrid, StatusBadge } from '../../components/ui';

// Web port of ManagerDashboardScreen: dual-deadline conflict alert, team KPIs,
// management shortcuts and recent team tasks (tasks from MySQL).
const CONTROLS = [
  { to: '/manager/attendance', icon: 'location', title: 'My Attendance', sub: 'Mark your own check-in and check-out with GPS and photo verification' },
  { to: '/manager/team', icon: 'people', title: 'Assigned Team Attendance', sub: 'Filter direct reports & daily presence audit' },
  { to: '/manager/tasks', icon: 'time', title: 'Team Task Board & Dual Deadlines', sub: 'Create tasks, resolve slack & audit progress' },
  { to: '/manager/requirements', icon: 'flag', title: 'Client Requirement Sync', sub: 'Create requirements, manage milestones & broadcasts' },
];

const ManagerDashboardPage = () => {
  const { currentUser } = useAuth();
  const { team, teamIds, loading: teamLoading, error: teamError } = useMyTeam();
  const [tasks, setTasks] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const companyId = currentUser?.companyId;
    const managerEmail = currentUser?.email;
    if (!companyId || !managerEmail) {
      setLoading(false);
      setLoadError('A manager account and company are required to load the dashboard.');
      return;
    }

    setLoading(true);
    const [taskResult, requirementResult, attendanceResult] = await Promise.allSettled([
      loadTasks({ companyId }),
      fetchManagerRequirements(managerEmail),
      fetchTeamAttendance(managerEmail, todayStr()),
    ]);

    const failures = [];
    if (taskResult.status === 'fulfilled') setTasks(taskResult.value);
    else {
      setTasks([]);
      failures.push('tasks');
    }
    if (requirementResult.status === 'fulfilled') setRequirements(requirementResult.value);
    else {
      setRequirements([]);
      failures.push('requirements');
    }
    if (attendanceResult.status === 'fulfilled') setLogs(attendanceResult.value);
    else {
      setLogs([]);
      failures.push('attendance');
    }
    setLoadError(failures.length ? `Could not load ${failures.join(', ')} from the database.` : '');
    setLoading(false);
  }, [currentUser?.companyId, currentUser?.email]);

  useEffect(() => {
    reload();
  }, [reload]);

  const teamTasks = useMemo(
    () => tasks.filter((t) => (t.assignedToIds || []).some((id) => teamIds.includes(id))),
    [tasks, teamIds]
  );
  const conflicting = useMemo(() => teamTasks.filter((t) => t.hasConflict || t.bufferDays < 0), [teamTasks]);
  const presentCount = useMemo(
    () => new Set(logs.map((log) => String(log.userId || log.id).toLowerCase())).size,
    [logs]
  );

  if (teamLoading || loading) {
    return (
      <Page eyebrow="Engineering Management" title="Manager Operational Dashboard" actions={<IconButton icon="refresh" label="Reload dashboard" onClick={reload} />}>
        <Loader label="Loading team overview…" />
      </Page>
    );
  }

  return (
    <Page eyebrow="Engineering Management" title="Manager Operational Dashboard" subtitle={currentUser?.companyName || undefined} actions={<IconButton icon="refresh" label="Reload dashboard" onClick={reload} />}>
      {conflicting.length > 0 && (
        <div className="conflict-card">
          <div className="conflict-head">
            <strong>
              <Icon name="alert-triangle" size={16} /> DUAL-DEADLINE SCHEDULE RISK DETECTED
            </strong>
            <span className="conflict-badge">{conflicting.length} CRITICAL</span>
          </div>
          <p>{conflicting[0]?.conflictDetails || 'A team task is scheduled past its client deadline.'}</p>
          <Link to="/manager/tasks">
            <Button size="sm" variant="danger">
              Review &amp; Reschedule Task →
            </Button>
          </Link>
        </div>
      )}

      <SectionTitle>Team Report</SectionTitle>
      <StatGrid>
        <StatCard label="Team Present" value={`${presentCount}/${team.length}`} icon="people" tone="success" />
        <StatCard label="Active Tasks" value={teamTasks.length} hint={`${conflicting.length} conflict${conflicting.length === 1 ? '' : 's'}`} icon="briefcase" />
        <StatCard label="Requirements" value={requirements.length} icon="flag" tone="info" />
      </StatGrid>
      {Boolean(teamError) && <Alert tone="danger" title="Team roster unavailable">{teamError}</Alert>}
      {Boolean(loadError) && <Alert tone="danger" title="Manager data unavailable">{loadError}</Alert>}

      <SectionTitle>Management Controls</SectionTitle>
      <div className="grid-2">
        {CONTROLS.map((c) => (
          <Link key={c.to} to={c.to} className="module-card">
            <span className="module-icon">
              <Icon name={c.icon} size={20} />
            </span>
            <span>
              <span className="module-title">{c.title}</span>
              <span className="module-desc">{c.sub}</span>
            </span>
            <Icon name="chevron-forward" size={18} />
          </Link>
        ))}
      </div>

      <SectionTitle>Recent Team Tasks</SectionTitle>
      <Card>
        {teamTasks.length === 0 ? (
          <p className="text-secondary">No tasks assigned to your team yet. Create one from the Task Board.</p>
        ) : (
          <ul className="list">
            {teamTasks.slice(0, 5).map((task) => (
              <li key={task.id} className="list-item">
                <span className="feed-dot tone-success" />
                <Link to={`/manager/tasks/${task.id}`} className="list-item-main link-plain">
                  <div className="list-item-title">{task.title}</div>
                  <div className="list-item-sub">
                    {task.code} • {task.assignedToName}
                  </div>
                </Link>
                <StatusBadge status={task.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
};

export default ManagerDashboardPage;
