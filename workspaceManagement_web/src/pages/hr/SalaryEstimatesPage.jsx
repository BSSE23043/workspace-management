import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { fetchCompanyAttendanceRange } from '../../services/attendanceApi';
import { fetchHrLeaves } from '../../services/leaveApi';
import { fetchSalaryConfig } from '../../services/salaryApi';
import { elapsedWorkdaysInMonth, getUnexcusedAbsentDays } from '../../utils/attendanceStats';
import { calculateSalaryEstimate, formatCurrency } from '../../utils/salaryCalculator';
import { monthLabel as toMonthLabel, todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Badge, Button, Card, EmptyState, Icon, IconButton, Loader } from '../../components/ui';

// Web port of SalaryEstimatesScreen: month-to-date payroll estimate per
// employee (Formula 4.2 in utils/salaryCalculator) with a featured audit card.
const SalaryEstimatesPage = () => {
  const { currentUser } = useAuth();
  const { users, loading: usersLoading, error: usersError } = useCompanyUsers();
  const [logs, setLogs] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [salaryConfig, setSalaryConfig] = useState({ companyWide: {}, overrides: {} });
  const [trackingStart, setTrackingStart] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionFeedback, setActionFeedback] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);
  const me = currentUser?.id || currentUser?.email;

  const today = todayStr();
  const monthPrefix = today.slice(0, 7);
  const monthLabel = toMonthLabel(monthPrefix);
  const workdaysElapsed = elapsedWorkdaysInMonth(monthPrefix, today, trackingStart || today);

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      setLoadError('The HR account is missing its email address.');
      return { succeeded: false, errorMessage: 'The HR account is missing its email address.' };
    }

    setLoading(true);
    const monthStart = `${monthPrefix}-01`;
    const results = await Promise.allSettled([
      fetchCompanyAttendanceRange(currentUser.email, monthStart, today),
      fetchHrLeaves(currentUser.email),
      fetchSalaryConfig(currentUser.email),
    ]);

    const failures = [];
    if (results[0].status === 'fulfilled') {
      setLogs(results[0].value.records);
      setTrackingStart(results[0].value.trackingStart || today);
    } else {
      setLogs([]);
      setTrackingStart(today);
      failures.push('attendance');
    }
    if (results[1].status === 'fulfilled') setLeaves(results[1].value);
    else {
      setLeaves([]);
      failures.push('leave requests');
    }
    if (results[2].status === 'fulfilled') setSalaryConfig(results[2].value);
    else {
      setSalaryConfig({ companyWide: {}, overrides: {} });
      failures.push('salary configuration');
    }
    const errorMessage = failures.length ? `Could not load ${failures.join(', ')} from the database.` : '';
    setLoadError(errorMessage);
    setLoading(false);
    return { succeeded: failures.length === 0, errorMessage };
  }, [currentUser?.email, monthPrefix, today]);

  useEffect(() => {
    reload();
  }, [reload]);

  const teamMembers = useMemo(
    () => users.filter((u) => ['EMPLOYEE', 'MANAGER', 'HR'].includes(u.role) && String(u.email || u.id).toLowerCase() !== String(me).toLowerCase()),
    [users, me]
  );
  const selectedUser = teamMembers.find((u) => u.id === selectedUserId) || teamMembers[0];
  const missingPolicyCount = teamMembers.filter((user) => {
    const config = salaryConfig.overrides[user.email || user.id] || salaryConfig.companyWide;
    return !(user.baseSalary || config.baseSalary || config.baseSalaryDefault);
  }).length;

  const breakdownFor = (emp) => {
    const userId = emp.email || emp.id;
    const cfg = salaryConfig.overrides[userId] || salaryConfig.companyWide;
    const base = emp.baseSalary || cfg.baseSalary || cfg.baseSalaryDefault || 0;
    const empLogs = logs.filter((l) => String(l.userId).toLowerCase() === String(userId).toLowerCase() && (l.date || '').startsWith(monthPrefix));
    const presentDays = empLogs.filter((l) => l.status === 'PRESENT').length;
    const leaveDays = leaves
      .filter((l) => String(l.userId).toLowerCase() === String(userId).toLowerCase() && l.status === 'APPROVED' && (l.startDate || '').startsWith(monthPrefix))
      .reduce((acc, l) => acc + (l.daysCount || 1), 0);
    return calculateSalaryEstimate({
      baseSalary: base,
      workingDaysPerPeriod: cfg.workingDaysPerPeriod,
      presentDays,
      paidLeaveDays: leaveDays,
      absentDays: getUnexcusedAbsentDays({ workdaysElapsed, presentDays, paidLeaveDays: leaveDays }),
      deductionPerAbsentDay: cfg.deductionPerAbsentDay,
    });
  };

  const current = selectedUser ? breakdownFor(selectedUser) : null;

  const handleRecalculateAll = async () => {
    setIsCalculating(true);
    setActionFeedback(null);
    try {
      const result = await reload();
      if (result.succeeded) {
        setActionFeedback({
          tone: 'success',
          title: 'Payroll Synchronized',
          message: `All ${teamMembers.length} workforce salary records recalculated for ${monthLabel}.`,
        });
      } else {
        setActionFeedback({
          tone: 'danger',
          title: 'Payroll Sync Failed',
          message: result.errorMessage || 'Could not refresh payroll data.',
        });
      }
    } catch (err) {
      setActionFeedback({ tone: 'danger', title: 'Payroll Sync Failed', message: err.message || 'Could not refresh payroll data.' });
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <Page
      eyebrow="Human Resources"
      title="Employee Salary Estimates & Audit"
      actions={
        <>
          <IconButton icon="refresh" label="Reload payroll data" onClick={reload} />
          <Link to="/hr/payroll/config">
            <Button variant="outline" icon="settings">
              Salary Policy
            </Button>
          </Link>
          <Button icon="refresh" loading={isCalculating} onClick={handleRecalculateAll}>
            Recalculate All
          </Button>
        </>
      }
    >
      <div className="month-badge">
        <Icon name="calendar" size={16} /> {monthLabel} Cycle • {workdaysElapsed} working day{workdaysElapsed === 1 ? '' : 's'} tracked so far
      </div>
      {Boolean(loadError) && <Alert tone="danger" title="Payroll data unavailable">{loadError}</Alert>}
      {Boolean(usersError) && <Alert tone="danger" title="Company roster unavailable">{usersError}</Alert>}
      {actionFeedback && <Alert tone={actionFeedback.tone} title={actionFeedback.title}>{actionFeedback.message}</Alert>}
      {!loading && !usersLoading && !loadError && !usersError && missingPolicyCount > 0 && (
        <Alert tone="warning" title="Salary policy required">
          Configure a base salary for {missingPolicyCount} employee{missingPolicyCount === 1 ? '' : 's'} before relying on their estimates.
        </Alert>
      )}

      {loading || usersLoading ? (
        <Loader label="Loading payroll…" />
      ) : !selectedUser ? (
        <EmptyState
          icon="people"
          title="No employees found"
          message="Ask your Company Admin to create employee accounts to run payroll."
        />
      ) : (
        <div className="split hr-payroll-grid">
          <Card className="audit-card">
            <Badge tone="primary">FEATURED AUDIT • {monthLabel.toUpperCase()}</Badge>
            <h2 className="org-name mt-8">{selectedUser.name}</h2>
            <p className="text-secondary">{selectedUser.title}</p>
            <div className="telemetry">
              <div>
                <span className="telemetry-val tone-text-success">{current.presentDays}d</span>
                <span className="telemetry-sub">Present</span>
              </div>
              <div>
                <span className="telemetry-val tone-text-info">{current.paidLeaveDays}d</span>
                <span className="telemetry-sub">Leave</span>
              </div>
              <div>
                <span className="telemetry-val tone-text-danger">{current.unexcusedAbsentDays}d</span>
                <span className="telemetry-sub">Absents</span>
              </div>
            </div>
            <div className="kv">
              <dt>Base Salary</dt>
              <dd>{formatCurrency(current.baseSalary)}</dd>
            </div>
            <div className="kv">
              <dt>Daily Pro-Rata</dt>
              <dd>{formatCurrency(current.dailyProRataRate)}</dd>
            </div>
            <div className="kv tone-text-danger">
              <dt className="tone-text-danger">Total Deductions</dt>
              <dd>-{formatCurrency(current.totalDeductions)}</dd>
            </div>
            <div className="net-box">
              <span>ESTIMATED NET PAYOUT</span>
              <strong>{formatCurrency(current.netSalary)}</strong>
            </div>
          </Card>

          <Card
            className="hr-payroll-queue-card"
            title="Team Queue"
            subtitle="Select an employee to review their estimate."
          >
            <ul className="queue-list hr-payroll-queue">
              {teamMembers.map((u) => {
                const payout = breakdownFor(u);
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      className={`queue-card ${u.id === selectedUser.id ? 'is-selected' : ''}`}
                      onClick={() => setSelectedUserId(u.id)}
                    >
                      <span className="list-item-main">
                        <span className="list-item-title">{u.name}</span>
                        <span className="list-item-sub">{u.title}</span>
                      </span>
                      <span className="queue-right">
                        <strong>{formatCurrency(payout.netSalary)}</strong>
                        <span className="tone-text-warning">
                          {salaryConfig.overrides[u.email || u.id] ? 'Override • ' : ''}Estimate
                        </span>
                      </span>
                      <Icon name="chevron-forward" size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
    </Page>
  );
};

export default SalaryEstimatesPage;
