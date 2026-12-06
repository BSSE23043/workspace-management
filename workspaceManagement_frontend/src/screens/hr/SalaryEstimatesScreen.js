import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { fetchHrLeaves } from '../../services/leaveApi';
import { fetchCompanyAttendanceRange } from '../../services/attendanceApi';
import { fetchCompanyUsersApi } from '../../services/api';
import { fetchSalaryConfigApi } from '../../services/salaryApi';
import HeaderBar from '../../components/common/HeaderBar';
import AppButton from '../../components/common/AppButton';
import CardButton from '../../components/common/CardButton';
import Icon from '../../components/common/Icon';
import { calculateSalaryEstimate, formatCurrency } from '../../utils/salaryCalculator';
import { elapsedWorkdaysInMonth, getUnexcusedAbsentDays } from '../../utils/attendanceStats';

export const SalaryEstimatesScreen = ({ navigation }) => {
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('HR');
  const { currentUser } = useAuth();

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const todayStr = new Date().toISOString().split('T')[0];
  const [users, setUsers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [logs, setLogs] = useState([]);
  const [salaryConfig, setSalaryConfig] = useState({ companyWide: {}, overrides: {} });
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [trackingStart, setTrackingStart] = useState(todayStr);
  const [loadError, setLoadError] = useState('');
  const load = useCallback(async () => {
    if (!currentUser?.email || !currentUser?.companyId) {
      setLoadError('The HR account is missing its company assignment.');
      setIsDataLoaded(true);
      return;
    }
    try {
      setLoadError('');
      const monthStart = `${monthPrefix}-01`;
      const [companyLeaves, attendance, companyUsers, salary] = await Promise.all([
        fetchHrLeaves(currentUser.email),
        fetchCompanyAttendanceRange(currentUser.email, monthStart, todayStr),
        fetchCompanyUsersApi(currentUser.companyId),
        fetchSalaryConfigApi(currentUser.email),
      ]);
      setLeaves(companyLeaves);
      setLogs(attendance.records);
      setTrackingStart(attendance.trackingStart || todayStr);
      setUsers(companyUsers);
      setSalaryConfig(salary || { companyWide: {}, overrides: {} });
      return true;
    } catch (error) {
      setLeaves([]);
      setLogs([]);
      setUsers([]);
      setSalaryConfig({ companyWide: {}, overrides: {} });
      setLoadError(error.message || 'Could not load payroll estimate data.');
      return false;
    } finally {
      setIsDataLoaded(true);
    }
  }, [currentUser?.email, currentUser?.companyId, monthPrefix, todayStr]);

  useEffect(() => {
    load();
    const unsubscribe = navigation.addListener('focus', load);
    return () => unsubscribe();
  }, [navigation, load]);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);

  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const workdaysElapsed = elapsedWorkdaysInMonth(monthPrefix, todayStr, trackingStart);

  // HR sees employees' payroll only — never their own
  const teamMembers = useMemo(
    () =>
      users
        .filter((u) => u.role === 'EMPLOYEE' || u.role === 'MANAGER' || u.role === 'HR')
        .filter((u) => u.id !== currentUser?.id),
    [users, currentUser]
  );

  const selectedUser = users.find((u) => u.id === selectedUserId) || teamMembers[0];

  // Per-employee estimate derived from real attendance logs + approved leaves
  // of the current month, using the company policy or the employee's override.
  const getBreakdownForUser = (emp) => {
    const cfg = salaryConfig.overrides[emp?.id] || salaryConfig.companyWide;
    const base = emp?.baseSalary || cfg.baseSalary || cfg.baseSalaryDefault || 0;
    const empLogs = logs.filter(
      (l) => l.userId === emp?.id && (l.date || '').startsWith(monthPrefix)
    );
    const presentDays = empLogs.filter(
      (l) => l.status === 'PRESENT' || l.status === 'CORRECTED_PRESENT'
    ).length;
    const empLeaves = leaves.filter(
      (l) =>
        l.userId === emp?.id &&
        l.status === 'APPROVED' &&
        (l.startDate || '').startsWith(monthPrefix)
    );
    // All approved leave is paid — no unpaid-leave category exists
    const leaveDays = empLeaves.reduce((acc, l) => acc + (l.daysCount || 1), 0);
    // No punch on an elapsed working day (and not on approved leave) = absent
    const absentDays = getUnexcusedAbsentDays({
      workdaysElapsed,
      presentDays,
      paidLeaveDays: leaveDays,
    });

    return calculateSalaryEstimate({
      baseSalary: base,
      workingDaysPerPeriod: cfg.workingDaysPerPeriod,
      presentDays,
      paidLeaveDays: leaveDays,
      absentDays,
      deductionPerAbsentDay: cfg.deductionPerAbsentDay,
    });
  };

  const currentBreakdown = selectedUser ? getBreakdownForUser(selectedUser) : null;

  const handleRecalculateAll = async () => {
    setIsCalculating(true);
    try {
      const loaded = await load();
      setIsCalculating(false);
      if (!loaded) return;
      Alert.alert(
        'Payroll Synchronized',
        `All ${teamMembers.length} workforce salary records recalculated for ${monthLabel}.`
      );
    } catch (error) {
      setIsCalculating(false);
      Alert.alert('Payroll Sync Failed', error.message || 'Could not refresh payroll data.');
    }
  };

  // Syllabus Requirement: Featured Audit as ListHeaderComponent
  const renderListHeader = () => (
    <View style={styles.headerContainer}>
      {/* Control Bar */}
      <View style={[styles.controlRow, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
        <View style={styles.monthBadge}>
          <Icon name="calendar" size={16} color={palette.primary} />
          <Text style={[styles.monthText, { color: palette.textPrimary }]}>{monthLabel} Cycle</Text>
        </View>

        <AppButton
          title="Recalculate All"
          variant="primary"
          size="sm"
          icon="refresh"
          loading={isCalculating}
          disabled={isCalculating}
          style={styles.recalcBtn}
          textStyle={styles.recalcText}
          onPress={handleRecalculateAll}
        />
      </View>

      {/* Featured Audit Card for selected user */}
      {selectedUser && currentBreakdown ? (
        <View style={[styles.featuredAuditCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <View style={styles.featuredBadgeRow}>
            <View style={[styles.auditTag, { backgroundColor: palette.badge }]}>
              <Text style={[styles.auditTagText, { color: palette.text }]}>
                {`FEATURED AUDIT • ${monthLabel.toUpperCase()}`}
              </Text>
            </View>
          </View>

          <Text style={[styles.featuredEmpName, { color: palette.textPrimary }]}>
            {selectedUser?.name}
          </Text>
          <Text style={[styles.featuredEmpTitle, { color: palette.textSecondary }]}>
            {selectedUser?.title}{selectedUser?.department ? ` • ${selectedUser.department}` : ''}
          </Text>

          {/* Days Telemetry Strip */}
          <View style={styles.telemetryStrip}>
            <View style={styles.telemetryBlock}>
              <Text style={[styles.telemetryVal, { color: '#16A34A' }]}>
                {currentBreakdown.presentDays}d
              </Text>
              <Text style={styles.telemetrySub}>Present</Text>
            </View>
            <View style={styles.telemetryBlock}>
              <Text style={[styles.telemetryVal, { color: '#2563EB' }]}>
                {currentBreakdown.paidLeaveDays}d
              </Text>
              <Text style={styles.telemetrySub}>Leave</Text>
            </View>
            <View style={styles.telemetryBlock}>
              <Text style={[styles.telemetryVal, { color: '#DC2626' }]}>
                {currentBreakdown.unexcusedAbsentDays}d
              </Text>
              <Text style={styles.telemetrySub}>Absents</Text>
            </View>
          </View>

          {/* Simple Payroll Summary */}
          <View style={styles.calcRowsWrap}>
            <View style={styles.calcRow}>
              <Text style={[styles.calcLabel, { color: palette.textSecondary }]}>Base Salary</Text>
              <Text style={[styles.calcValue, { color: palette.textPrimary }]}>
                {formatCurrency(currentBreakdown.baseSalary)}
              </Text>
            </View>

            <View style={styles.calcRow}>
              <Text style={[styles.calcLabel, { color: '#DC2626' }]}>Total Deductions</Text>
              <Text style={[styles.calcValue, { color: '#DC2626' }]}>
                -{formatCurrency(currentBreakdown.totalDeductions)}
              </Text>
            </View>

            <View style={[styles.netTotalBox, { backgroundColor: palette.primary }]}>
              <Text style={styles.netTotalLabelWhite}>ESTIMATED NET PAYOUT</Text>
              <Text style={styles.netTotalValueWhite}>
                {formatCurrency(currentBreakdown.netSalary)}
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={[styles.featuredAuditCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.featuredEmpTitle, { color: palette.textSecondary }]}>
            No employees found. Ask your Company Admin to create employee accounts to run payroll.
          </Text>
        </View>
      )}

      <Text style={[styles.queueHeading, { color: palette.textPrimary }]}>
        Team Queue (Tap to Audit Employee)
      </Text>
    </View>
  );

  const renderItem = ({ item }) => {
    const isSelected = item.id === selectedUser?.id;
    const payout = getBreakdownForUser(item);
    return (
      <CardButton
        style={[
          styles.empQueueCard,
          { backgroundColor: palette.card, borderColor: palette.cardBorder },
          isSelected && { borderColor: palette.primary, borderWidth: 2 },
        ]}
        onPress={() => setSelectedUserId(item.id)}
      >
        <View style={styles.queueInfo}>
          <Text style={[styles.queueName, { color: palette.textPrimary }]}>{item.name}</Text>
          <Text style={[styles.queueTitle, { color: palette.textSecondary }]}>
            {item.title}{item.department ? ` • ${item.department}` : ''}
          </Text>
        </View>
        <View style={styles.queueRight}>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.queuePayout, { color: palette.primary }]}>
              {formatCurrency(payout.netSalary)}
            </Text>
            <Text style={[styles.itemMonthStatus, { color: '#B45309' }]}>Estimate</Text>
          </View>
          <Icon name="chevron-forward" size={16} color="#94A3B8" />
        </View>
      </CardButton>
    );
  };

  // Wait for the first AsyncStorage read so no estimate flashes without its
  // paid-leave days.
  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Employee Salary Estimates & Audit"
        subtitle="Human Resources"
        showBack
        navigation={navigation}
      />
      {loadError ? <Text style={styles.loadError}>{loadError}</Text> : null}

      {/* Syllabus Requirement: FlatList with ListHeaderComponent and ListFooterComponent */}
      <FlatList
        data={teamMembers}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={renderListHeader}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadError: {
    color: '#B91C1C',
    fontSize: 12,
    marginHorizontal: 16,
    marginTop: 8,
  },
  listContent: {
    padding: 16,
    paddingBottom: 36,
  },
  headerContainer: {
    marginBottom: 8,
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  monthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  monthText: {
    fontSize: 13,
    fontWeight: '700',
  },
  recalcBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  recalcBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recalcText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  featuredAuditCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  featuredBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  auditTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  auditTagText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  featuredEmpName: {
    fontSize: 18,
    fontWeight: '800',
  },
  featuredEmpTitle: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  telemetryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 10,
    marginBottom: 14,
  },
  telemetryBlock: {
    alignItems: 'center',
  },
  telemetryVal: {
    fontSize: 15,
    fontWeight: '800',
  },
  telemetrySub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  calcRowsWrap: {
    gap: 6,
    marginBottom: 14,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcLabel: {
    fontSize: 12,
    flex: 1,
  },
  calcValue: {
    fontSize: 12,
    fontWeight: '700',
  },
  netTotalBox: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 6,
    gap: 3,
  },
  netTotalLabelWhite: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    opacity: 0.9,
  },
  netTotalValueWhite: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  queueHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 4,
  },
  empQueueCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  queueInfo: {
    flex: 1,
  },
  queueName: {
    fontSize: 13,
    fontWeight: '700',
  },
  queueTitle: {
    fontSize: 11,
    marginTop: 2,
  },
  queueRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  queuePayout: {
    fontSize: 12,
    fontWeight: '700',
  },
  itemMonthStatus: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
});

export default SalaryEstimatesScreen;
