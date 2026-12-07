import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { loadMyTasks } from '../../services/taskApi';
import { formatCurrency } from '../../utils/salaryCalculator';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, Icon, Loader, ProgressBar, SectionTitle, StatusBadge } from '../../components/ui';
import useMyPayroll from './useMyPayroll';

// Web port of EmployeeDashboardScreen: attendance shortcut, month-to-date
// salary estimate, active task deliverable, self-service tiles and the most
// recent attendance punches.
const ACTIONS = [
  { to: '/employee/requests?tab=leaves', icon: 'calendar', title: 'Request Leave', tone: 'info' },
  { to: '/employee/requests?tab=tickets', icon: 'ticket', title: 'HR Support', tone: 'warning' },
  { to: '/employee/salary', icon: 'wallet', title: 'Payslip', tone: 'success' },
];

const EmployeeDashboardPage = () => {
  const { currentUser } = useAuth();
  const { logs, estimate, monthLabel, isConfigured, loading, error } = useMyPayroll();
  const [tasks, setTasks] = useState([]);
  const [taskError, setTaskError] = useState('');
  const [tasksLoading, setTasksLoading] = useState(true);

  useEffect(() => {
    loadMyTasks({ userEmail: currentUser?.email, companyId: currentUser?.companyId })
      .then((list) => {
        setTasks(list);
        setTaskError('');
      })
      .catch((err) => setTaskError(err.message || 'Could not load your tasks.'))
      .finally(() => setTasksLoading(false));
  }, [currentUser?.email, currentUser?.companyId]);

  if (loading || tasksLoading) {
    return (
      <Page eyebrow="Employee Self-Service" title="Employee Daily Workspace">
        <Loader label="Loading your workspace…" />
      </Page>
    );
  }

  // The task the employee is actively working on: first unfinished one.
  const activeTask = tasks.find((t) => t.status !== 'COMPLETED') || tasks[0];
  const recentLogs = logs.slice(0, 2);

  return (
    <Page eyebrow="Employee Self-Service" title="Employee Daily Workspace" subtitle={currentUser?.companyName || undefined}>
      <h2 className="welcome-line">Welcome back, {currentUser?.name || 'Team Member'} 👋</h2>
      {Boolean(error) && <Alert tone="danger" title="Could not load attendance & payroll">{error}</Alert>}

      <div className="grid-2 align-start">
        <div className="stack">
          <Card title="Today's Attendance" subtitle="GPS geofence check-in / check-out">
            <Link to="/employee/attendance">
              <Button icon="location" fullWidth>
                Open GPS Map &amp; Punch In / Out
              </Button>
            </Link>
          </Card>

          <Link to="/employee/salary" className="card card-link">
            <span className="card-link-head">
              <span>
                <Icon name="cash" size={18} /> {monthLabel} Salary Estimate
              </span>
              <Icon name="chevron-forward" size={16} />
            </span>
            {isConfigured ? (
              <span className="salary-amount">{formatCurrency(estimate.netSalary)}</span>
            ) : (
              <span className="text-secondary">Salary policy not configured by HR yet.</span>
            )}
            <span className="text-secondary">
              {estimate.presentDays}/{estimate.workingDaysPerPeriod} days present so far
            </span>
          </Link>

          <Link to="/employee/requests?tab=tasks" className="card card-link">
            <span className="card-link-head">
              <span>
                <Icon name="time" size={18} /> Active Task Deliverable
              </span>
              {activeTask && <StatusBadge status={activeTask.status} />}
            </span>
            {taskError ? (
              <span className="tone-text-danger">{taskError}</span>
            ) : activeTask ? (
              <>
                <span className="list-item-title">
                  {activeTask.code}: {activeTask.title}
                </span>
                <span className="text-secondary">Internal Target Due: {formatDate(activeTask.internalDeadline)}</span>
                <ProgressBar value={activeTask.progressPercent || 0} showLabel />
              </>
            ) : (
              <span className="text-secondary">No tasks assigned to you yet.</span>
            )}
          </Link>
        </div>

        <div className="stack">
          <SectionTitle>Self-Service Actions</SectionTitle>
          <div className="action-tiles">
            {ACTIONS.map((a) => (
              <Link key={a.title} to={a.to} className="action-tile">
                <span className={`action-tile-icon tone-${a.tone}`}>
                  <Icon name={a.icon} size={18} />
                </span>
                <span>{a.title}</span>
              </Link>
            ))}
          </div>

          <SectionTitle>Recent Attendance Logs</SectionTitle>
          <Card>
            {recentLogs.length === 0 ? (
              <p className="text-secondary">No attendance punches yet — check in from the Attendance page.</p>
            ) : (
              <ul className="list">
                {recentLogs.map((log) => (
                  <li key={log.id || log.date} className="list-item">
                    <span className={`feed-dot ${log.status === 'PRESENT' ? 'tone-success' : 'tone-warning'}`} />
                    <div className="list-item-main">
                      <div className="list-item-title">
                        {formatDate(log.date)} • Check-In {log.checkInTime || '—'}
                      </div>
                      <div className="list-item-sub">
                        {log.distanceMeters != null ? `${log.distanceMeters}m radius` : 'Manual Log'}
                        {log.checkOutTime ? ` • Out ${log.checkOutTime}` : ' • Open'}
                      </div>
                    </div>
                    <StatusBadge status={log.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
};

export default EmployeeDashboardPage;
