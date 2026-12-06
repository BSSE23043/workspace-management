import React, { useState, useEffect } from 'react';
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
  addRequirementMilestone,
  createRequirement,
  deleteRequirement,
  fetchManagerRequirements,
  publishRequirementBroadcast,
  removeRequirementMilestone,
  toggleRequirementMilestone,
  updateRequirementLifecycle,
} from '../../services/requirementApi';
import HeaderBar from '../../components/common/HeaderBar';
import AppInput from '../../components/common/AppInput';
import Icon from '../../components/common/Icon';
import CardButton from '../../components/common/CardButton';
import DatePickerModal from '../../components/common/DatePickerModal';
// Shared "time ago" label so broadcasts and client replies always show their
// real age instead of a hardcoded "Just now".
import { timeAgo } from '../../utils/timeAgo';
import {
  REQUIREMENT_LIFECYCLE_STATES,
  buildCreateRequirementPayload,
  getClientReplyCount,
  getCompanyClients,
  getSelectedRequirement,
  getRequirementProgressLabel,
  todayStr,
} from './helpers';

export const RequirementCoordinationScreen = ({ navigation }) => {
  const { currentUser } = useAuth();
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('MANAGER');

  // Requirements live in MySQL and are authored by this manager. Reload on
  // focus so client replies and milestone changes always show up fresh.
  const [requirements, setRequirements] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!currentUser?.email) {
        setIsDataLoaded(true);
        return;
      }
      try {
        const data = await fetchManagerRequirements(currentUser.email);
        if (!cancelled) setRequirements(data);
      } catch (err) {
        if (!cancelled) {
          Alert.alert(
            'Requirement Database Error',
            err.message || 'Could not load requirements.'
          );
        }
      } finally {
        if (!cancelled) setIsDataLoaded(true);
      }
    };

    load();
    const unsubscribe = navigation.addListener('focus', load);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [navigation, currentUser?.email]);

  const [selectedReqId, setSelectedReqId] = useState(null);
  const activeReq = getSelectedRequirement(requirements, selectedReqId);

  // Collapsible Form for creating requirement
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDeadline, setNewDeadline] = useState(todayStr());
  const [calendarVisible, setCalendarVisible] = useState(false);

  // Client Organization dropdown. Clients are CLIENT accounts provisioned for
  // this manager's company and now come from the company users endpoint.
  const [clients, setClients] = useState([]);
  const [clientsLoaded, setClientsLoaded] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [showClientPicker, setShowClientPicker] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const users = await fetchCompanyUsersApi(currentUser?.companyId);
        if (!cancelled) {
          setClients(getCompanyClients(users, currentUser?.companyId));
        }
      } catch {
        if (!cancelled) setClients([]);
      } finally {
        if (!cancelled) setClientsLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.companyId]);

  const selectedClient = clients.find((c) => c.id === selectedClientId) || null;

  // Milestone input
  const [newMilestoneText, setNewMilestoneText] = useState('');

  // Broadcast text and target
  const [broadcastTargetReqId, setBroadcastTargetReqId] = useState(null);
  const [broadcastText, setBroadcastText] = useState('');

  const targetReq = requirements.find((r) => r.id === broadcastTargetReqId) || activeReq;

  const handleCreateRequirement = async () => {
    if (!newTitle.trim()) {
      Alert.alert('Validation Error', 'Requirement title is required.');
      return;
    }
    if (!selectedClient) {
      Alert.alert('Validation Error', 'Please choose a client organization from the dropdown.');
      return;
    }

    try {
      const payload = buildCreateRequirementPayload({
        title: newTitle,
        client: selectedClient,
        deadline: newDeadline,
      });

      // Persists the requirement to MySQL. The client portal reads the same
      // row, so the chosen client immediately sees it on their dashboard.
      const nextReqs = await createRequirement({
        authorEmail: currentUser?.email,
        ...payload,
      });

      setRequirements(nextReqs);
      setNewTitle('');
      setSelectedClientId(null);
      setShowCreateForm(false);
      Alert.alert(
        'Requirement Created',
        `New client requirement initialized for ${selectedClient.name}.`
      );
    } catch (err) {
      Alert.alert(
        'Requirement Database Error',
        err.message || 'The requirement could not be created.'
      );
    }
  };

  const handleAddMilestone = async () => {
    if (!newMilestoneText.trim() || !activeReq?.id) return;
    try {
      const nextReqs = await addRequirementMilestone({
        reqId: activeReq.id,
        title: newMilestoneText.trim(),
        authorEmail: currentUser?.email,
      });
      setRequirements(nextReqs);
      setNewMilestoneText('');
    } catch (err) {
      Alert.alert(
        'Milestone Error',
        err.message || 'The milestone could not be added.'
      );
    }
  };

  // Minus button next to a milestone: ask first, then remove it from the
  // requirement (the backend recalculates completed / total / progress %).
  const handleRemoveMilestone = (milestone) => {
    if (!activeReq?.id) return;
    Alert.alert(
      'Remove Milestone',
      `Remove "${milestone.title}" from ${activeReq.code}? Progress will be recalculated.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const nextReqs = await removeRequirementMilestone({
                reqId: activeReq.id,
                milestoneId: milestone.id,
                authorEmail: currentUser?.email,
              });
              setRequirements(nextReqs);
            } catch (err) {
              Alert.alert(
                'Milestone Error',
                err.message || 'The milestone could not be removed.'
              );
            }
          },
        },
      ]
    );
  };

  // Minus button on the requirement header: ask first (reusing the milestone
  // minus button), then delete the whole requirement. The client portal reads
  // the same MySQL row, so it drops off the client dashboard too.
  const handleRemoveRequirement = () => {
    if (!activeReq?.id) return;
    Alert.alert(
      'Remove Requirement',
      `Remove ${activeReq.code} (${activeReq.title})? Its milestones, broadcasts and client replies will be deleted, and it will disappear from the client's dashboard.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const nextReqs = await deleteRequirement({
                reqId: activeReq.id,
                authorEmail: currentUser?.email,
              });
              setRequirements(nextReqs);
              // The deleted one can no longer be the selected requirement.
              setSelectedReqId(null);
            } catch (err) {
              Alert.alert(
                'Requirement Database Error',
                err.message || 'The requirement could not be removed.'
              );
            }
          },
        },
      ]
    );
  };

  const handlePublishBroadcast = async () => {
    if (!broadcastText.trim() || !targetReq?.id) return;
    try {
      const nextReqs = await publishRequirementBroadcast({
        reqId: targetReq.id,
        authorEmail: currentUser?.email,
        content: broadcastText.trim(),
      });
      setRequirements(nextReqs);
      setBroadcastText('');
      Alert.alert(
        'Broadcast Published',
        `Update is now published for ${targetReq.organization} (${targetReq.code}) on their executive dashboard.`
      );
    } catch (err) {
      Alert.alert(
        'Broadcast Error',
        err.message || 'The broadcast could not be published.'
      );
    }
  };

  // Wait for the first API read so the screen doesn't flash its empty state
  // while real requirements are still loading.
  if (!isDataLoaded) {
    return <View style={[styles.container, { backgroundColor: palette.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Client Requirement Coordination"
        subtitle="Engineering Management"
        showBack
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {requirements.length > 0 && (
          <View style={styles.selectorCard}>
            <Text style={[styles.selectorLabel, { color: palette.textSecondary }]}>
              Active Requirement & Client Scope:
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.reqPillsRow}>
              {requirements.map((req) => {
                const isSelected = req.id === activeReq?.id;
                return (
                  <CardButton
                    key={req.id}
                    style={[
                      styles.reqPill,
                      { borderColor: palette.cardBorder, backgroundColor: palette.card },
                      isSelected && { borderColor: palette.primary, backgroundColor: palette.badge },
                    ]}
                    onPress={() => setSelectedReqId(req.id)}
                  >
                    <Text style={[styles.reqPillCode, { color: isSelected ? palette.primary : palette.textPrimary }]}>
                      {req.code}
                    </Text>
                    <Text style={[styles.reqPillOrg, { color: palette.textSecondary }]}>
                      {req.organization}
                    </Text>
                  </CardButton>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Collapsible "+ Create New Client Requirement" Form */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <CardButton
            style={styles.collapseHeader}
            onPress={() => setShowCreateForm(!showCreateForm)}
          >
            <View style={styles.collapseTitleRow}>
              <Icon name="add-circle" size={18} color={palette.primary} />
              <Text style={[styles.collapseTitle, { color: palette.primary }]}>
                + Create New Client Requirement
              </Text>
            </View>
            <Icon
              name={showCreateForm ? 'chevron-up' : 'chevron-down'}
              size={18}
              color="#64748B"
            />
          </CardButton>

          {showCreateForm && (
            <View style={styles.createFormBody}>
              <Text style={[styles.createHelp, { color: palette.textSecondary }]}>
                Only Engineering Managers &amp; Admins can author contract requirements. Clients have review-only access.
              </Text>

              <AppInput
                label="Requirement Title *"
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder="e.g. Acme Multi-Tenant Auth & Billing"
              />

              {/* Client Organization — dropdown of the Company Admin's clients */}
              <Text style={[styles.fieldLabel, { color: palette.textPrimary, marginTop: 10 }]}>
                Client Organization *
              </Text>
              <CardButton
                style={[
                  styles.clientSelectBtn,
                  { backgroundColor: palette.inputBackground, borderColor: selectedClient ? palette.primary : palette.inputBorder },
                ]}
                activeOpacity={0.7}
                onPress={() => setShowClientPicker(!showClientPicker)}
              >
                <Text
                  style={[
                    styles.clientSelectText,
                    { color: selectedClient ? palette.textPrimary : '#94A3B8' },
                  ]}
                  numberOfLines={1}
                >
                  {selectedClient
                    ? `${selectedClient.name}${selectedClient.email ? ` — ${selectedClient.email}` : ''}`
                    : clientsLoaded
                    ? 'Select a client from your company...'
                    : 'Loading clients...'}
                </Text>
                <Icon
                  name={showClientPicker ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={palette.primary}
                />
              </CardButton>

              {showClientPicker && (
                <View
                  style={[
                    styles.clientDropdown,
                    { backgroundColor: palette.background, borderColor: palette.inputBorder },
                  ]}
                >
                  {!clientsLoaded ? (
                    <Text style={[styles.clientDropdownNote, { color: palette.textSecondary }]}>
                      Loading clients...
                    </Text>
                  ) : clients.length === 0 ? (
                    <Text style={[styles.clientDropdownNote, { color: palette.textSecondary }]}>
                      No clients have been added for your company yet. Ask your Company Admin to
                      provision a CLIENT account first.
                    </Text>
                  ) : (
                    clients.map((client) => {
                      const isClientSelected = client.id === selectedClientId;
                      return (
                        <CardButton
                          key={client.id}
                          style={[
                            styles.clientOptionRow,
                            { borderColor: palette.divider },
                            isClientSelected && { backgroundColor: palette.badge, borderColor: palette.primary },
                          ]}
                          activeOpacity={0.7}
                          onPress={() => {
                            setSelectedClientId(client.id);
                            setShowClientPicker(false);
                          }}
                        >
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.clientOptionName,
                                { color: isClientSelected ? palette.primary : palette.textPrimary },
                              ]}
                              numberOfLines={1}
                            >
                              {client.name}
                            </Text>
                            <Text style={[styles.clientOptionEmail, { color: palette.textSecondary }]} numberOfLines={1}>
                              {client.email || 'No email on file'}
                            </Text>
                          </View>
                          {isClientSelected && (
                            <Icon name="checkmark-circle" size={16} color={palette.primary} />
                          )}
                        </CardButton>
                      );
                    })
                  )}
                </View>
              )}

              {/* Contract Deadline with Calendar Picker */}
              <Text style={[styles.fieldLabel, { color: palette.textPrimary, marginTop: 10 }]}>
                Contractual Client Deadline
              </Text>
              <CardButton
                style={[styles.datePickerBtn, { backgroundColor: palette.background, borderColor: palette.inputBorder }]}
                onPress={() => setCalendarVisible(true)}
              >
                <Icon name="calendar" size={16} color={palette.primary} />
                <Text style={[styles.datePickerBtnText, { color: palette.textPrimary }]}>{newDeadline}</Text>
              </CardButton>

              <CardButton
                style={[styles.submitCreateBtn, { backgroundColor: palette.primary }]}
                onPress={handleCreateRequirement}
              >
                <Text style={styles.submitCreateText}>Save &amp; Scope Requirement</Text>
              </CardButton>
            </View>
          )}
        </View>

        {/* DatePickerModal for contract deadline */}
        <DatePickerModal
          visible={calendarVisible}
          onClose={() => setCalendarVisible(false)}
          initialDate={newDeadline}
          title="Select Contractual Client Deadline"
          onSelectDate={(newDate) => setNewDeadline(newDate)}
        />
        
        {activeReq ? (
          <>
            {/* Active Requirement Card */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <View style={styles.reqTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.reqCode, { color: palette.primary }]}>{activeReq.code}</Text>
              <Text style={[styles.reqTitle, { color: palette.textPrimary }]}>{activeReq.title}</Text>
              <Text style={[styles.orgText, { color: palette.textSecondary }]}>
                Client: {activeReq.organization}
              </Text>
            </View>
            {/* Minus button — deletes this requirement (and therefore removes it
                from the client's dashboard, which reads the same storage). */}
            <CardButton
              style={[
                styles.minusBtn,
                { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder },
              ]}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={handleRemoveRequirement}
            >
              <Text style={styles.minusBtnText}>-</Text>
            </CardButton>
          </View>

          {/* Lifecycle State Picker */}
          <Text style={[styles.fieldLabel, { color: palette.textPrimary, marginTop: 12 }]}>
            Lifecycle State
          </Text>
          <View style={styles.stateRow}>
            {REQUIREMENT_LIFECYCLE_STATES.map((st) => {
              const isSelected = activeReq.lifecycleState === st;
              return (
                <CardButton
                  key={st}
                  style={[
                    styles.stateChip,
                    { borderColor: palette.cardBorder },
                    isSelected && { backgroundColor: palette.primary, borderColor: palette.primary },
                  ]}
                  onPress={async () => {
                    try {
                      const nextReqs = await updateRequirementLifecycle({
                        reqId: activeReq.id,
                        lifecycleState: st,
                        authorEmail: currentUser?.email,
                      });
                      setRequirements(nextReqs);
                    } catch (err) {
                      Alert.alert(
                        'Lifecycle Error',
                        err.message || 'The lifecycle state could not be updated.'
                      );
                    }
                  }}
                >
                  <Text
                    style={[
                      styles.stateChipText,
                      isSelected ? { color: '#FFFFFF' } : { color: palette.textSecondary },
                    ]}
                  >
                    {st.replace('_', ' ')}
                  </Text>
                </CardButton>
              );
            })}
          </View>

          {/* Client Deliverable Milestones Checklist */}
          <View style={styles.milestoneHeaderRow}>
            <Text style={[styles.cardSubTitle, { color: palette.textPrimary }]}>
              Client Deliverable Milestones ({getRequirementProgressLabel(activeReq)})
            </Text>
          </View>

          {/* Progress bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${activeReq.progressPercent}%`, backgroundColor: palette.primary }]} />
          </View>

          <View style={styles.milestoneList}>
            {(activeReq.milestones || []).map((m) => (
              <CardButton
                key={m.id}
                style={[styles.milestoneCheckRow, { borderColor: palette.divider }]}
                onPress={async () => {
                  try {
                    const nextReqs = await toggleRequirementMilestone({
                      reqId: activeReq.id,
                      milestoneId: m.id,
                      authorEmail: currentUser?.email,
                    });
                    setRequirements(nextReqs);
                  } catch (err) {
                    Alert.alert(
                      'Milestone Error',
                      err.message || 'The milestone could not be updated.'
                    );
                  }
                }}
              >
                <View style={[styles.checkCircle, m.isCompleted && { backgroundColor: '#16A34A', borderColor: '#16A34A' }]}>
                  {m.isCompleted && <Icon name="checkmark" size={12} color="#FFFFFF" />}
                </View>
                <Text
                  style={[
                    styles.milestoneTitle,
                    { color: palette.textPrimary },
                    m.isCompleted && styles.completedStrike,
                  ]}
                >
                  {m.title}
                </Text>
                {/* Minus button — removes this milestone from the requirement */}
                <CardButton
                  style={[
                    styles.minusBtn,
                    { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder },
                  ]}
                  activeOpacity={0.7}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => handleRemoveMilestone(m)}
                >
                  <Text style={styles.minusBtnText}>-</Text>
                </CardButton>
              </CardButton>
            ))}
          </View>

          {/* + Add New Milestone Input */}
          <View style={styles.addMilestoneRow}>
            <TextInput
              value={newMilestoneText}
              onChangeText={setNewMilestoneText}
              placeholder="+ Add new milestone deliverable..."
              placeholderTextColor="#94A3B8"
              style={[styles.milestoneInput, { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder, color: palette.textPrimary }]}
            />
            <CardButton
              style={[styles.addMBtn, { backgroundColor: palette.primary }]}
              onPress={handleAddMilestone}
            >
              <Text style={styles.addMBtnText}>Add</Text>
            </CardButton>
          </View>
        </View>

        {/* Publish Client-Visible Progress Update Broadcast */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Publish Client-Visible Progress Update
          </Text>
          <Text style={[styles.privacyDesc, { color: palette.textSecondary }]}>
            Select recipient client organization and broadcast official milestone commentary directly to their executive dashboard.
          </Text>

          {/* Client Recipient Selector */}
          <Text style={[styles.fieldLabel, { color: palette.textPrimary, marginTop: 8 }]}>
            Select Target Client Organization:
          </Text>
          <View style={styles.broadcastTargetChips}>
            {requirements.map((req) => {
              const isTarget = req.id === targetReq.id;
              // How many messages the client sent on this requirement, so the
              // manager can spot a reply even while another chip is selected.
              const clientReplyCount = getClientReplyCount(req);
              return (
                <CardButton
                  key={req.id}
                  style={[
                    styles.targetChip,
                    { borderColor: palette.cardBorder, backgroundColor: palette.background },
                    isTarget && { borderColor: palette.primary, backgroundColor: palette.badge },
                  ]}
                  onPress={() => setBroadcastTargetReqId(req.id)}
                >
                  <Text style={[styles.targetChipTitle, { color: isTarget ? palette.primary : palette.textPrimary }]}>
                    {req.organization}
                  </Text>
                  <Text style={[styles.targetChipSub, { color: palette.textSecondary }]}>
                    {req.code}
                    {clientReplyCount > 0
                      ? ` • ${clientReplyCount} client ${clientReplyCount === 1 ? 'reply' : 'replies'}`
                      : ''}
                  </Text>
                </CardButton>
              );
            })}
          </View>

          <TextInput
            value={broadcastText}
            onChangeText={setBroadcastText}
            placeholder={`Draft progress broadcast for ${targetReq.organization}...`}
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={3}
            style={[styles.broadcastInput, { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder, color: palette.textPrimary }]}
          />

          <CardButton
            style={[styles.publishBtn, { backgroundColor: palette.primary }]}
            onPress={handlePublishBroadcast}
          >
            <Icon name="chatbubble-ellipses" size={15} color="#FFFFFF" />
            <Text style={styles.publishBtnText}>Publish Broadcast to {targetReq.organization}</Text>
          </CardButton>

          {/* Broadcast history — what this manager already published for the
              selected target requirement, with author + time ago. */}
          <Text style={[styles.fieldLabel, { color: palette.textPrimary, marginTop: 14 }]}>
            Published Broadcasts ({targetReq.code})
          </Text>
          {(targetReq.broadcasts || []).length === 0 ? (
            <Text style={[styles.broadcastHistoryEmpty, { color: palette.textSecondary }]}>
              Nothing published yet. Every broadcast you send will be listed here with your name
              and how long ago it was published.
            </Text>
          ) : (
            (targetReq.broadcasts || []).map((b) => (
              <View
                key={b.id}
                style={[
                  styles.broadcastHistoryItem,
                  { backgroundColor: palette.inputBackground, borderColor: palette.inputBorder },
                ]}
              >
                <View style={styles.broadcastHistoryHeader}>
                  <Text
                    style={[styles.broadcastHistoryAuthor, { color: palette.primary }]}
                    numberOfLines={1}
                  >
                    {b.author || 'Engineering Management'}
                  </Text>
                  <Text style={[styles.broadcastHistoryTime, { color: palette.textSecondary }]}>
                    {timeAgo(b.createdAt)}
                  </Text>
                </View>
                <Text style={[styles.broadcastHistoryContent, { color: palette.textPrimary }]}>
                  {b.content}
                </Text>
              </View>
            ))
          )}

          {/* Client's own messages. The client app saves them into
              clarificationReplies (addClientClarificationReply) when the client
              replies from their requirement dashboard — without this list the
              conversation was one-way and the manager never saw them. */}
          <Text style={[styles.fieldLabel, { color: palette.textPrimary, marginTop: 14 }]}>
            Client Replies ({targetReq.code})
          </Text>
          {(targetReq.clarificationReplies || []).length === 0 ? (
            <Text style={[styles.broadcastHistoryEmpty, { color: palette.textSecondary }]}>
              No messages from {targetReq.organization} yet. Replies the client sends from their
              requirement dashboard will show up here.
            </Text>
          ) : (
            (targetReq.clarificationReplies || []).map((cr) => (
              <View
                key={cr.id}
                style={[
                  styles.broadcastHistoryItem,
                  { backgroundColor: palette.badge, borderColor: palette.primary },
                ]}
              >
                <View style={styles.broadcastHistoryHeader}>
                  <Text
                    style={[styles.broadcastHistoryAuthor, { color: palette.primary }]}
                    numberOfLines={1}
                  >
                    {cr.author || 'Client Representative'}
                  </Text>
                  <Text style={[styles.broadcastHistoryTime, { color: palette.textSecondary }]}>
                    {timeAgo(cr.createdAt)}
                  </Text>
                </View>
                <Text style={[styles.broadcastHistoryContent, { color: palette.textPrimary }]}>
                  {cr.content}
                </Text>
              </View>
            ))
          )}
        </View>
          </>
        ) : (
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>No client requirements yet</Text>
            <Text style={[styles.privacyDesc, { color: palette.textSecondary }]}>
              Create a client requirement to start linking tasks, tracking milestones and broadcasting updates.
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
  collapseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  collapseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  collapseTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  createFormBody: {
    marginTop: 14,
  },
  createHelp: {
    fontSize: 11,
    marginBottom: 12,
  },
  submitCreateBtn: {
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  submitCreateText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reqTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  reqCode: {
    fontSize: 12,
    fontWeight: '800',
  },
  reqTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  orgText: {
    fontSize: 12,
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  stateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  stateChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  stateChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  milestoneHeaderRow: {
    marginBottom: 6,
  },
  cardSubTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  milestoneList: {
    gap: 8,
    marginBottom: 12,
  },
  milestoneCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    gap: 10,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  milestoneTitle: {
    fontSize: 13,
    flex: 1,
  },
  completedStrike: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  // Shared circular minus button — used to remove a milestone row and to
  // remove the whole requirement from the active requirement header.
  minusBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minusBtnText: {
    fontSize: 16,
    lineHeight: 17,
    fontWeight: '900',
    color: '#DC2626',
  },
  addMilestoneRow: {
    flexDirection: 'row',
    gap: 8,
  },
  milestoneInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
  },
  addMBtn: {
    paddingHorizontal: 14,
    borderRadius: 8,
    justifyContent: 'center',
  },
  addMBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  privacyDesc: {
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
  },
  broadcastInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    minHeight: 65,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  publishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 11,
    gap: 6,
  },
  publishBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  broadcastHistoryEmpty: {
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },
  broadcastHistoryItem: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
  },
  broadcastHistoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  broadcastHistoryAuthor: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  broadcastHistoryTime: {
    fontSize: 10,
    fontWeight: '600',
  },
  broadcastHistoryContent: {
    fontSize: 12,
    lineHeight: 18,
  },
  selectorCard: {
    marginBottom: 12,
  },
  selectorLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  reqPillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  reqPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  reqPillCode: {
    fontSize: 12,
    fontWeight: '800',
  },
  reqPillOrg: {
    fontSize: 10,
    marginTop: 1,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    marginBottom: 14,
  },
  datePickerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  clientSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    marginBottom: 6,
  },
  clientSelectText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  clientDropdown: {
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 10,
    overflow: 'hidden',
  },
  clientOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  clientOptionName: {
    fontSize: 13,
    fontWeight: '700',
  },
  clientOptionEmail: {
    fontSize: 11,
    marginTop: 2,
  },
  clientDropdownNote: {
    fontSize: 11,
    lineHeight: 16,
    padding: 12,
  },
  broadcastTargetChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  targetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  targetChipTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  targetChipSub: {
    fontSize: 10,
  },
});

export default RequirementCoordinationScreen;
