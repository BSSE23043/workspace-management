import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { fetchCompanyAttendance } from '../../services/attendanceApi';
import { fetchHrLeaves, reviewLeaveRequest } from '../../services/leaveApi';
import { fetchSalaryConfig } from '../../services/salaryApi';
import { fetchHrTickets } from '../../services/ticketApi';
import { PUNCH_DUTY_ROLES, isOnApprovedLeave, isWeekday } from '../../utils/attendanceStats';
import { formatDate, todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Badge, Button, Card, EmptyState, IconButton, Loader, SectionTitle, StatCard, StatGrid, StatusBadge } from '../../components/ui';

// Web port of HRDashboardScreen: HR dashboard data and review actions are
// synchronized with the backend.
const pad = (n) => String(n).padStart(2, '0');
const userKey = (value) => String(value || '').trim().toLowerCase();

const HRDashboardPage = () => {
  const { currentUser } = useAuth();
  const { users, loading: usersLoading, error: usersError } = useCompanyUsers();
  const today = todayStr();
  const [tickets, setTickets] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [logs, setLogs] = useState([]);
  const [trackingStart, setTrackingStart] = useState(today);
  const [salaryConfig, setSalaryConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);
  const [busyLeaveId, setBusyLeaveId] = useState(null);
  const me = currentUser?.id || currentUser?.email;

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      setLoadError('The HR account is missing its email address.');
      return;
    }

    setLoading(true);
    const results = await Promise.allSettled([
      fetchHrTickets(currentUser.email),
      fetchHrLeaves(currentUser.email),
      fetchCompanyAttendance(currentUser.email, today),
      fetchSalaryConfig(currentUser.email),
    ]);

    const failures = [];
    if (results[0].status === 'fulfilled') setTickets(results[0].value);
    else {
      setTickets([]);
      failures.push('tickets');
    }
    if (results[1].status === 'fulfilled') setLeaves(results[1].value);
    else {
      setLeaves([]);
      failures.push('leave requests');
    }
    if (results[2].status === 'fulfilled') {
      setLogs(results[2].value.records);
      setTrackingStart(results[2].value.trackingStart || today);
    } else {
      setLogs([]);
      failures.push('attendance');
    }
    if (results[3].status === 'fulfilled') setSalaryConfig(results[3].value?.companyWide || {});
    else {
      setSalaryConfig({});
      failures.push('salary policy');
    }
    setLoadError(failures.length ? `Could not load ${failures.join(', ')} from the database.` : '');
    setLoading(false);
  }, [currentUser?.email, today]);

  useEffect(() => {
    reload();
  }, [reload]);

  const kpis = useMemo(() => {
    const todaysLogs = logs.filter(
      (l) => l.date === today && String(l.userId).toLowerCase() !== String(me).toLowerCase()
    );
    const present = new Set(
      todaysLogs
        .filter((l) => l.status === 'PRESENT')
        .map((l) => String(l.userId).toLowerCase())
    );
    const approvedLeave = leaves.filter(
      (l) => userKey(l.userId) !== userKey(me) && l.status === 'APPROVED' && l.startDate <= today && l.endDate >= today
    ).length;
    const absents = today >= trackingStart && isWeekday(today)
      ? users.filter(
          (u) =>
            u.isActive !== false &&
            PUNCH_DUTY_ROLES.includes(u.role) &&
            String(u.email || u.id).toLowerCase() !== String(me).toLowerCase() &&
            !present.has(String(u.email || u.id).toLowerCase()) &&
            !isOnApprovedLeave(leaves, u.email || u.id, today)
        ).length
      : 0;
    return { checkedIn: present.size, absents, approvedLeave };
  }, [logs, leaves, users, today, me, trackingStart]);

  const employeeLeaves = leaves.filter((l) => String(l.userId).toLowerCase() !== String(me).toLowerCase());
  const sortedLeaves = [
    ...employeeLeaves.filter((l) => l.status === 'PENDING'),
    ...employeeLeaves.filter((l) => l.status !== 'PENDING'),
  ];
  const pendingCount = employeeLeaves.filter((l) => l.status === 'PENDING').length;
  const openTickets = tickets.filter((t) => t.status === 'OPEN').length;

  const decide = async (leave, approve) => {
    setBusyLeaveId(leave.id);
    setActionFeedback(null);
    try {
      const updated = await reviewLeaveRequest({
        leaveId: leave.id,
        hrEmail: currentUser?.email,
        status: approve ? 'APPROVED' : 'REJECTED',
        comment: approve ? 'Approved by HR' : 'Rejected by HR',
      });
      if (!updated) throw new Error('The server did not return the updated leave request.');
      setLeaves((previous) => previous.map((item) => (item.id === leave.id ? updated : item)));
      setActionFeedback({
        tone: 'success',
        title: approve ? 'Leave Approved' : 'Leave Rejected',
        message: `${leave.userName}'s leave request ${approve ? 'approved' : 'rejected'}.`,
      });
    } catch (err) {
      setActionFeedback({
        tone: 'danger',
        title: 'Leave Update Failed',
        message: err.message || 'Could not update this request.',
      });
    } finally {
      setBusyLeaveId(null);
    }
  };

  if (loading || usersLoading) {
    return (
      <Page eyebrow="Human Resources" title="HR Dashboard" actions={<IconButton icon="refresh" label="Reload dashboard" onClick={reload} />}>
        <Loader label="Loading HR dashboard…" />
      </Page>
    );
  }

  return (
    <Page
      eyebrow="Human Resources"
      title="HR Dashboard"
      subtitle={currentUser?.companyName || undefined}
      actions={<IconButton icon="refresh" label="Reload dashboard" onClick={reload} />}
    >
      {Boolean(loadError) && <Alert tone="danger" title="HR data unavailable">{loadError}</Alert>}
      {Boolean(usersError) && <Alert tone="danger" title="Company roster unavailable">{usersError}</Alert>}
      {actionFeedback && <Alert tone={actionFeedback.tone} title={actionFeedback.title}>{actionFeedback.message}</Alert>}
      <SectionTitle>Today&apos;s Attendance Overview</SectionTitle>
      <div className="hr-dashboard-stats">
        <StatGrid>
          <StatCard label="Checked-In" value={pad(kpis.checkedIn)} icon="checkmark" tone="success" />
          <StatCard label="Absents" value={pad(kpis.absents)} icon="close" tone="danger" />
          <StatCard label="Approved Leave" value={pad(kpis.approvedLeave)} icon="calendar" tone="info" />
        </StatGrid>
      </div>

      <div className="hr-dashboard-grid">
        <Card
          title="Employee Leave Requests"
          action={<Badge tone={pendingCount > 0 ? 'warning' : 'neutral'}>{pendingCount} Pending</Badge>}
        >
          {sortedLeaves.length === 0 ? (
            <EmptyState icon="calendar" title="No leave requests" message="No leave requests received from employees yet." />
          ) : (
            <ul className="list">
              {sortedLeaves.map((leave) => (
                <li key={leave.id} className="list-item">
                  <div className="list-item-main">
                    <div className="list-item-title">{leave.userName}</div>
                    <div className="list-item-sub">
                      {leave.type} • {formatDate(leave.startDate)} → {formatDate(leave.endDate)} ({leave.daysCount}d)
                    </div>
                  </div>
                  {leave.status === 'PENDING' ? (
                    <div className="row">
                      <Button size="xs" variant="success" loading={busyLeaveId === leave.id} disabled={Boolean(busyLeaveId)} onClick={() => decide(leave, true)}>
                        Approve
                      </Button>
                      <Button size="xs" variant="danger" loading={busyLeaveId === leave.id} disabled={Boolean(busyLeaveId)} onClick={() => decide(leave, false)}>
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <StatusBadge status={leave.status} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="hr-dashboard-side">
          <Card title="HR Support Tickets" action={<Badge tone="primary">{openTickets} Open</Badge>}>
            <p className="text-secondary mb-12">
              {openTickets} Active Inquiries • {pendingCount} Leave Requests Pending Review
            </p>
            <Link to="/hr/tickets">
              <Button variant="outline" fullWidth>
                Review Ticket Queue →
              </Button>
            </Link>
          </Card>

          <Card title="Cycle Deductions Policy" action={<Badge tone="success">Active Rule</Badge>}>
            <dl className="mb-12">
              <div className="kv">
                <dt>Billable Work Days</dt>
                <dd>{salaryConfig.workingDaysPerPeriod || '—'} Days / Mo</dd>
              </div>
              <div className="kv">
                <dt>Absent Deduction</dt>
                <dd>{Number(salaryConfig.deductionPerAbsentDay || 0).toLocaleString()} PKR / d</dd>
              </div>
            </dl>
            <Link to="/hr/payroll/config">
              <Button fullWidth icon="settings">
                Configure Deduction Policies
              </Button>
            </Link>
          </Card>
        </div>
      </div>

      <SectionTitle>Recent Ticket Activity</SectionTitle>
      <Card>
        {tickets.length === 0 ? (
          <p className="text-secondary">No ticket activity yet — new employee tickets will appear here.</p>
        ) : (
          <ul className="list">
            {tickets.slice(0, 4).map((t) => (
              <li key={t.id} className="list-item">
                <span className={`feed-dot tone-${t.status === 'RESOLVED' ? 'success' : t.status === 'IN_PROGRESS' ? 'info' : 'warning'}`} />
                <Link to={`/hr/tickets/${encodeURIComponent(t.id)}`} className="list-item-main link-plain">
                  <div className="list-item-title truncate">
                    #{t.id} • {t.subject}
                  </div>
                  <div className="list-item-sub">
                    {t.userName} • {t.status}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
};

export default HRDashboardPage;
