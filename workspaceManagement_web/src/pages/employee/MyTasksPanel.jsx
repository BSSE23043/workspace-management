import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { addTaskLog, loadMyTasks, updateTaskStatus } from '../../services/taskApi';
import { formatDate } from '../../utils/dates';
import { Alert, Badge, Button, Card, Chip, ChipGroup, EmptyState, Icon, InlineFeedback, Loader, ProgressBar, SectionTitle, StatusBadge, TextArea, useInlineFeedback } from '../../components/ui';

// Web port of MyTasksScreen: status tabs, the active-task workspace (progress
// controller, state + note form, manager/employee message thread) and the
// task backlog. Only the internal deadline is shown — the client deadline is
// deliberately hidden from engineers.
const TASK_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'TO_DO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'COMPLETED', label: 'Completed' },
];
const TASK_STATES = ['TO_DO', 'IN_PROGRESS', 'COMPLETED'];
const QUICK_PERCENTS = [25, 50, 75, 100];
const clampPct = (n) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

const MyTasksPanel = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);
  const [taskState, setTaskState] = useState('IN_PROGRESS');
  const [percent, setPercent] = useState(0);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const author = { author: currentUser?.name, authorEmail: currentUser?.email, companyId: currentUser?.companyId };

  const reload = useCallback(async () => {
    try {
      setTasks(await loadMyTasks({ userEmail: currentUser?.email, companyId: currentUser?.companyId }));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not load tasks from the database.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email, currentUser?.companyId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const activeTask = tasks.find((t) => t.id === selectedId) || tasks[0];

  // Reset the editor whenever a different task becomes active.
  useEffect(() => {
    if (!activeTask) return;
    setTaskState(activeTask.status || 'IN_PROGRESS');
    setPercent(clampPct(Number(activeTask.progressPercent)));
    setNote(activeTask.notes || '');
    setMessage('');
  }, [activeTask?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // loadMyTasks returns the company list filtered to me; writes return the
  // whole company list, so filter again after each save.
  const keepMine = (list) => {
    const me = String(currentUser?.email || '').toLowerCase();
    return list.filter((t) => (t.assignedToEmails || []).some((e) => String(e).toLowerCase() === me));
  };

  const handleSave = async () => {
    setBusy('save');
    try {
      const next = await updateTaskStatus({
        taskId: activeTask.id,
        status: taskState,
        progressPercent: percent,
        note: note.trim() || `Progress recorded at ${percent}%`,
        ...author,
      });
      setTasks(keepMine(next));
      setNote('');
      showFeedback('success', 'Progress Saved', `Task ${activeTask.code} updated to ${taskState.replace('_', ' ')} (${percent}%). Manager notified.`);
    } catch (err) {
      showFeedback('danger', 'Task Database Error', err.message || 'Progress could not be saved.');
    } finally {
      setBusy('');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy('message');
    try {
      setTasks(keepMine(await addTaskLog({ taskId: activeTask.id, note: message.trim(), ...author })));
      setMessage('');
    } catch (err) {
      showFeedback('danger', 'Task Database Error', err.message || 'The message could not be sent.');
    } finally {
      setBusy('');
    }
  };

  if (loading) return <Loader label="Loading your tasks…" />;

  const filtered = tasks.filter((t) => tab === 'ALL' || t.status === tab);
  const countFor = (id) => (id === 'ALL' ? tasks.length : tasks.filter((t) => t.status === id).length);

  return (
    <>
      <InlineFeedback feedback={feedback} />
      {Boolean(loadError) && <Alert tone="danger" title="Task database unavailable">{loadError}</Alert>}
      {!loadError && tasks.length === 0 ? (
        <EmptyState icon="briefcase" title="No tasks assigned yet" message="Tasks your manager assigns to you will appear here." />
      ) : (
        <div className="grid-2 align-start">
          {activeTask && (
            <div className="stack">
              <Card>
                <div className="ticket-top mb-12">
                  <span className="ticket-id">{activeTask.code}</span>
                  <StatusBadge status={activeTask.status} />
                  {activeTask.priority && <Badge tone="neutral">{activeTask.priority}</Badge>}
                </div>
                <h2 className="org-name">{activeTask.title}</h2>
                {Boolean(activeTask.description) && <p className="text-secondary mt-8 pre-wrap">{activeTask.description}</p>}
                <p className="ticket-user mt-8">
                  <Icon name="calendar" size={14} /> Deadline: {formatDate(activeTask.internalDeadline)}
                </p>
              </Card>

              <Card title={`Completion Progress: ${percent}%`} action={
                <div className="row">
                  <Button size="sm" variant="ghost" onClick={() => setPercent((p) => clampPct(p - 10))}>-10%</Button>
                  <Button size="sm" variant="ghost" onClick={() => setPercent((p) => clampPct(p + 10))}>+10%</Button>
                </div>
              }>
                <ProgressBar value={percent} />
                <ChipGroup className="mt-8">
                  {QUICK_PERCENTS.map((pct) => (
                    <Chip key={pct} label={`${pct}%`} selected={percent === pct} onClick={() => setPercent(pct)} />
                  ))}
                </ChipGroup>

                <span className="field-label mt-8">Update Sprint Progress &amp; Deliverables</span>
                <ChipGroup>
                  {TASK_STATES.map((st) => (
                    <Chip key={st} variant="tab" label={st.replace('_', ' ')} selected={taskState === st} onClick={() => setTaskState(st)} />
                  ))}
                </ChipGroup>
                <div className="mt-8">
                  <TextArea
                    label="Progress Note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Log engineer progress notes for sprint review..."
                  />
                </div>
                <Button fullWidth loading={busy === 'save'} onClick={handleSave}>
                  Save Progress Update
                </Button>
              </Card>

              <Card title="Progress Messages" subtitle="Shared thread with your manager on this task">
                {(activeTask.logs || []).length === 0 ? (
                  <p className="text-secondary mb-12">No messages yet. Progress updates exchanged with your manager on this task will appear here.</p>
                ) : (
                  <ol className="timeline">
                    {activeTask.logs.map((log, idx) => (
                      <li key={log.id || idx} className="timeline-item">
                        <div className="timeline-head">
                          <strong>{log.authorName || log.author || (String(log.note).startsWith('Manager Note:') ? 'Manager' : 'System')}</strong>
                          <span>{log.time}</span>
                        </div>
                        <p>{log.note}</p>
                      </li>
                    ))}
                  </ol>
                )}
                <form className="reply-row" onSubmit={handleSend}>
                  <input
                    className="input"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Message your manager about this task..."
                    aria-label="Message your manager"
                  />
                  <Button type="submit" loading={busy === 'message'} disabled={!message.trim()}>
                    Send
                  </Button>
                </form>
              </Card>
            </div>
          )}

          <div>
            <ChipGroup className="mb-12">
              {TASK_TABS.map((t) => (
                <Chip key={t.id} variant="tab" label={t.label} count={countFor(t.id)} selected={tab === t.id} onClick={() => setTab(t.id)} />
              ))}
            </ChipGroup>
            <SectionTitle>Sprint Task Backlog ({filtered.length})</SectionTitle>
            {filtered.length === 0 ? (
              <Card>
                <p className="text-secondary">No tasks in this status.</p>
              </Card>
            ) : (
              <ul className="queue-list">
                {filtered.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      className={`ticket-card task-pick ${t.id === activeTask?.id ? 'is-selected' : ''}`}
                      onClick={() => setSelectedId(t.id)}
                    >
                      <span className="ticket-top">
                        <span className="ticket-id">{t.code}</span>
                        <StatusBadge status={t.status} />
                        {t.priority && <Badge tone="neutral">{t.priority}</Badge>}
                      </span>
                      <span className="ticket-subject">{t.title}</span>
                      {Boolean(t.description) && <span className="ticket-expl">{t.description}</span>}
                      <span className="ticket-user">
                        Target: {formatDate(t.internalDeadline)} • {t.progressPercent || 0}% •{' '}
                        {t.id === activeTask?.id ? 'Active in Workspace' : 'Inspect & Edit'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default MyTasksPanel;
