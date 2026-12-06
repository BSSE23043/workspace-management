import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  RefreshControl,
  Image,
  Modal,
  Pressable,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import HeaderBar from '../../components/common/HeaderBar';
import AppButton from '../../components/common/AppButton';
import CardButton from '../../components/common/CardButton';
import ChipButton from '../../components/common/ChipButton';
import Icon from '../../components/common/Icon';
import DatePickerModal from '../../components/common/DatePickerModal';
import { fetchCompanyUsersApi } from '../../services/api';
import { fetchCompanyAttendance, getAttendancePhotoUri } from '../../services/attendanceApi';
import { fetchHrLeaves } from '../../services/leaveApi';
import { PUNCH_DUTY_ROLES, isWeekday, isOnApprovedLeave } from '../../utils/attendanceStats';

export const CompanyAttendanceScreen = ({ navigation }) => {
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('HR');
  const { currentUser } = useAuth();

  const deviceToday = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(deviceToday);
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selectedPhotoUri, setSelectedPhotoUri] = useState(null);

  const [leaves, setLeaves] = useState([]);
  const [logs, setLogs] = useState([]);
  const [trackingStart, setTrackingStart] = useState(deviceToday);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [users, setUsers] = useState([]);
  const loadData = useCallback(async () => {
    setIsDataLoaded(false);
    if (!currentUser?.email || !currentUser?.companyId) {
      setLoadError('The HR account is missing its company assignment.');
      setIsDataLoaded(true);
      return;
    }
    try {
      setLoadError('');
      const [attendance, companyLeaves, companyUsers] = await Promise.all([
        fetchCompanyAttendance(currentUser.email, selectedDate),
        fetchHrLeaves(currentUser.email),
        fetchCompanyUsersApi(currentUser.companyId),
      ]);
      setLogs(attendance.records);
      setTrackingStart(attendance.trackingStart || deviceToday);
      setLeaves(companyLeaves);
      setUsers(companyUsers);
    } catch (error) {
      setLeaves([]);
      setLogs([]);
      setUsers([]);
      setLoadError(error.message || 'Could not load company attendance.');
    } finally {
      setIsDataLoaded(true);
    }
  }, [currentUser?.email, currentUser?.companyId, selectedDate, deviceToday]);

  useEffect(() => {
    loadData();
    const unsubscribe = navigation.addListener('focus', loadData);
    return () => unsubscribe();
  }, [navigation, loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const shiftDate = (dateStr, days) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().split('T')[0];
  };

  // Real punches for the date + synthesized rows for punch-duty users with no
  // log that day (working days only, and only for dates up to today).
  // The logged-in HR never sees their own row — staff only.
  const dateLogs = useMemo(() => {
    // Real records for the date. If HR approved a leave covering this date, any
    // record WITHOUT a verified punch (e.g. an ABSENT / geofence-fail log) is
    // shown as ON_LEAVE instead — an approved leave always beats an absence.
    // A verified punch is never replaced by an approved-leave status.
    const real = logs
      .filter((l) => l.date === selectedDate && l.userId !== currentUser?.id)
      .map((l) => {
        const hasVerifiedPunch = l.status === 'PRESENT';
        if (!hasVerifiedPunch && isOnApprovedLeave(leaves, l.userId, selectedDate)) {
          return { ...l, status: 'ON_LEAVE', statusCategory: 'APPROVED LEAVE' };
        }
        return l;
      });
    const realUserIds = new Set(real.map((l) => l.userId));
    const synth = [];
    // Absences only count from the day tracking began (first-ever log; today
    // if none) — earlier dates were not tracked and are never marked absent.
    if (selectedDate >= trackingStart && selectedDate <= deviceToday && isWeekday(selectedDate)) {
      users
        .filter(
          (u) =>
            u.isActive !== false &&
            PUNCH_DUTY_ROLES.includes(u.role) &&
            u.id !== currentUser?.id
        )
        .filter((u) => !realUserIds.has(u.id))
        .forEach((u) => {
          const onLeave = isOnApprovedLeave(leaves, u.id, selectedDate);
          synth.push({
            id: `SYNTH-${u.id}-${selectedDate}`,
            userId: u.id,
            userName: u.name,
            department: u.title || '',
            date: selectedDate,
            status: onLeave ? 'ON_LEAVE' : 'ABSENT',
            statusCategory: onLeave ? 'APPROVED LEAVE' : 'UNEXCUSED ABSENT',
            synthesized: true,
          });
        });
    }
    return [...real, ...synth];
  }, [logs, users, leaves, selectedDate, deviceToday, trackingStart, currentUser]);

  const presentList = useMemo(
    () => dateLogs.filter((l) => l.status === 'PRESENT' || l.statusCategory === 'PRESENT & VERIFIED'),
    [dateLogs]
  );
  const openSessionList = useMemo(
    () => dateLogs.filter((l) => !l.checkOutTime && l.status === 'PRESENT'),
    [dateLogs]
  );
  const absentList = useMemo(
    () => dateLogs.filter((l) => l.status === 'ABSENT' || l.status === 'ON_LEAVE' || l.statusCategory === 'UNEXCUSED ABSENT'),
    [dateLogs]
  );

  const statusPills = [
    { id: 'ALL', label: 'All', count: dateLogs.length },
    { id: 'PRESENT', label: 'Present', count: presentList.length },
    { id: 'OPEN', label: 'Open Punch', count: openSessionList.length },
    { id: 'ABSENT', label: 'Absent/Leave', count: absentList.length },
  ];

  // Group logs into SectionList sections according to selectedStatus filter
  const sections = useMemo(() => {
    const result = [];
    if (selectedStatus === 'ALL' || selectedStatus === 'PRESENT') {
      if (presentList.length > 0) {
        result.push({
          title: `PRESENT & VERIFIED (${presentList.length})`,
          data: presentList,
          accent: '#16A34A',
        });
      }
    }
    if (selectedStatus === 'OPEN') {
      if (openSessionList.length > 0) {
        result.push({
          title: `OPEN PUNCHES (${openSessionList.length})`,
          data: openSessionList,
          accent: '#2563EB',
        });
      }
    }
    if (selectedStatus === 'ALL' || selectedStatus === 'ABSENT') {
      if (absentList.length > 0) {
        result.push({
          title: `ABSENT & LEAVE LOGS (${absentList.length})`,
          data: absentList,
          accent: '#DC2626',
        });
      }
    }
    return result;
  }, [presentList, openSessionList, absentList, selectedStatus]);

  const formattedDisplayDate = useMemo(() => {
    const p = selectedDate.split('-');
    if (p.length === 3) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const label = `${months[parseInt(p[1], 10) - 1]} ${parseInt(p[2], 10)}, ${p[0]}`;
      return selectedDate === deviceToday ? `${label} (Today)` : label;
    }
    return selectedDate;
  }, [selectedDate, deviceToday]);

  const renderItem = ({ item }) => (
    <View style={[styles.logCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
      <View style={styles.logTopRow}>
        <View>
          <Text style={[styles.userName, { color: palette.textPrimary }]}>{item.userName}</Text>
          <Text style={[styles.deptText, { color: palette.textSecondary }]}>{item.department}</Text>
        </View>

        <View
          style={[
            styles.statusTag,
            item.status === 'PRESENT'
              ? styles.tagGreen
              : item.status === 'ON_LEAVE'
              ? styles.tagAmber
              : styles.tagRed,
          ]}
        >
          <Text
            style={[
              styles.statusTagText,
              item.status === 'PRESENT'
                ? styles.textGreen
                : item.status === 'ON_LEAVE'
                ? styles.textAmber
                : styles.textRed,
            ]}
          >
            {item.status}
          </Text>
        </View>
      </View>

      <View style={styles.logDetailsRow}>
        <View style={styles.detailItem}>
          <Icon name="time" size={13} color="#64748B" />
          <Text style={[styles.detailText, { color: palette.textPrimary }]}>
            {item.status === 'ON_LEAVE'
              ? 'Approved Leave — No Punch Required'
              : item.synthesized
              ? 'No Punch Recorded'
              : `${item.checkInTime || 'No Punch'} ${item.checkOutTime ? `→ ${item.checkOutTime}` : '• Open'}`}
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Icon name="location" size={13} color="#64748B" />
          <Text style={[styles.detailText, { color: palette.textPrimary }]}>
            {item.status === 'ON_LEAVE'
              ? '—'
              : item.synthesized
              ? '—'
              : item.distanceMeters !== undefined
              ? `${item.distanceMeters}m radius`
              : 'Manual Log'}
          </Text>
        </View>
      </View>

      {Boolean(item.absenceReason) && (
        <View style={[styles.noteBox, { backgroundColor: '#FEE2E2' }]}>
          <Text style={[styles.noteText, { color: '#DC2626' }]}>Reason: {item.absenceReason}</Text>
        </View>
      )}
      {item.checkInPhotoId ? (
        <Pressable
          style={styles.attendancePhoto}
          onPress={() =>
            setSelectedPhotoUri(
              getAttendancePhotoUri(item.checkInPhotoId, currentUser?.email || '')
            )
          }
          accessibilityRole="button"
          accessibilityLabel={`Open ${item.userName}'s check-in photo`}
        >
          <Image
            source={{
              uri: getAttendancePhotoUri(item.checkInPhotoId, currentUser?.email || ''),
            }}
            style={styles.attendancePhotoImage}
            resizeMode="cover"
            accessibilityLabel={`${item.userName}'s check-in photo`}
          />
        </Pressable>
      ) : item.status === 'PRESENT' ? (
        <Text style={[styles.photoUnavailable, { color: palette.textSecondary }]}>
          No check-in photo was saved for this record.
        </Text>
      ) : null}
    </View>
  );

  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Company-Wide Attendance Log"
        subtitle="Human Resources"
        showBack
        navigation={navigation}
      />

      {/* Date Stepper Bar with Calendar Picker */}
      <View style={[styles.dateBar, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
        <AppButton
          title="<"
          variant="soft"
          size="xs"
          style={styles.stepBtn}
          onPress={() => setSelectedDate((d) => shiftDate(d, -1))}
        />

        <CardButton
          style={styles.dateDisplay}
          onPress={() => setCalendarVisible(true)}
        >
          <Icon name="calendar" size={16} color={palette.primary} />
          <Text style={[styles.dateDisplayText, { color: palette.textPrimary }]}>{formattedDisplayDate}</Text>
          <Icon name="chevron-down" size={14} color={palette.textSecondary} />
        </CardButton>

        <AppButton
          title=">"
          variant="soft"
          size="xs"
          style={styles.stepBtn}
          onPress={() => setSelectedDate((d) => shiftDate(d, 1))}
        />

        <AppButton
          title="Today"
          variant="primary"
          size="xs"
          style={styles.todayBtn}
          textStyle={styles.todayBtnText}
          onPress={() => setSelectedDate(deviceToday)}
        />
      </View>

      {/* Status Filter Pills */}
      <View style={styles.filterBar}>
        {statusPills.map((pill) => {
          const isSelected = selectedStatus === pill.id;
          return (
            <ChipButton
              key={pill.id}
              variant="pill"
              selected={isSelected}
              label={`${pill.label} (${pill.count})`}
              onPress={() => setSelectedStatus(pill.id)}
              activeColor={palette.primary}
              style={styles.filterPill}
            />
          );
        })}
      </View>

      {/* Date Picker Modal */}
      <DatePickerModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        initialDate={selectedDate}
        title="Filter Company Attendance by Date"
        onSelectDate={(newDate) => setSelectedDate(newDate)}
      />

      <Modal
        visible={selectedPhotoUri !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelectedPhotoUri(null)}
      >
        <View style={styles.photoViewerBackdrop}>
          {selectedPhotoUri ? (
            <Image
              source={{ uri: selectedPhotoUri }}
              style={styles.photoViewerImage}
              resizeMode="contain"
              accessibilityLabel="Attendance photo full screen"
            />
          ) : null}
          <Pressable
            style={styles.photoViewerClose}
            onPress={() => setSelectedPhotoUri(null)}
            accessibilityRole="button"
            accessibilityLabel="Close full-screen photo"
            hitSlop={12}
          >
            <Icon name="close" size={24} color="#FFFFFF" />
          </Pressable>
        </View>
      </Modal>

      {loadError ? (
        <View style={styles.loadError}>
          <Text style={styles.loadErrorText}>{loadError}</Text>
          <AppButton title="Retry" variant="secondary" size="xs" onPress={loadData} />
        </View>
      ) : null}

      {/* Syllabus Requirement: SectionList with sticky section headers */}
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            title="Syncing GPS attendance logs..."
            tintColor={palette.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              No attendance punches recorded for {formattedDisplayDate}.
            </Text>
          </View>
        }
        ListFooterComponent={
          <View style={[styles.footerCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <Icon name="checkmark-circle" size={16} color="#16A34A" />
            <Text style={[styles.footerCardText, { color: palette.textPrimary }]}>
              Total Displayed: {dateLogs.length} Records • {loadError ? 'SYNC FAILED' : 'ALL RECORDS SYNCED'}
            </Text>
          </View>
        }
      />

      {/* Bottom Batch Bar */}
      <View style={[styles.bottomBar, { backgroundColor: palette.surface, borderTopColor: palette.cardBorder }]}>
        <AppButton
          title="Sync Attendance Log"
          variant="primary"
          size="md"
          icon="refresh"
          style={styles.batchBtn}
          textStyle={styles.batchBtnText}
          loading={refreshing}
          disabled={refreshing}
          onPress={onRefresh}
        />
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
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stepBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748B',
  },
  dateDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateDisplayText: {
    fontSize: 13,
    fontWeight: '700',
  },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  todayBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 8,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 70,
  },
  sectionHeader: {
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  logCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  attendancePhoto: {
    width: '100%',
    height: 190,
    borderRadius: 8,
    marginTop: 10,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  attendancePhotoImage: {
    width: '100%',
    height: '100%',
  },
  photoViewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoViewerImage: {
    width: '100%',
    height: '100%',
  },
  photoViewerClose: {
    position: 'absolute',
    top: 42,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoUnavailable: {
    fontSize: 11,
    marginTop: 8,
  },
  loadError: {
    marginHorizontal: 16,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  loadErrorText: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 12,
  },
  logTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
  },
  deptText: {
    fontSize: 11,
    marginTop: 1,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagGreen: { backgroundColor: '#DCFCE7' },
  tagAmber: { backgroundColor: '#FEF3C7' },
  tagRed: { backgroundColor: '#FEE2E2' },
  statusTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  textGreen: { color: '#16A34A' },
  textAmber: { color: '#D97706' },
  textRed: { color: '#DC2626' },
  logDetailsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 11,
    fontWeight: '500',
  },
  noteBox: {
    marginTop: 8,
    backgroundColor: '#FEF3C7',
    padding: 6,
    borderRadius: 6,
  },
  noteText: {
    fontSize: 11,
    color: '#92400E',
  },
  footerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginVertical: 12,
    gap: 8,
  },
  footerCardText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 13,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
    borderTopWidth: 1,
  },
  batchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  batchBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default CompanyAttendanceScreen;
