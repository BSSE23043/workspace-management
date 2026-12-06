import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  Alert,
  Share,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { fetchCompanyUsersApi } from '../../services/api';
import {
  fetchTeamAttendance,
  fetchTeamAttendanceCsv,
} from '../../services/attendanceApi';
import HeaderBar from '../../components/common/HeaderBar';
import Icon from '../../components/common/Icon';
import CardButton from '../../components/common/CardButton';

import DatePickerModal from '../../components/common/DatePickerModal';
import {
  addDays,
  buildAttendanceFilters,
  buildAttendanceSections,
  buildTeamAttendanceGroups,
  formatDisplayDate,
  getDirectReports,
  todayStr,
} from './helpers';

export const TeamAttendanceScreen = ({ navigation }) => {
  const { currentUser } = useAuth();
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('MANAGER');

  const today = todayStr();
  const [selectedDate, setSelectedDate] = useState(today);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [calendarVisible, setCalendarVisible] = useState(false);

  // The team roster and selected day's punches come from the backend.
  // The effect re-runs when the manager steps to another date.
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const managerEmail = currentUser?.email;
      const results = await Promise.allSettled([
        fetchCompanyUsersApi(currentUser?.companyId),
        managerEmail
          ? fetchTeamAttendance(managerEmail, selectedDate)
          : Promise.resolve([]),
      ]);

      if (cancelled) return;

      const [usersResult, logsResult] = results;
      setUsers(usersResult.status === 'fulfilled' ? usersResult.value : []);
      setLogs(logsResult.status === 'fulfilled' ? logsResult.value : []);
      const failedParts = [];
      if (usersResult.status === 'rejected') failedParts.push('team roster');
      if (logsResult.status === 'rejected') failedParts.push('attendance');
      setLoadError(
        failedParts.length > 0
          ? `Could not load ${failedParts.join(' and ')} from the database.`
          : ''
      );
      setIsDataLoaded(true);
    };

    load();
    const unsubscribe = navigation.addListener('focus', load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [navigation, currentUser?.companyId, currentUser?.email, selectedDate]);

  // The team = employees whose reporting line points to this manager.
  const myTeam = useMemo(
    () => getDirectReports(users, currentUser?.id),
    [users, currentUser?.id]
  );

  // Show team members with a recorded punch separately from those without one.
  const groups = useMemo(
    () =>
      buildTeamAttendanceGroups({
        team: myTeam,
        logs,
        date: selectedDate,
      }),
    [myTeam, logs, selectedDate]
  );

  const filterPills = useMemo(
    () => buildAttendanceFilters(groups, myTeam.length),
    [groups, myTeam.length]
  );

  const sections = useMemo(
    () => buildAttendanceSections({ groups, activeFilter }),
    [groups, activeFilter]
  );

  const handleExportReport = async () => {
    try {
      const csv = await fetchTeamAttendanceCsv(currentUser?.email, selectedDate);
      await Share.share({
        title: `Team attendance ${selectedDate}.csv`,
        message: csv,
      });
    } catch (error) {
      Alert.alert(
        'Attendance Export Error',
        error.message || 'The attendance CSV could not be generated.'
      );
    }
  };

  const formattedDisplayDate = useMemo(
    () => formatDisplayDate(selectedDate, today),
    [selectedDate, today]
  );

  const renderItem = ({ item }) => {
    const pillStyle =
      item.status === 'PRESENT'
        ? styles.pillGreen
        : styles.pillRed;
    const textStyle =
      item.status === 'PRESENT'
        ? styles.textGreen
        : styles.textRed;
    const label = item.status === 'PRESENT' ? 'PRESENT' : 'ABSENT';

    return (
      <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
        <View style={styles.cardTop}>
          <View>
            <Text style={[styles.name, { color: palette.textPrimary }]}>{item.name}</Text>
            <Text style={[styles.title, { color: palette.textSecondary }]}>{item.title}</Text>
          </View>
          <View style={[styles.statusPill, pillStyle]}>
            <Text style={[styles.statusText, textStyle]}>{label}</Text>
          </View>
        </View>

        <View style={styles.cardBottom}>
          <View style={styles.metaRow}>
            <Icon name="time" size={13} color="#64748B" />
            <Text style={[styles.metaText, { color: palette.textSecondary }]}>{item.checkIn}</Text>
          </View>
          <View style={styles.metaRow}>
            <Icon name="location" size={13} color="#64748B" />
            <Text style={[styles.metaText, { color: palette.textSecondary }]}>{item.distance}</Text>
          </View>
        </View>
      </View>
    );
  };

  // Wait for the first database read before rendering the day's sections.
  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Assigned Team Attendance"
        subtitle="Engineering Management"
        showBack
        navigation={navigation}
      />

      {/* Date Stepper with Calendar Launcher */}
      <View style={[styles.dateBar, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
        <CardButton
          onPress={() => setSelectedDate(addDays(selectedDate, -1))}
          accessibilityLabel="Previous Day"
        >
          <Text style={styles.stepperArrow}>&lt;</Text>
        </CardButton>

        <CardButton
          style={styles.dateRow}
          onPress={() => setCalendarVisible(true)}
          activeOpacity={0.7}
          accessibilityLabel="Open Calendar Date Picker"
        >
          <Icon name="calendar" size={16} color={palette.primary} />
          <Text style={[styles.dateText, { color: palette.textPrimary }]}>{formattedDisplayDate}</Text>
          <Icon name="chevron-down" size={14} color={palette.textSecondary} />
        </CardButton>

        <CardButton
          onPress={() => setSelectedDate(addDays(selectedDate, 1))}
          accessibilityLabel="Next Day"
        >
          <Text style={styles.stepperArrow}>&gt;</Text>
        </CardButton>

        <CardButton
          style={[styles.todayTag, { backgroundColor: palette.primary }]}
          onPress={() => setSelectedDate(today)}
        >
          <Text style={styles.todayTagText}>Today</Text>
        </CardButton>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterBar}>
        {filterPills.map((pill) => {
          const isSelected = activeFilter === pill.id;
          return (
            <CardButton
              key={pill.id}
              style={[
                styles.filterPill,
                isSelected
                  ? { backgroundColor: palette.primary, borderColor: palette.primary }
                  : { backgroundColor: palette.card, borderColor: palette.cardBorder },
              ]}
              onPress={() => setActiveFilter(pill.id)}
            >
              <Text
                style={[
                  styles.filterPillText,
                  isSelected ? { color: '#FFFFFF' } : { color: palette.textSecondary },
                ]}
              >
                {pill.label} ({pill.count})
              </Text>
            </CardButton>
          );
        })}
      </View>

      {/* Date Picker Modal */}
      <DatePickerModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        initialDate={selectedDate}
        title="Filter Team Attendance by Date"
        onSelectDate={(newDate) => setSelectedDate(newDate)}
      />

      {/* SectionList */}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={({ section: { title, accent } }) => (
          <View style={[styles.sectionHeader, { backgroundColor: palette.background }]}>
            <Text style={[styles.sectionTitle, { color: accent }]}>{title}</Text>
          </View>
        )}
        stickySectionHeadersEnabled
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          loadError ? (
            <View style={styles.loadErrorBox}>
              <Text style={styles.loadErrorText}>{loadError}</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              {loadError
                ? 'Attendance could not be loaded. Try again when the backend is available.'
                : myTeam.length === 0
                ? 'No team members are assigned to you yet.'
                : 'No attendance records for this date.'}
            </Text>
          </View>
        }
      />

      {/* Bottom Export Button */}
      <View style={[styles.bottomBar, { backgroundColor: palette.surface, borderTopColor: palette.cardBorder }]}>
        <CardButton
          style={[styles.exportBtn, { backgroundColor: palette.primary }]}
          onPress={handleExportReport}
          activeOpacity={0.85}
        >
          <Icon name="document-text" size={16} color="#FFFFFF" />
          <Text style={styles.exportBtnText}>
            Share Daily Team Attendance CSV
          </Text>
        </CardButton>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  stepperArrow: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748B',
    paddingHorizontal: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 13,
    fontWeight: '700',
  },
  todayTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  todayTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 6,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 80,
  },
  loadErrorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    marginBottom: 10,
  },
  loadErrorText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 13,
  },
  card: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginBottom: 8,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
  },
  title: {
    fontSize: 11,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pillGreen: { backgroundColor: '#DCFCE7' },
  pillRed: { backgroundColor: '#FEE2E2' },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  textGreen: { color: '#16A34A' },
  textRed: { color: '#DC2626' },
  cardBottom: {
    flexDirection: 'row',
    gap: 16,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
    borderTopWidth: 1,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 12,
    gap: 6,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default TeamAttendanceScreen;
