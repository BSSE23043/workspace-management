import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { loadAttendance } from '../../services/local/attendanceStore';
import { loadLeaves } from '../../services/local/leaveStore';
import { loadSalaryConfig } from '../../services/local/salaryStore';
import { attendanceTrackingStart, elapsedWorkdaysInMonth, getUnexcusedAbsentDays } from '../../utils/attendanceStats';
import { calculateSalaryEstimate, formatCurrency } from '../../utils/salaryCalculator';
import { monthLabel as toMonthLabel, todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Badge, Button, Card, EmptyState, Icon, Loader, SectionTitle, useToast } from '../../components/ui';

// Web port of SalaryEstimatesScreen: month-to-date payroll estimate per
// employee (Formula 4.2 in utils/salaryCalculator) with a featured audit card.
const SalaryEstimatesPage = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const { users, loading, error } = useCompanyUsers();
  const [logs, setLogs] = useState(loadAttendance);
  const [leaves, setLeaves] = useState(loadLeaves);
  const [salaryConfig, setSalaryConfig] = useState(loadSalaryConfig);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);
  const me = currentUser?.id || currentUser?.email;

  const today = todayStr();
  const monthPrefix = today.slice(0, 7);
  const monthLabel = toMonthLabel(monthPrefix);
  const workdaysElapsed = elapsedWorkdaysInMonth(monthPrefix, today, attendanceTrackingStart(logs, today));

  const teamMembers = useMemo(
    () => users.filter((u) => ['EMPLOYEE', 'MANAGER', 'HR'].includes(u.role) && u.id !== me),
    [users, me]
  );
  const selectedUser = teamMembers.find((u) => u.id === selectedUserId) || teamMembers[0];

  const breakdownFor = (emp) => {
    const cfg = salaryConfig.overrides[emp.id] || salaryConfig.companyWide;
    const base = emp.baseSalary || cfg.baseSalary || cfg.baseSalaryDefault || 0;
    const empLogs = logs.filter((l) => l.userId === emp.id && (l.date || '').startsWith(monthPrefix));
    const presentDays = empLogs.filter((l) => l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT').length;
    const leaveDays = leaves
      .filter((l) => l.userId === emp.id && l.status === 'APPROVED' && (l.startDate || '').startsWith(monthPrefix))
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

  const handleRecalculateAll = () => {
    setIsCalculating(true);
    setLogs(loadAttendance());
    setLeaves(loadLeaves());
    setSalaryConfig(loadSalaryConfig());
    setTimeout(() => {
      setIsCalculating(false);
      toast.success('Payroll Synchronized', `All ${teamMembers.length} workforce salary records recalculated for ${monthLabel}.`);
    }, 400);
  };

  return (
    <Page
      eyebrow="Human Resources"
      title="Employee Salary Estimates & Audit"
      actions={
        <>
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
      {Boolean(error) && <Alert tone="danger" title="Could not load the company roster">{error}</Alert>}

      {loading ? (
        <Loader label="Loading payroll…" />
      ) : !selectedUser ? (
        <EmptyState
          icon="people"
          title="No employees found"
          message="Ask your Company Admin to create employee accounts to run payroll."
        />
      ) : (
        <div className="split">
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

          <div>
            <SectionTitle>Team Queue (Click to Audit Employee)</SectionTitle>
            <ul className="queue-list">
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
                          {salaryConfig.overrides[u.id] ? 'Override • ' : ''}Estimate
                        </span>
                      </span>
                      <Icon name="chevron-forward" size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </Page>
  );
};

export default SalaryEstimatesPage;
