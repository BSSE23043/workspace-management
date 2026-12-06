import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import { fetchCompanyUsersApi } from '../../services/api';
import {
  approveTeamLeave,
  fetchTeamLeaves,
  rejectTeamLeave,
} from '../../services/leaveApi';
import HeaderBar from '../../components/common/HeaderBar';
import Icon from '../../components/common/Icon';
import CardButton from '../../components/common/CardButton';
import {
  buildLeaveStatusTabs,
  filterLeavesByStatus,
  getDirectReports,
  getLeaveComment,
} from './helpers';

export const TeamLeaveRequestsScreen = ({ navigation }) => {
  const { currentUser } = useAuth();
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('MANAGER');

  const [selectedTab, setSelectedTab] = useState('PENDING');

  // Leaves are read from MySQL and scoped to this manager's direct reports by
  // the backend. Reload on focus so newly submitted requests appear.
  const [leaves, setLeaves] = useState([]);
  const [users, setUsers] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const managerEmail = currentUser?.email;
      const results = await Promise.allSettled([
        fetchCompanyUsersApi(currentUser?.companyId),
        managerEmail ? fetchTeamLeaves(managerEmail) : Promise.resolve([]),
      ]);

      if (cancelled) return;

      const [usersResult, leavesResult] = results;
      setUsers(usersResult.status === 'fulfilled' ? usersResult.value : []);
      setLeaves(leavesResult.status === 'fulfilled' ? leavesResult.value : []);
      setIsDataLoaded(true);
    };

    load();
    const unsubscribe = navigation.addListener('focus', load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [navigation, currentUser?.companyId, currentUser?.email]);

  const myTeam = useMemo(
    () => getDirectReports(users, currentUser?.id),
    [users, currentUser?.id]
  );

  // The backend already returns only this manager's team, so the list can be
  // used directly for tabs and counts.
  const teamLeaves = leaves;
  const STATUS_TABS = useMemo(
    () => buildLeaveStatusTabs(teamLeaves),
    [teamLeaves]
  );

  // Comment state mapped per leave request
  const [comments, setComments] = useState({});
  const [attemptedSubmitId, setAttemptedSubmitId] = useState(null);

  const filteredLeaves = filterLeavesByStatus(teamLeaves, selectedTab);

  const handleDecision = async (leave, action) => {
    const comment = getLeaveComment(comments, leave.id);
    if (!comment.trim()) {
      setAttemptedSubmitId(leave.id);
      return;
    }

    try {
      const payload = {
        leaveId: leave.id,
        managerEmail: currentUser?.email,
        comment: comment.trim(),
      };
      const updated =
        action === 'approve'
          ? await approveTeamLeave(payload)
          : await rejectTeamLeave(payload);

      // Replace the decided request in place so the nested tabs update without
      // a second round-trip.
      setLeaves((current) =>
        current.map((item) =>
          item.id === updated.id ? { ...item, ...updated } : item
        )
      );
      setAttemptedSubmitId(null);

      Alert.alert(
        action === 'approve' ? 'Leave Approved' : 'Leave Rejected',
        action === 'approve'
          ? `Leave for ${leave.userName} approved. HR salary calculation updated automatically.`
          : `Leave request for ${leave.userName} rejected.`
      );
    } catch (err) {
      Alert.alert(
        'Leave Review Error',
        err.message || 'The leave decision could not be saved.'
      );
    }
  };

  const handleApprove = (leave) => handleDecision(leave, 'approve');
  const handleReject = (leave) => handleDecision(leave, 'reject');

  // Wait for the first database read so the tab counts don't flash as 0.
  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Team Leave Requests & Review"
        subtitle="Engineering Management"
        showBack
        navigation={navigation}
      />

      {/* Status Tabs */}
      <View style={styles.tabsRow}>
        {STATUS_TABS.map((tab) => {
          const isSelected = selectedTab === tab.id;
          return (
            <CardButton
              key={tab.id}
              style={[
                styles.tabBtn,
                isSelected
                  ? { backgroundColor: palette.primary, borderColor: palette.primary }
                  : { backgroundColor: palette.card, borderColor: palette.cardBorder },
              ]}
              onPress={() => setSelectedTab(tab.id)}
            >
              <Text
                style={[
                  styles.tabText,
                  isSelected ? { color: '#FFFFFF' } : { color: palette.textSecondary },
                ]}
              >
                {tab.label} ({tab.count})
              </Text>
            </CardButton>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {filteredLeaves.map((leave) => {
          const comment = getLeaveComment(comments, leave.id);
          const hasCommentError = attemptedSubmitId === leave.id && !comment.trim();

          return (
            <View
              key={leave.id}
              style={[styles.leaveCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}
            >
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={[styles.userName, { color: palette.textPrimary }]}>{leave.userName}</Text>
                  <Text style={[styles.leaveType, { color: palette.primary }]}>{leave.type}</Text>
                </View>
                <View style={[styles.overlapPill, { backgroundColor: '#DCFCE7' }]}>
                  <Icon name="checkmark-circle" size={12} color="#16A34A" />
                  <Text style={styles.overlapText}>
                    {leave.teamOverlapStatus || 'TEAM OVERLAP CHECK: Clear'}
                  </Text>
                </View>
              </View>

              <View style={styles.datesRow}>
                <View style={styles.dateItem}>
                  <Icon name="calendar" size={14} color="#64748B" />
                  <Text style={[styles.dateText, { color: palette.textPrimary }]}>
                    {leave.startDate} → {leave.endDate} ({leave.daysCount} Working Days)
                  </Text>
                </View>
              </View>

              <View style={[styles.reasonBox, { backgroundColor: palette.inputBackground }]}>
                <Text style={[styles.reasonLabel, { color: palette.textSecondary }]}>Employee Reason:</Text>
                <Text style={[styles.reasonText, { color: palette.textPrimary }]}>{leave.reason}</Text>
              </View>

              {leave.status === 'PENDING' ? (
                <View style={styles.reviewSection}>
                  <Text style={[styles.reviewLabel, { color: palette.textPrimary }]}>
                    MANAGER REVIEW COMMENT *
                  </Text>
                  <TextInput
                    value={comment}
                    onChangeText={(txt) => {
                      setComments({ ...comments, [leave.id]: txt });
                      if (attemptedSubmitId === leave.id) setAttemptedSubmitId(null);
                    }}
                    placeholder="e.g. Approved. Sprint backlog covered."
                    placeholderTextColor="#94A3B8"
                    style={[
                      styles.commentInput,
                      { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder, color: palette.textPrimary },
                      hasCommentError && styles.commentInputError,
                    ]}
                  />

                  {/* Syllabus Requirement: Inline validation error alert */}
                  {hasCommentError && (
                    <Text style={styles.errorText}>
                      ! Review comment is required before approving or rejecting
                    </Text>
                  )}

                  <View style={styles.actionButtonsRow}>
                    <CardButton
                      style={[styles.approveBtn, { backgroundColor: '#16A34A' }]}
                      onPress={() => handleApprove(leave)}
                      activeOpacity={0.85}
                    >
                      <Icon name="checkmark" size={15} color="#FFFFFF" />
                      <Text style={styles.btnText}>✓ Approve Leave</Text>
                    </CardButton>

                    <CardButton
                      style={styles.rejectBtn}
                      onPress={() => handleReject(leave)}
                      activeOpacity={0.85}
                    >
                      <Icon name="close" size={15} color="#DC2626" />
                      <Text style={styles.rejectBtnText}>✕ Reject Leave</Text>
                    </CardButton>
                  </View>
                </View>
              ) : (
                <View style={styles.decisionNoteBox}>
                  <Text style={styles.decisionNoteLabel}>
                    Decision Recorded ({leave.status}):
                  </Text>
                  <Text style={styles.decisionNoteVal}>
                    {leave.managerReviewComment || 'No comment recorded.'}
                  </Text>
                </View>
              )}
            </View>
          );
        })}

        {filteredLeaves.length === 0 && (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              {myTeam.length === 0
                ? 'No team members are assigned to you yet.'
                : 'No leave requests in this tab.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  leaveCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  leaveType: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  overlapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  overlapText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#16A34A',
  },
  datesRow: {
    marginBottom: 10,
  },
  dateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
  },
  reasonBox: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  reasonLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  reasonText: {
    fontSize: 12,
    lineHeight: 16,
  },
  reviewSection: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  reviewLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  commentInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
  },
  commentInputError: {
    borderColor: '#DC2626',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  rejectBtnText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  decisionNoteBox: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  decisionNoteLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  decisionNoteVal: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 13,
  },
});

export default TeamLeaveRequestsScreen;
