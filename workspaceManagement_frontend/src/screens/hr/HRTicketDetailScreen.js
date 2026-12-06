import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import {
  fetchHrTickets,
  sendTicketMessage,
  updateHrTicketStatus,
} from '../../services/ticketApi';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import HeaderBar from '../../components/common/HeaderBar';
import AppButton from '../../components/common/AppButton';
import Icon from '../../components/common/Icon';
// Shared "time ago" label — same one the requirement broadcasts use.
import { timeAgo } from '../../utils/timeAgo';

export const HRTicketDetailScreen = ({ navigation, route }) => {
  const { currentUser } = useAuth();
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('HR');

  const ticketId = route?.params?.ticketId;

  const [tickets, setTickets] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  useEffect(() => {
    const load = async () => {
      if (!currentUser?.email) {
        setLoadError('The HR account is missing its email address.');
        setIsDataLoaded(true);
        return;
      }
      try {
        setLoadError('');
        setTickets(await fetchHrTickets(currentUser.email));
      } catch (error) {
        setLoadError(error.message || 'Could not load this ticket.');
      } finally {
        setIsDataLoaded(true);
      }
    };
    load();
    const unsubscribe = navigation.addListener('focus', load);
    return () => unsubscribe();
  }, [navigation, currentUser?.email]);

  const ticket = tickets.find((t) => t.id === ticketId);

  const [replyText, setReplyText] = useState('');

  // Closed / terminal tickets are read-only: HR can read the thread but not
  // post new messages until the ticket is reopened.
  const isClosed = ticket?.status === 'RESOLVED' || ticket?.status === 'REJECTED';

  const setTicket = (updatedTicket) => {
    if (!updatedTicket) return;
    setTickets((previous) =>
      previous.map((item) => (item.id === updatedTicket.id ? updatedTicket : item))
    );
  };

  const handleCloseTicket = () => {
    if (!ticket) return;
    Alert.alert(
      'Resolve & Close Ticket',
      `Close ticket #${ticket.id} (${ticket.subject})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: '✓ Resolve & Close',
          onPress: () =>
            changeTicketStatus(
              'RESOLVED',
              'Ticket reviewed, resolved and officially closed by HR Operations.'
            ),
        },
      ]
    );
  };

  const changeTicketStatus = async (status, note) => {
    if (!ticket || !currentUser?.email || isUpdating) return;
    setIsUpdating(true);
    try {
      const updated = await updateHrTicketStatus({
        ticketId: ticket.id,
        hrEmail: currentUser.email,
        status,
        note,
      });
      setTicket(updated);
      Alert.alert('Status Updated', `Ticket #${ticket.id} is now ${status}.`);
    } catch (error) {
      Alert.alert('Ticket Update Failed', error.message || 'Could not update ticket status.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSetInProgress = () =>
    changeTicketStatus(
      'IN_PROGRESS',
      'HR Operations has picked up this ticket for investigation.'
    );

  const handleReopen = () =>
    changeTicketStatus('OPEN', 'Ticket reopened by HR Operations for follow-up review.');

  const handleSendReply = async () => {
    if (!replyText.trim() || !ticket || !currentUser?.email || isUpdating) return;
    setIsUpdating(true);
    try {
      const updated = await sendTicketMessage({
        ticketId: ticket.id,
        userEmail: currentUser.email,
        message: replyText.trim(),
      });
      setTicket(updated);
      setReplyText('');
    } catch (error) {
      Alert.alert('Reply Failed', error.message || 'Could not send this reply.');
    } finally {
      setIsUpdating(false);
    }
  };

  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  if (!ticket) {
    return (
      <View style={[styles.container, { backgroundColor: palette.background }]}>
        <HeaderBar
          title="HR Ticket"
          subtitle="Human Resources"
          showBack
          navigation={navigation}
        />
        <View style={styles.emptyStateWrap}>
          <Icon name="ticket" size={28} color="#94A3B8" />
          <Text style={[styles.emptyStateText, { color: palette.textSecondary }]}>
            {loadError || 'Ticket not found. It may have been removed — go back to the ticket queue.'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <HeaderBar
        title={`Ticket #${ticket?.id}`}
        subtitle="HR Ticket"
        showBack
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Ticket Header Card */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <View style={styles.topRow}>
            <View>
              <Text style={[styles.subject, { color: palette.textPrimary }]}>{ticket?.subject}</Text>
              <Text style={[styles.employeeSub, { color: palette.textSecondary }]}>
                Submitted by {ticket?.userName} ({ticket?.userId}) • {ticket?.date}
              </Text>
            </View>
            <View
              style={[
                styles.statusTag,
                ticket.status === 'OPEN'
                  ? styles.tagOpen
                  : ticket.status === 'IN_PROGRESS'
                  ? styles.tagProgress
                  : ticket.status === 'REJECTED'
                  ? styles.tagRejected
                  : styles.tagResolved,
              ]}
            >
              <Text
                style={[
                  styles.statusTagText,
                  ticket.status === 'OPEN'
                    ? styles.textOpen
                    : ticket.status === 'IN_PROGRESS'
                    ? styles.textProgress
                    : ticket.status === 'REJECTED'
                    ? styles.textRejected
                    : styles.textResolved,
                ]}
              >
                {ticket?.status}
              </Text>
            </View>
          </View>

          <View style={[styles.explanationBox, { backgroundColor: palette.inputBackground }]}>
            <Text style={[styles.explanationLabel, { color: palette.textSecondary }]}>Employee Explanation:</Text>
            <Text style={[styles.explanationText, { color: palette.textPrimary }]}>{ticket?.explanation}</Text>
          </View>
        </View>

        {/* HR Ticket Lifecycle & Close Controls (Available for every ticket) */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            HR Ticket Lifecycle & Resolution Controls
          </Text>
          <Text style={[styles.lifecycleSub, { color: palette.textSecondary }]}>
            Current State: {ticket.status === 'OPEN' ? 'OPEN (Pending HR Action)' : ticket.status === 'IN_PROGRESS' ? 'IN PROGRESS (Under Active Investigation)' : `${ticket.status} (Ticket Closed)`}
          </Text>

          {ticket.status === 'OPEN' && (
            <View style={styles.lifecycleBtnRow}>
              <AppButton
                title="Move to In-Progress"
                variant="secondary"
                size="md"
                icon="time"
                style={styles.inProgressBtn}
                textStyle={styles.inProgressBtnText}
                loading={isUpdating}
                disabled={isUpdating}
                onPress={handleSetInProgress}
              />

              <AppButton
                title="Resolve & Close Ticket"
                variant="success"
                size="md"
                icon="checkmark-circle"
                style={styles.closeTicketBtn}
                textStyle={styles.closeTicketBtnText}
                loading={isUpdating}
                disabled={isUpdating}
                onPress={handleCloseTicket}
              />
            </View>
          )}

          {ticket.status === 'IN_PROGRESS' && (
            <View style={styles.lifecycleBtnRow}>
              <AppButton
                title="Resolve & Close Ticket"
                variant="success"
                size="md"
                icon="checkmark-circle"
                style={[styles.closeTicketBtn, { flex: 1 }]}
                textStyle={styles.closeTicketBtnText}
                loading={isUpdating}
                disabled={isUpdating}
                onPress={handleCloseTicket}
              />
            </View>
          )}

          {(ticket.status === 'RESOLVED' || ticket.status === 'REJECTED') && (
            <View style={styles.resolvedInfoBox}>
              <View style={styles.resolvedBadgeRow}>
                <Icon name="checkmark-circle" size={18} color="#16A34A" />
                <Text style={styles.resolvedBadgeText}>Ticket is {ticket.status} & Closed</Text>
              </View>
              <AppButton
                title="Reopen Ticket"
                variant="secondary"
                size="sm"
                icon="refresh"
                style={styles.reopenBtn}
                textStyle={styles.reopenBtnText}
                loading={isUpdating}
                disabled={isUpdating}
                onPress={handleReopen}
              />
            </View>
          )}
        </View>

        {/* Audit & Discussion Timeline (Syllabus topic 3: flex column-reverse/timeline) */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Audit & Discussion Timeline
          </Text>

          <View style={styles.timelineList}>
            {(ticket?.timeline || []).map((msg, idx) => (
              <View key={idx} style={[styles.timelineItem, { borderColor: palette.divider }]}>
                <View style={styles.timelineHeader}>
                  <Text style={[styles.timelineSender, { color: palette.textPrimary }]}>{msg.sender}</Text>
                  <Text style={styles.timelineTime}>{timeAgo(msg.createdAt) || msg.time}</Text>
                </View>
                <Text style={[styles.timelineMessage, { color: palette.textSecondary }]}>{msg.message}</Text>
              </View>
            ))}
          </View>

          {/* Reply input — hidden once the ticket is closed */}
          {isClosed ? (
            <Text style={[styles.closedNote, { color: palette.textSecondary }]}>
              This ticket is closed — the discussion is read-only. Reopen it to post a reply.
            </Text>
          ) : (
            <View style={styles.replyRow}>
              <TextInput
                value={replyText}
                onChangeText={setReplyText}
                placeholder="Post an official note or reply..."
                placeholderTextColor="#94A3B8"
                style={[styles.replyInput, { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder, color: palette.textPrimary }]}
              />
              <AppButton
                title="Reply"
                variant="primary"
                size="sm"
                style={styles.sendReplyBtn}
                textStyle={styles.sendReplyText}
                loading={isUpdating}
                disabled={isUpdating}
                onPress={handleSendReply}
              />
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyStateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  emptyStateText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  subject: {
    fontSize: 16,
    fontWeight: '700',
  },
  employeeSub: {
    fontSize: 11,
    marginTop: 2,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  tagOpen: { backgroundColor: '#FEF3C7' },
  tagProgress: { backgroundColor: '#DBEAFE' },
  tagResolved: { backgroundColor: '#DCFCE7' },
  tagRejected: { backgroundColor: '#FEE2E2' },
  statusTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  textOpen: { color: '#B45309' },
  textProgress: { color: '#1D4ED8' },
  textResolved: { color: '#16A34A' },
  textRejected: { color: '#B91C1C' },
  explanationBox: {
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
  },
  explanationLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  explanationText: {
    fontSize: 13,
    lineHeight: 18,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  timelineList: {
    gap: 10,
    marginTop: 10,
    marginBottom: 14,
  },
  timelineItem: {
    borderLeftWidth: 2,
    paddingLeft: 10,
    paddingVertical: 4,
  },
  timelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  timelineSender: {
    fontSize: 12,
    fontWeight: '700',
  },
  timelineTime: {
    fontSize: 10,
    color: '#94A3B8',
  },
  timelineMessage: {
    fontSize: 12,
    lineHeight: 16,
  },
  replyRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  replyInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  sendReplyBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  sendReplyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  // Shown in place of the reply box once the ticket is closed.
  closedNote: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  lifecycleSub: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 12,
  },
  lifecycleBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inProgressBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
  },
  inProgressBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeTicketBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 8,
    gap: 6,
  },
  closeTicketBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  resolvedInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    backgroundColor: '#DCFCE7',
    borderRadius: 8,
  },
  resolvedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resolvedBadgeText: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '700',
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    gap: 4,
  },
  reopenBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
});

export default HRTicketDetailScreen;
