import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useMyTeam from '../../hooks/useMyTeam';
import { createTask, loadTasks } from '../../services/taskApi';
import { addDays, formatDate, todayStr } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Badge, Button, Card, Chip, ChipGroup, EmptyState, Icon, IconButton, InlineFeedback, Input, Loader, ProgressBar, StatusBadge, TextArea, useInlineFeedback } from '../../components/ui';
import { DeadlineCheck, EngineerPicker, PriorityPicker, taskHasConflict } from './taskShared';

// Web port of TaskManagementScreen: status tabs, collapsible create & assign
// form with the dual-deadline check, and the team task cards (MySQL tasks).
const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'TO_DO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'COMPLETED', label: 'Completed' },
];
const PRIORITY_TONE = { CRITICAL: 'danger', HIGH: 'warning', MEDIUM: 'info', LOW: 'neutral' };

const TaskManagementPage = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const { team, loading: teamLoading, error: teamError } = useMyTeam();
  const companyId = currentUser?.companyId;

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('ALL');
  const [isCreateOpen, setIsCreateOpen] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedToIds, setAssignedToIds] = useState([]);
  const [priority, setPriority] = useState('HIGH');
  const [internalDeadline, setInternalDeadline] = useState(todayStr);
  const [clientDeadline, setClientDeadline] = useState(() => addDays(todayStr(), 7));
  const [hasFormError, setHasFormError] = useState(false);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    try {
      setTasks(await loadTasks({ companyId }));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not load tasks from the database.');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const filtered = useMemo(() => tasks.filter((t) => activeTab === 'ALL' || t.status === activeTab), [tasks, activeTab]);
  const count = (id) => (id === 'ALL' ? tasks.length : tasks.filter((t) => t.status === id).length);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setHasFormError(true);
      return;
    }
    if (team.length === 0) {
      showFeedback('danger', 'No Team Members', 'No employees report to you yet, so a task cannot be assigned.');
      return;
    }
    if (assignedToIds.length === 0) {
      showFeedback('danger', 'Select Engineer', 'Click at least one engineer to assign this task.');
      return;
    }
    const names = team.filter((u) => assignedToIds.includes(u.id)).map((u) => u.name);
    setSaving(true);
    try {
      setTasks(
        await createTask({
          companyId,
          title: title.trim(),
          description: description.trim(),
          assignedToIds,
          createdByEmail: currentUser?.email,
          priority,
          internalDeadline,
          clientDeadline,
        })
      );
      showFeedback('success', 'Task Created & Assigned', `Task "${title.trim()}" assigned to ${names.join(', ')}.`);
      setTitle('');
      setDescription('');
      setHasFormError(false);
    } catch (err) {
      showFeedback('danger', 'Task Database Error', err.message || 'The task could not be saved. Is the backend server running?');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page
      eyebrow="Engineering Management"
      title="Team Task Board & Dual Deadlines"
      actions={<IconButton icon="refresh" label="Reload tasks" onClick={reload} />}
    >
      <InlineFeedback feedback={feedback} />
      <ChipGroup className="mb-12">
        {STATUS_TABS.map((t) => (
          <Chip key={t.id} variant="tab" label={t.label} count={count(t.id)} selected={activeTab === t.id} onClick={() => setActiveTab(t.id)} />
        ))}
      </ChipGroup>
      {Boolean(teamError) && <Alert tone="danger" title="Team roster unavailable">{teamError}</Alert>}

      <button type="button" className="collapse-head" onClick={() => setIsCreateOpen((o) => !o)} aria-expanded={isCreateOpen}>
        <span className="module-icon">
          <Icon name="add" size={18} />
        </span>
        <span>
          <span className="module-title">{isCreateOpen ? 'Hide Task Creation Form' : '+ Create & Assign New Task'}</span>
          <span className="module-desc">Dual-Deadline Engine • Assign to multiple engineers</span>
        </span>
        <Icon name={isCreateOpen ? 'chevron-up' : 'chevron-down'} size={18} />
      </button>

      {isCreateOpen && (
        <Card
          title="Create & Assign New Task (Dual-Deadline Engine)"
          subtitle="System compares Internal vs External Client due dates to detect schedule risks"
        >
          <form onSubmit={handleCreate} noValidate>
            <div className="grid-2 align-start">
              <div>
                <Input
                  label="Task Title *"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Implement WebSocket Reconnection Strategy"
                  error={hasFormError && !title.trim() ? 'Task title is required' : null}
                />
                <TextArea label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional details for the engineers" />
              </div>
              <div>
                <span className="field-label">Assign To Engineers ({assignedToIds.length} selected)</span>
                {teamLoading ? <Loader label="Loading team…" /> : <EngineerPicker engineers={team} selected={assignedToIds} onChange={setAssignedToIds} />}
                <span className="field-label mt-8">Priority</span>
                <PriorityPicker value={priority} onChange={setPriority} />
                <div className="grid-2 mt-8">
                  <Input label="Internal Due" type="date" value={internalDeadline} onChange={(e) => setInternalDeadline(e.target.value)} />
                  <Input label="Client Due" type="date" value={clientDeadline} onChange={(e) => setClientDeadline(e.target.value)} />
                </div>
              </div>
            </div>
            <DeadlineCheck internalDeadline={internalDeadline} clientDeadline={clientDeadline} />
            <div className="form-actions">
              <Button type="submit" loading={saving} icon="checkmark">
                Assign Task to Selected Engineers
              </Button>
            </div>
          </form>
        </Card>
      )}

      <h3 className="section-heading">Active Team Tasks ({filtered.length})</h3>
      <p className="field-help mb-12">Click any task to review its timeline or sync it with a client milestone.</p>

      {Boolean(loadError) && (
        <Alert tone="danger" title="Task database unavailable">
          {loadError} Start MySQL and the backend (npm run dev), then reload.
        </Alert>
      )}

      {loading ? (
        <Loader label="Loading tasks…" />
      ) : filtered.length === 0 ? (
        <EmptyState icon="briefcase" title="No tasks" message="No tasks in this tab yet." />
      ) : (
        <ul className="log-grid">
          {filtered.map((t) => {
            const conflict = taskHasConflict(t);
            return (
              <li key={t.id}>
                <Link to={`/manager/tasks/${t.id}`} className={`ticket-card ${conflict ? 'is-conflict' : ''}`}>
                  <span className="ticket-top">
                    <span className="ticket-id">{t.code}</span>
                    <Badge tone={PRIORITY_TONE[t.priority] || 'neutral'}>{t.priority}</Badge>
                    {t.isMilestoneSynced && <Badge tone="success">Synced</Badge>}
                    <span className="ticket-date">
                      <StatusBadge status={t.status} />
                    </span>
                  </span>
                  <span className={`deadline-flag ${conflict ? 'tone-text-danger' : 'tone-text-success'}`}>
                    {conflict
                      ? `⚠ DEADLINE CONFLICT (+${Math.abs(t.bufferDays)} days over client due)`
                      : `✓ On Track (${t.bufferDays} days safety buffer)`}
                  </span>
                  <span className="ticket-subject">{t.title}</span>
                  {Boolean(t.description) && <span className="ticket-expl">{t.description}</span>}
                  <span className="due-row">
                    <span>
                      Internal: <strong>{formatDate(t.internalDeadline)}</strong>
                    </span>
                    <span>
                      Client: <strong>{formatDate(t.clientDeadline)}</strong>
                    </span>
                  </span>
                  <ProgressBar value={t.progressPercent} tone={conflict ? 'danger' : 'primary'} showLabel />
                  <span className="ticket-user">
                    <Icon name="person" size={13} /> {t.assignedToName}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
};

export default TaskManagementPage;
