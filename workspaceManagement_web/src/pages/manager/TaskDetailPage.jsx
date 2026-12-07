import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useMyTeam from '../../hooks/useMyTeam';
import { addTaskLog, editTask, loadTasks, toggleMilestoneSync } from '../../services/taskApi';
import { daysBetween, formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Badge, Button, Card, EmptyState, Icon, InlineFeedback, Input, Loader, Modal, ProgressBar, StatusBadge, TextArea, useInlineFeedback } from '../../components/ui';
import { DeadlineCheck, EngineerPicker, PriorityPicker } from './taskShared';

// Web port of TaskDetailScreen: task header with edit modal, 50/50
// dual-deadline risk analysis, chronological progress log with manager notes
// and the client-milestone sync toggle.
const TaskDetailPage = () => {
  const { taskId } = useParams();
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const { team, error: teamError } = useMyTeam();
  const companyId = currentUser?.companyId;

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState(null);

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

  const task = tasks.find((t) => String(t.id) === String(taskId));
  const author = { author: currentUser?.name, authorEmail: currentUser?.email, companyId };

  if (loading) {
    return (
      <Page eyebrow="Task Detail & Audit" title="Task Detail" back="/manager/tasks">
        <Loader label="Loading task…" />
      </Page>
    );
  }

  if (!task) {
    return (
      <Page eyebrow="Task Detail & Audit" title="Task Detail" back="/manager/tasks">
        {loadError ? (
          <Alert tone="danger" title="Task database unavailable">
            {loadError} Start MySQL and the backend, then reopen this task.
          </Alert>
        ) : (
          <EmptyState icon="briefcase" title="Task not found" message="This task no longer exists or has not been assigned yet." />
        )}
      </Page>
    );
  }

  const diff = daysBetween(task.internalDeadline, task.clientDeadline);
  const conflict = diff < 0;

  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      setTasks(await fn());
      if (success) showFeedback('success', ...success);
      return true;
    } catch (err) {
      showFeedback('danger', 'Task Database Error', err.message || 'The change could not be saved.');
      return false;
    } finally {
      setBusy('');
    }
  };

  const handlePostNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    const ok = await run('note', () => addTaskLog({ taskId: task.id, note: `Manager Note: ${note.trim()}`, ...author }), [
      'Note Posted',
      'Manager progress note attached to the task timeline.',
    ]);
    if (ok) setNote('');
  };

  const handleToggleSync = () => {
    const next = !task.isMilestoneSynced;
    run(
      'sync',
      () => toggleMilestoneSync({ taskId: task.id, isSynced: next, ...author }),
      next
        ? ['Milestone Synced', `Task ${task.code} marked ready and synchronized with Client Deliverables.`]
        : ['Milestone Sync Reverted', `Task ${task.code} sync status has been un-marked and returned to In Progress.`]
    );
  };

  const openEdit = () => {
    setEdit({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'MEDIUM',
      internalDeadline: task.internalDeadline,
      clientDeadline: task.clientDeadline,
      assignedToIds: task.assignedToIds || [],
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!edit.title.trim()) {
      showFeedback('danger', 'Validation Error', 'Task title cannot be empty.');
      return;
    }
    const ok = await run(
      'edit',
      () =>
        editTask({
          taskId: task.id,
          ...edit,
          title: edit.title.trim(),
          description: edit.description.trim(),
          ...author,
        }),
      ['Task Updated', `Task ${task.code} details saved successfully.`]
    );
    if (ok) setEditOpen(false);
  };

  // Engineers selectable in the edit modal: my team plus anyone already assigned.
  const assignable = [
    ...team,
    ...(task.assignedToIds || [])
      .filter((id) => !team.some((u) => u.id === id))
      .map((id, i) => ({ id, name: task.assignedToNames?.[task.assignedToIds.indexOf(id)] || id, key: i })),
  ];

  return (
    <Page eyebrow="Task Detail & Audit" title={task.code} back="/manager/tasks" actions={<Button variant="outline" icon="settings" onClick={openEdit}>Edit Task</Button>}>
      <InlineFeedback feedback={feedback} />
      {Boolean(teamError) && <Alert tone="danger" title="Team roster unavailable">{teamError}</Alert>}
      <div className="grid-2 align-start">
        <div className="stack">
          <Card>
            <div className="ticket-top mb-12">
              <span className="ticket-id">{task.code}</span>
              <StatusBadge status={task.status} />
              <Badge tone="neutral">{task.priority}</Badge>
              {task.isMilestoneSynced && <Badge tone="success">Synced</Badge>}
            </div>
            <h2 className="org-name">{task.title}</h2>
            {Boolean(task.description) && <p className="text-secondary mt-8 pre-wrap">{task.description}</p>}
            <p className="ticket-user mt-8">
              <Icon name="person" size={14} /> Assigned: {task.assignedToName}
            </p>
            <div className="mt-8">
              <ProgressBar value={task.progressPercent} showLabel tone={conflict ? 'danger' : 'primary'} />
            </div>
          </Card>

          <Card title="50% / 50% Dual-Deadline Schedule Risk Analysis">
            <div className="deadline-split">
              <div>
                <span className="coord-label">INTERNAL EMPLOYEE DUE</span>
                <strong>{formatDate(task.internalDeadline)}</strong>
                <span className="field-help">Engineering Target</span>
              </div>
              <div>
                <span className="coord-label">EXTERNAL CLIENT DUE</span>
                <strong>{formatDate(task.clientDeadline)}</strong>
                <span className="field-help">Client Contract SLA</span>
              </div>
            </div>
            <div className={`note-box ${conflict ? 'tone-danger' : 'tone-success'}`}>
              <strong>{conflict ? 'CRITICAL SLACK DEFICIT' : 'SAFETY BUFFER VERIFIED'}</strong>
              <br />
              {conflict
                ? `Task will finish ${Math.abs(diff)} days AFTER client contractual deadline!`
                : `Engineering delivery has a ${diff}-day safety margin before external client delivery.`}
            </div>
          </Card>

          {task.isMilestoneSynced ? (
            <div className="resolved-box">
              <span>
                <Icon name="checkmark-done" size={16} /> Synced with Client Milestone
              </span>
              <Button size="sm" variant="danger" icon="refresh" loading={busy === 'sync'} onClick={handleToggleSync}>
                Revert Milestone Sync
              </Button>
            </div>
          ) : (
            <Button size="lg" icon="checkmark-done" fullWidth loading={busy === 'sync'} onClick={handleToggleSync}>
              Mark Ready for Client Milestone Sync
            </Button>
          )}
        </div>

        <Card title="Chronological Progress Log">
          {(task.logs || []).length === 0 ? (
            <p className="text-secondary mb-12">No progress entries yet.</p>
          ) : (
            <ol className="timeline">
              {task.logs.map((log, idx) => (
                <li key={log.id || idx} className="timeline-item">
                  <div className="timeline-head">
                    <strong>{log.authorName || log.author || 'Update'}</strong>
                    <span>{log.time}</span>
                  </div>
                  <p>{log.note}</p>
                </li>
              ))}
            </ol>
          )}
          <form className="reply-row" onSubmit={handlePostNote}>
            <input
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add review feedback or instruction..."
              aria-label="Post manager note"
            />
            <Button type="submit" loading={busy === 'note'} disabled={!note.trim()}>
              Post
            </Button>
          </form>
        </Card>
      </div>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        width={640}
        title="Edit Task Parameters"
        subtitle={`${task.code} • Update title, deadlines, assignees`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button loading={busy === 'edit'} onClick={handleSaveEdit}>
              Save Changes
            </Button>
          </>
        }
      >
        {edit && (
          <>
            <Input label="Task Title *" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
            <TextArea label="Task Description" rows={3} value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
            <span className="field-label">Priority</span>
            <PriorityPicker value={edit.priority} onChange={(priority) => setEdit({ ...edit, priority })} />
            <span className="field-label mt-8">Assign To Engineers ({edit.assignedToIds.length} selected)</span>
            <EngineerPicker engineers={assignable} selected={edit.assignedToIds} onChange={(assignedToIds) => setEdit({ ...edit, assignedToIds })} />
            <div className="grid-2 mt-8">
              <Input label="Internal Due" type="date" value={edit.internalDeadline} onChange={(e) => setEdit({ ...edit, internalDeadline: e.target.value })} />
              <Input label="Client Due" type="date" value={edit.clientDeadline} onChange={(e) => setEdit({ ...edit, clientDeadline: e.target.value })} />
            </div>
            <DeadlineCheck internalDeadline={edit.internalDeadline} clientDeadline={edit.clientDeadline} />
          </>
        )}
      </Modal>
    </Page>
  );
};

export default TaskDetailPage;
