import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { loadAttendance } from '../../services/local/attendanceStore';
import { approveLeave, loadLeaves, rejectLeave } from '../../services/local/leaveStore';
import { loadSalaryConfig } from '../../services/local/salaryStore';
import { loadTickets } from '../../services/local/ticketStore';
import { PUNCH_DUTY_ROLES, isOnApprovedLeave, isWeekday } from '../../utils/attendanceStats';
import { formatDate, todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Badge, Button, Card, EmptyState, SectionTitle, StatCard, StatGrid, StatusBadge, useToast } from '../../components/ui';

// Web port of HRDashboardScreen: today's attendance KPIs, employee leave
// requests (approve / reject), ticket queue summary, deductions policy and
// recent ticket activity. Tickets, leaves, punches and policy are browser-local
// like the mobile app's AsyncStorage; the roster comes from MySQL.
const pad = (n) => String(n).padStart(2, '0');

const HRDashboardPage = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const { users } = useCompanyUsers();
  const [tickets] = useState(loadTickets);
  const [leaves, setLeaves] = useState(loadLeaves);
  const [logs] = useState(loadAttendance);
  const [salaryConfig] = useState(() => loadSalaryConfig().companyWide);
  const today = todayStr();
  const me = currentUser?.id || currentUser?.email;

  const kpis = useMemo(() => {
    const todaysLogs = logs.filter((l) => l.date === today && l.userId !== me);
    const present = new Set(
      todaysLogs.filter((l) => l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT').map((l) => l.userId)
    );
    const approvedLeave = leaves.filter(
      (l) => l.userId !== me && l.status === 'APPROVED' && l.startDate <= today && l.endDate >= today
    ).length;
    const absents = isWeekday(today)
      ? users.filter(
          (u) =>
            u.isActive !== false &&
            PUNCH_DUTY_ROLES.includes(u.role) &&
            u.id !== me &&
            !present.has(u.id) &&
            !isOnApprovedLeave(leaves, u.id, today)
        ).length
      : 0;
    const corrections = todaysLogs.filter(
      (l) => l.status === 'CORRECTED_PRESENT' || l.statusCategory === 'HR CORRECTED RECORDS'
    ).length;
    return { checkedIn: present.size, absents, approvedLeave, corrections };
  }, [logs, leaves, users, today, me]);

  const employeeLeaves = leaves.filter((l) => l.userId !== me);
  const sortedLeaves = [
    ...employeeLeaves.filter((l) => l.status === 'PENDING'),
    ...employeeLeaves.filter((l) => l.status !== 'PENDING'),
  ];
  const pendingCount = employeeLeaves.filter((l) => l.status === 'PENDING').length;
  const openTickets = tickets.filter((t) => t.status === 'OPEN').length;

  const decide = (leave, approve) => {
    if (approve) {
      setLeaves(approveLeave({ leaveId: leave.id, comment: 'Approved by HR' }));
      toast.success('Leave Approved', `${leave.userName}'s leave request approved.`);
    } else {
      setLeaves(rejectLeave({ leaveId: leave.id, comment: 'Rejected by HR' }));
      toast.info('Leave Rejected', `${leave.userName}'s leave request rejected.`);
    }
  };

  return (
    <Page eyebrow="Human Resources" title="HR Dashboard" subtitle={currentUser?.companyName || undefined}>
      <SectionTitle>Today&apos;s Attendance Overview</SectionTitle>
      <StatGrid>
        <StatCard label="Checked-In" value={pad(kpis.checkedIn)} icon="checkmark" tone="success" />
        <StatCard label="Absents" value={pad(kpis.absents)} icon="close" tone="danger" />
        <StatCard label="Approved Leave" value={pad(kpis.approvedLeave)} icon="calendar" tone="info" />
        <StatCard label="Corrections" value={pad(kpis.corrections)} icon="refresh" tone="warning" />
      </StatGrid>

      <div className="grid-2 align-start">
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
                      <Button size="xs" variant="success" onClick={() => decide(leave, true)}>
                        Approve
                      </Button>
                      <Button size="xs" variant="danger" onClick={() => decide(leave, false)}>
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

        <div className="stack">
          <Card title="HR Support Tickets" action={<Badge tone="primary">{openTickets} Open</Badge>}>
            <p className="text-secondary mb-12">
              {openTickets} Active Inquiries • {kpis.corrections} Attendance Corrections Today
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
                <dd>{salaryConfig.workingDaysPerPeriod} Days / Mo</dd>
              </div>
              <div className="kv">
                <dt>Absent Deduction</dt>
                <dd>{Number(salaryConfig.deductionPerAbsentDay).toLocaleString()} PKR / d</dd>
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
