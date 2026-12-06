import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchMyAttendance } from '../../services/attendanceApi';
import { fetchMyLeaves } from '../../services/leaveApi';
import { fetchSalaryConfig } from '../../services/salaryApi';
import { attendanceTrackingStart, elapsedWorkdaysInMonth, getUnexcusedAbsentDays } from '../../utils/attendanceStats';
import { calculateSalaryEstimate } from '../../utils/salaryCalculator';
import { monthLabel as toMonthLabel, todayStr } from '../../utils/dates';

const isPresent = (l) => l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT';

// The logged-in employee's own attendance, leaves and salary policy (all from
// the backend) plus the month-to-date estimate — the same derivation the
// mobile EmployeeDashboardScreen and MySalaryEstimateScreen each repeat.
const useMyPayroll = () => {
  const { currentUser } = useAuth();
  const email = currentUser?.email || '';
  const [logs, setLogs] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [salaryConfig, setSalaryConfig] = useState({ companyWide: {}, overrides: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!email) {
      setLoading(false);
      return;
    }
    try {
      const [nextLogs, nextLeaves, nextConfig] = await Promise.all([
        fetchMyAttendance(email),
        fetchMyLeaves(email),
        fetchSalaryConfig(email),
      ]);
      setLogs(nextLogs);
      setLeaves(nextLeaves);
      setSalaryConfig({ companyWide: {}, overrides: {}, ...nextConfig });
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your payroll data.');
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    reload();
  }, [reload]);

  const today = todayStr();
  const monthPrefix = today.slice(0, 7);
  const myLogs = logs.filter((l) => !l.userId || l.userId === email);
  const presentDays = myLogs.filter((l) => (l.date || '').startsWith(monthPrefix) && isPresent(l)).length;
  // All approved leave is paid (no unpaid-leave category).
  const paidLeaveDays = leaves
    .filter(
      (l) => (!l.userEmail || l.userEmail === email) && l.status === 'APPROVED' && (l.startDate || '').startsWith(monthPrefix)
    )
    .reduce((acc, l) => acc + (l.daysCount || 1), 0);
  // No punch on a tracked, elapsed working day (and not on leave) = absence.
  const absentDays = getUnexcusedAbsentDays({
    workdaysElapsed: elapsedWorkdaysInMonth(monthPrefix, today, attendanceTrackingStart(myLogs, today)),
    presentDays,
    paidLeaveDays,
  });
  const cfg = salaryConfig.overrides?.[email] || salaryConfig.companyWide || {};
  const baseSalary = Number(currentUser?.baseSalary || cfg.baseSalary || cfg.baseSalaryDefault || 0);
  // Without a base salary there is nothing to estimate (HR has not saved a
  // policy for this company yet) — pages show a notice instead of a negative
  // payout made only of deductions.
  const isConfigured = baseSalary > 0;
  const estimate = calculateSalaryEstimate({
    baseSalary,
    workingDaysPerPeriod: cfg.workingDaysPerPeriod,
    presentDays,
    paidLeaveDays,
    absentDays,
    deductionPerAbsentDay: cfg.deductionPerAbsentDay ?? 0,
  });

  return {
    logs: myLogs,
    leaves,
    estimate,
    config: cfg,
    isConfigured,
    monthLabel: toMonthLabel(monthPrefix),
    loading,
    error,
    reload,
  };
};

export default useMyPayroll;
