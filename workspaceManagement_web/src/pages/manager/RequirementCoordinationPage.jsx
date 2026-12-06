import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import {
  addMilestone,
  addRequirement,
  loadRequirements,
  publishBroadcast,
  removeMilestone,
  removeRequirement,
  toggleMilestone,
  updateLifecycleState,
} from '../../services/local/requirementStore';
import { formatDate, todayStr } from '../../utils/dates';
import { timeAgo } from '../../utils/timeAgo';
import { Page } from '../../components/layout/AppShell';
import {
  Button,
  Card,
  Chip,
  ChipGroup,
  ConfirmDialog,
  EmptyState,
  Icon,
  IconButton,
  Input,
  ProgressBar,
  Select,
  TextArea,
  useToast,
} from '../../components/ui';

// Web port of RequirementCoordinationScreen: create client requirements,
// move them through their lifecycle, manage milestones, publish broadcasts to
// the client and read the client's replies. Stored like the mobile app
// (@wms_requirements); the client picker uses the company roster from MySQL.
const LIFECYCLE_STATES = ['IN_PROGRESS', 'AWAITING_CLIENT', 'COMPLETED'];

const RequirementCoordinationPage = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const { users, loading: usersLoading } = useCompanyUsers();
  const clients = useMemo(() => users.filter((u) => u.role === 'CLIENT'), [users]);

  const [requirements, setRequirements] = useState(loadRequirements);
  const [selectedReqId, setSelectedReqId] = useState(null);
  const activeReq = requirements.find((r) => r.id === selectedReqId) || requirements[0] || null;

  const [showCreate, setShowCreate] = useState(() => loadRequirements().length === 0);
  const [newTitle, setNewTitle] = useState('');
  const [newClientId, setNewClientId] = useState('');
  const [newDeadline, setNewDeadline] = useState(todayStr);
  const [newMilestone, setNewMilestone] = useState('');
  const [broadcastText, setBroadcastText] = useState('');
  const [confirm, setConfirm] = useState(null); // { kind: 'req' } | { kind: 'ms', milestone }

  const handleCreate = (e) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === newClientId);
    if (!newTitle.trim()) return toast.error('Validation Error', 'Requirement title is required.');
    if (!client) return toast.error('Validation Error', 'Please choose a client organization from the dropdown.');
    const next = addRequirement({
      title: newTitle.trim(),
      organization: client.name,
      clientRepresentative: client.email || client.name,
      clientId: client.id,
      clientEmail: client.email || '',
      contractDeadline: newDeadline,
    });
    setRequirements(next);
    setSelectedReqId(next[0]?.id || null);
    setNewTitle('');
    setNewClientId('');
    setShowCreate(false);
    toast.success('Requirement Created', `New client requirement initialized for ${client.name}.`);
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    if (!newMilestone.trim() || !activeReq) return;
    setRequirements(addMilestone({ reqId: activeReq.id, title: newMilestone.trim() }));
    setNewMilestone('');
  };

  const handleConfirm = () => {
    if (confirm?.kind === 'req') {
      setRequirements(removeRequirement({ reqId: activeReq.id }));
      setSelectedReqId(null);
      toast.info('Requirement Removed', `${activeReq.code} was deleted.`);
    } else if (confirm?.kind === 'ms') {
      setRequirements(removeMilestone({ reqId: activeReq.id, milestoneId: confirm.milestone.id }));
    }
    setConfirm(null);
  };

  const handlePublish = (e) => {
    e.preventDefault();
    if (!broadcastText.trim() || !activeReq) return;
    setRequirements(
      publishBroadcast({
        reqId: activeReq.id,
        author: currentUser?.name ? `${currentUser.name} (Engineering Manager)` : 'Engineering Management',
        content: broadcastText.trim(),
      })
    );
    setBroadcastText('');
    toast.success('Broadcast Published', `Update is now published for ${activeReq.organization} (${activeReq.code}).`);
  };

  return (
    <Page
      eyebrow="Engineering Management"
      title="Client Requirement Coordination"
      actions={
        <Button icon={showCreate ? 'close' : 'add'} variant={showCreate ? 'outline' : 'primary'} onClick={() => setShowCreate((s) => !s)}>
          {showCreate ? 'Close Form' : 'New Requirement'}
        </Button>
      }
    >
      {showCreate && (
        <Card
          title="+ Create New Client Requirement"
          subtitle="Only Engineering Managers & Admins can author contract requirements. Clients have review-only access."
        >
          <form onSubmit={handleCreate} noValidate>
            <div className="grid-3">
              <Input label="Requirement Title *" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Acme Multi-Tenant Auth & Billing" />
              <Select
                label="Client Organization *"
                value={newClientId}
                onChange={(e) => setNewClientId(e.target.value)}
                placeholder={usersLoading ? 'Loading clients…' : 'Select a client from your company…'}
                options={clients.map((c) => ({ value: c.id, label: `${c.name}${c.email ? ` — ${c.email}` : ''}` }))}
                helperText={!usersLoading && clients.length === 0 ? 'No clients yet. Ask your Company Admin to provision a CLIENT account first.' : undefined}
              />
              <Input label="Contractual Client Deadline" type="date" value={newDeadline} onChange={(e) => setNewDeadline(e.target.value)} />
            </div>
            <div className="form-actions">
              <Button type="submit" icon="checkmark">
                Save &amp; Scope Requirement
              </Button>
            </div>
          </form>
        </Card>
      )}

      {requirements.length === 0 ? (
        <EmptyState
          icon="flag"
          title="No client requirements yet"
          message="Create a client requirement to start tracking milestones and broadcasting updates."
        />
      ) : (
        <>
          <span className="field-label">Active Requirement &amp; Client Scope</span>
          <div className="emp-chip-row mb-12">
            {requirements.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`emp-chip ${r.id === activeReq?.id ? 'is-selected' : ''}`}
                onClick={() => setSelectedReqId(r.id)}
                aria-pressed={r.id === activeReq?.id}
              >
                <span className="emp-chip-name">{r.code}</span>
                <span className="list-item-sub">{r.organization}</span>
                <span className="emp-chip-salary">{r.progressPercent}% complete</span>
              </button>
            ))}
          </div>

          {activeReq && (
            <div className="grid-2 align-start">
              <div className="stack">
                <Card>
                  <div className="log-top">
                    <div>
                      <span className="ticket-id">{activeReq.code}</span>
                      <h2 className="org-name">{activeReq.title}</h2>
                      <p className="text-secondary">
                        Client: {activeReq.organization}
                        {activeReq.contractDeadline ? ` • Due ${formatDate(activeReq.contractDeadline)}` : ''}
                      </p>
                    </div>
                    <IconButton icon="trash" label={`Remove ${activeReq.code}`} className="icon-btn-danger" onClick={() => setConfirm({ kind: 'req' })} />
                  </div>
                  <span className="field-label mt-8">Lifecycle State</span>
                  <ChipGroup>
                    {LIFECYCLE_STATES.map((st) => (
                      <Chip
                        key={st}
                        label={st.replace('_', ' ')}
                        selected={activeReq.lifecycleState === st}
                        onClick={() => setRequirements(updateLifecycleState({ reqId: activeReq.id, lifecycleState: st }))}
                      />
                    ))}
                  </ChipGroup>
                </Card>

                <Card
                  title="Client Deliverable Milestones"
                  subtitle={`${activeReq.completedMilestones}/${activeReq.totalMilestones} Completed • ${activeReq.progressPercent}%`}
                >
                  <ProgressBar value={activeReq.progressPercent} tone="success" />
                  <ul className="milestone-list">
                    {(activeReq.milestones || []).map((m) => (
                      <li key={m.id} className={m.isCompleted ? 'is-done' : ''}>
                        <label>
                          <input
                            type="checkbox"
                            checked={m.isCompleted}
                            onChange={() => setRequirements(toggleMilestone({ reqId: activeReq.id, milestoneId: m.id }))}
                          />
                          <span>{m.title}</span>
                        </label>
                        <IconButton icon="close" size={14} label={`Remove milestone ${m.title}`} onClick={() => setConfirm({ kind: 'ms', milestone: m })} />
                      </li>
                    ))}
                  </ul>
                  <form className="reply-row" onSubmit={handleAddMilestone}>
                    <input
                      className="input"
                      value={newMilestone}
                      onChange={(e) => setNewMilestone(e.target.value)}
                      placeholder="+ Add new milestone deliverable..."
                      aria-label="New milestone"
                    />
                    <Button type="submit" variant="outline" disabled={!newMilestone.trim()}>
                      Add
                    </Button>
                  </form>
                </Card>
              </div>

              <div className="stack">
                <Card
                  title="Publish Client-Visible Progress Update"
                  subtitle={`Broadcast official milestone commentary to ${activeReq.organization}'s dashboard.`}
                >
                  <form onSubmit={handlePublish}>
                    <TextArea
                      label={`Broadcast for ${activeReq.organization} (${activeReq.code})`}
                      rows={3}
                      value={broadcastText}
                      onChange={(e) => setBroadcastText(e.target.value)}
                      placeholder={`Draft progress broadcast for ${activeReq.organization}...`}
                    />
                    <Button type="submit" icon="chatbubble-ellipses" fullWidth disabled={!broadcastText.trim()}>
                      Publish Broadcast to {activeReq.organization}
                    </Button>
                  </form>
                </Card>

                <Card title={`Published Broadcasts (${(activeReq.broadcasts || []).length})`}>
                  {(activeReq.broadcasts || []).length === 0 ? (
                    <p className="text-secondary">Nothing published yet. Every broadcast you send will be listed here.</p>
                  ) : (
                    <ol className="timeline">
                      {activeReq.broadcasts.map((b) => (
                        <li key={b.id} className="timeline-item">
                          <div className="timeline-head">
                            <strong>{b.author || 'Engineering Management'}</strong>
                            <span>{timeAgo(b.createdAt) || b.time}</span>
                          </div>
                          <p>{b.content}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>

                <Card title={`Client Replies (${(activeReq.clarificationReplies || []).length})`}>
                  {(activeReq.clarificationReplies || []).length === 0 ? (
                    <p className="text-secondary">
                      No messages from {activeReq.organization} yet. Replies the client sends will show up here.
                    </p>
                  ) : (
                    <ol className="timeline">
                      {activeReq.clarificationReplies.map((cr) => (
                        <li key={cr.id} className="timeline-item timeline-client">
                          <div className="timeline-head">
                            <strong>{cr.author || 'Client Representative'}</strong>
                            <span>{timeAgo(cr.createdAt) || cr.time}</span>
                          </div>
                          <p>{cr.content}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.kind === 'req' ? 'Remove Requirement' : 'Remove Milestone'}
        message={
          confirm?.kind === 'req'
            ? `Remove ${activeReq?.code} (${activeReq?.title})? Its milestones, broadcasts and client replies will be deleted.`
            : `Remove "${confirm?.milestone?.title}" from ${activeReq?.code}? Progress will be recalculated.`
        }
        confirmLabel="Remove"
        tone="danger"
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirm}
      />
    </Page>
  );
};

export default RequirementCoordinationPage;
