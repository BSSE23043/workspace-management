import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { fetchCompanyUsersApi } from '../../services/api';
import { loadTasks } from '../../services/taskApi';
import { fetchManagerRequirements } from '../../services/requirementApi';
import { fetchTeamAttendance } from '../../services/attendanceApi';
import HeaderBar from '../../components/common/HeaderBar';
import Icon from '../../components/common/Icon';
import CardButton from '../../components/common/CardButton';
import { todayStr, buildDashboardMetrics } from './helpers';

export const ManagerDashboardScreen = ({ navigation }) => {
  const { currentUser } = useAuth();
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('MANAGER');

  // Everything the dashboard needs comes from MySQL: users, tasks,
  // requirements and today's team punches. Reload on focus so the KPIs stay
  // fresh while the tab remains mounted.
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [requirements, setRequirements] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      const companyId = currentUser?.companyId;
      const managerEmail = currentUser?.email;
      const today = todayStr();

      const results = await Promise.allSettled([
        fetchCompanyUsersApi(companyId),
        loadTasks({ companyId }),
        managerEmail
          ? fetchManagerRequirements(managerEmail)
          : Promise.resolve([]),
        managerEmail
          ? fetchTeamAttendance(managerEmail, today)
          : Promise.resolve([]),
      ]);

      if (cancelled) return;

      const [usersResult, tasksResult, requirementsResult, attendanceResult] =
        results;

      const failedParts = [];
      if (usersResult.status === 'fulfilled') {
        setUsers(usersResult.value);
      } else {
        setUsers([]);
        failedParts.push('team roster');
      }

      if (tasksResult.status === 'fulfilled') {
        setTasks(tasksResult.value);
      } else {
        setTasks([]);
        failedParts.push('tasks');
      }

      if (requirementsResult.status === 'fulfilled') {
        setRequirements(requirementsResult.value);
      } else {
        setRequirements([]);
        failedParts.push('requirements');
      }

      if (attendanceResult.status === 'fulfilled') {
        setLogs(attendanceResult.value);
      } else {
        setLogs([]);
        failedParts.push('attendance');
      }

      setLoadError(
        failedParts.length > 0
          ? `Could not load ${failedParts.join(', ')} from the database.`
          : ''
      );
      setIsDataLoaded(true);
    };

    loadData();
    const unsubscribe = navigation.addListener('focus', loadData);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [navigation, currentUser?.companyId, currentUser?.email]);

  const today = todayStr();
  const metrics = useMemo(
    () =>
      buildDashboardMetrics({
        users,
        managerId: currentUser?.id,
        tasks,
        logs,
        requirements,
        date: today,
      }),
    [users, currentUser?.id, tasks, logs, requirements, today]
  );
  const {
    myTeam,
    teamTasks,
    conflictingTasks,
    presentCount,
    requirementsCount,
  } = metrics;

  // Wait for the first load so the KPIs don't flash "0" meanwhile.
  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Manager Operational Dashboard"
        subtitle="Engineering Management"
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Conditional Dual-Deadline Conflict Alert Card */}
        {conflictingTasks.length > 0 && (
          <View style={styles.conflictAlertCard}>
            <View style={styles.alertHeaderRow}>
              <View style={styles.alertTitleRow}>
                <Icon name="alert-triangle" size={18} color="#DC2626" />
                <Text style={styles.alertTitle}>DUAL-DEADLINE SCHEDULE RISK DETECTED</Text>
              </View>
              <View style={styles.conflictBadge}>
                <Text style={styles.conflictBadgeText}>
                  {conflictingTasks.length} CRITICAL
                </Text>
              </View>
            </View>

            <Text style={styles.conflictDescription}>
              {conflictingTasks[0]?.conflictDetails || 'A team task is scheduled past its client deadline.'}
            </Text>

            <CardButton
              style={styles.reviewTaskBtn}
              onPress={() => navigation.navigate('Tasks')}
              activeOpacity={0.8}
            >
              <Text style={styles.reviewTaskBtnText}>Review &amp; Reschedule Task →</Text>
            </CardButton>
          </View>
        )}

        {/* 2x2 KPI Grid */}
        <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
          Team Report
        </Text>
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <Text style={[styles.kpiValue, { color: '#16A34A' }]}>
              {presentCount}/{myTeam.length}
            </Text>
            <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>Team Present</Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <Text style={[styles.kpiValue, { color: '#1D4ED8' }]}>
              {teamTasks.length} ({conflictingTasks.length} Conflict)
            </Text>
            <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>Active Tasks</Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <Text style={[styles.kpiValue, { color: '#4338CA' }]}>{requirementsCount}</Text>
            <Text style={[styles.kpiLabel, { color: palette.textSecondary }]}>Requirements</Text>
          </View>
        </View>

        {loadError ? (
          <Text style={styles.dataErrorText}>
            Database unavailable: {loadError}
          </Text>
        ) : null}

        {/* Management Controls Navigation Rows */}
        <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
          Management Controls
        </Text>
        <View style={styles.controlsList}>
          <CardButton
            style={[styles.controlRow, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}
            onPress={() => navigation.navigate('ManagerAttendance')}
          >
            <View style={[styles.controlIconBox, { backgroundColor: '#DBEAFE' }]}>
              <Icon name="location" size={18} color="#1D4ED8" />
            </View>
            <View style={styles.controlInfo}>
              <Text style={[styles.controlTitle, { color: palette.textPrimary }]}>My Attendance</Text>
              <Text style={[styles.controlSub, { color: palette.textSecondary }]}>
                Mark your own check-in and check-out using GPS and photo verification
              </Text>
            </View>
            <Icon name="chevron-forward" size={16} color="#94A3B8" />
          </CardButton>

          <CardButton
            style={[styles.controlRow, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}
            onPress={() => navigation.navigate('Team Attendance')}
          >
            <View style={[styles.controlIconBox, { backgroundColor: '#DBEAFE' }]}>
              <Icon name="people" size={18} color="#1D4ED8" />
            </View>
            <View style={styles.controlInfo}>
              <Text style={[styles.controlTitle, { color: palette.textPrimary }]}>Assigned Team Attendance</Text>
              <Text style={[styles.controlSub, { color: palette.textSecondary }]}>Filter direct reports & daily presence audit</Text>
            </View>
            <Icon name="chevron-forward" size={16} color="#94A3B8" />
          </CardButton>

          <CardButton
            style={[styles.controlRow, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}
            onPress={() => navigation.navigate('Tasks')}
          >
            <View style={[styles.controlIconBox, { backgroundColor: '#FEE2E2' }]}>
              <Icon name="time" size={18} color="#DC2626" />
            </View>
            <View style={styles.controlInfo}>
              <Text style={[styles.controlTitle, { color: palette.textPrimary }]}>Team Task Board & Dual Deadlines</Text>
              <Text style={[styles.controlSub, { color: palette.textSecondary }]}>Create tasks, resolve slack & audit progress</Text>
            </View>
            <Icon name="chevron-forward" size={16} color="#94A3B8" />
          </CardButton>

          <CardButton
            style={[styles.controlRow, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}
            onPress={() => navigation.navigate('Requirements')}
          >
            <View style={[styles.controlIconBox, { backgroundColor: '#E0E7FF' }]}>
              <Icon name="flag" size={18} color="#4338CA" />
            </View>
            <View style={styles.controlInfo}>
              <Text style={[styles.controlTitle, { color: palette.textPrimary }]}>Client Requirement Sync</Text>
              <Text style={[styles.controlSub, { color: palette.textSecondary }]}>Create requirements, manage milestones & broadcasts</Text>
            </View>
            <Icon name="chevron-forward" size={16} color="#94A3B8" />
          </CardButton>
        </View>

        {/* Recent Team Tasks */}
        <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
          Recent Team Tasks
        </Text>
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          {teamTasks.length > 0 ? (
            teamTasks.slice(0, 3).map((task) => (
              <View key={task.id} style={styles.milestoneItem}>
                <View style={[styles.mDot, { backgroundColor: '#10B981' }]} />
                <View style={styles.mInfo}>
                  <Text style={[styles.mTitle, { color: palette.textPrimary }]}>
                    {task.title}
                  </Text>
                  <Text style={styles.mSub}>
                    {task.code} • {task.assignedToName || 'Unassigned'} •{' '}
                    {task.status.replace('_', ' ')}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={[styles.mSub, { color: palette.textSecondary }]}>
              No tasks assigned to your team yet. Create one from the Task Board.
            </Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  conflictAlertCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#F87171',
    borderRadius: 12,
    padding: 14,
    marginBottom: 18,
  },
  alertHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  alertTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  alertTitle: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  conflictBadge: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  conflictBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  conflictDescription: {
    color: '#7F1D1D',
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 10,
    fontWeight: '600',
  },
  reviewTaskBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 6,
    paddingVertical: 8,
    alignItems: 'center',
  },
  reviewTaskBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 18,
  },
  dataErrorText: {
    color: '#B91C1C',
    fontSize: 11,
    fontWeight: '600',
    marginTop: -8,
    marginBottom: 14,
  },
  kpiCard: {
    width: '48%',
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  kpiLabel: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  controlsList: {
    gap: 8,
    marginBottom: 18,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  controlIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  controlInfo: {
    flex: 1,
  },
  controlTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  controlSub: {
    fontSize: 11,
    marginTop: 2,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
  },
  milestoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  mDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mInfo: {
    flex: 1,
  },
  mTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  mSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
});

export default ManagerDashboardScreen;
