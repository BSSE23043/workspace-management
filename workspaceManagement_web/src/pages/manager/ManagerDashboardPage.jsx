import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useMyTeam from '../../hooks/useMyTeam';
import { loadTasks } from '../../services/taskApi';
import { loadAttendance } from '../../services/local/attendanceStore';
import { loadRequirements } from '../../services/local/requirementStore';
import { todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, Icon, Loader, SectionTitle, StatCard, StatGrid, StatusBadge } from '../../components/ui';

// Web port of ManagerDashboardScreen: dual-deadline conflict alert, team KPIs,
// management shortcuts and recent team tasks (tasks from MySQL).
const CONTROLS = [
  { to: '/manager/team', icon: 'people', title: 'Assigned Team Attendance', sub: 'Filter direct reports & daily presence audit' },
  { to: '/manager/leaves', icon: 'calendar', title: 'Leave Review & Approvals', sub: 'Approve or reject team leave with a review comment' },
  { to: '/manager/tasks', icon: 'time', title: 'Team Task Board & Dual Deadlines', sub: 'Create tasks, resolve slack & audit progress' },
  { to: '/manager/requirements', icon: 'flag', title: 'Client Requirement Sync', sub: 'Create requirements, manage milestones & broadcasts' },
];

const ManagerDashboardPage = () => {
  const { currentUser } = useAuth();
  const { team, teamIds, loading: teamLoading } = useMyTeam();
  const [tasks, setTasks] = useState([]);
  const [taskError, setTaskError] = useState('');
  const [tasksLoading, setTasksLoading] = useState(true);
  const [requirements] = useState(loadRequirements);
  const [logs] = useState(loadAttendance);

  useEffect(() => {
    loadTasks({ companyId: currentUser?.companyId })
      .then((list) => {
        setTasks(list);
        setTaskError('');
      })
      .catch((err) => setTaskError(err.message || 'Could not load tasks from the database.'))
      .finally(() => setTasksLoading(false));
  }, [currentUser?.companyId]);

  const teamTasks = useMemo(
    () => tasks.filter((t) => (t.assignedToIds || []).some((id) => teamIds.includes(id))),
    [tasks, teamIds]
  );
  const conflicting = useMemo(() => teamTasks.filter((t) => t.hasConflict || t.bufferDays < 0), [teamTasks]);
  const today = todayStr();
  const presentCount = useMemo(
    () =>
      new Set(
        logs
          .filter((l) => l.date === today && teamIds.includes(l.userId) && (l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT'))
          .map((l) => l.userId)
      ).size,
    [logs, teamIds, today]
  );

  if (teamLoading || tasksLoading) {
    return (
      <Page eyebrow="Engineering Management" title="Manager Operational Dashboard">
        <Loader label="Loading team overview…" />
      </Page>
    );
  }

  return (
    <Page eyebrow="Engineering Management" title="Manager Operational Dashboard" subtitle={currentUser?.companyName || undefined}>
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
      {Boolean(taskError) && <Alert tone="danger" title="Task database unavailable">{taskError}</Alert>}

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
