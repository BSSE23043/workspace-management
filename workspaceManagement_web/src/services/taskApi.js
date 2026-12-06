// TASK API — tasks live in MySQL (`tasks`, `task_assignments`, `task_logs`).
// Ported from the mobile app's services/taskApi.js. Every write returns the
// fresh task list, so screens only do `setTasks(await createTask({...}))`.
import request, { enc } from './http';
import { fetchCompanyUsers } from './adminApi';
import { timeAgo } from '../utils/timeAgo';

const requireCompany = (companyId) => {
  if (!companyId) throw new Error('A companyId is required to load tasks.');
  return companyId;
};

const buildUserMaps = (users) => {
  const byEmail = new Map();
  const byId = new Map();
  users.forEach((u) => {
    if (u.email) byEmail.set(u.email.toLowerCase(), u);
    if (u.id) byId.set(String(u.id), u);
  });
  return { users, byEmail, byId };
};

const resolveAssigneeEmails = (maps, payload) => {
  const fromIds = (payload.assignedToIds || [])
    .map((id) => maps.byId.get(String(id))?.email || (String(id).includes('@') ? id : null))
    .filter(Boolean);
  if (fromIds.length) return [...new Set(fromIds)];
  return [...new Set((payload.assignedToEmails || []).filter(Boolean))];
};

const mapTask = (apiTask, maps) => {
  const assignedToEmails = apiTask.assignedToEmails || [];
  const assignedToIds = assignedToEmails.map(
    (email) => maps.byEmail.get(String(email).toLowerCase())?.id || email
  );
  const assignedToNames = (apiTask.assignedToNames || []).length
    ? apiTask.assignedToNames
    : assignedToEmails;
  return {
    ...apiTask,
    code: apiTask.code || `#${apiTask.id}`,
    assignedToEmails,
    assignedToIds,
    assignedToNames,
    assignedToName: assignedToNames.join(', ') || 'Unassigned',
    logs: (apiTask.logs || []).map((log) => {
      const ts = log.createdAt ? new Date(log.createdAt).getTime() : null;
      return { ...log, createdAt: ts, time: ts ? timeAgo(ts) : '' };
    }),
  };
};

// ------------------------------- READ --------------------------------------
export const loadTasks = async ({ companyId } = {}) => {
  requireCompany(companyId);
  const [users, data] = await Promise.all([
    fetchCompanyUsers(companyId),
    request(`/tasks?companyId=${enc(companyId)}`),
  ]);
  const maps = buildUserMaps(users);
  return (data?.tasks || []).map((t) => mapTask(t, maps));
};

export const loadMyTasks = async ({ userEmail, companyId } = {}) => {
  const email = String(userEmail || '').toLowerCase();
  if (!email) return [];
  const tasks = await loadTasks({ companyId });
  return tasks.filter((t) =>
    (t.assignedToEmails || []).some((e) => String(e).toLowerCase() === email)
  );
};

// ------------------------------- WRITE -------------------------------------
export const createTask = async (payload) => {
  const companyId = requireCompany(payload.companyId);
  const maps = buildUserMaps(await fetchCompanyUsers(companyId));
  const assignedToEmails = resolveAssigneeEmails(maps, payload);
  if (!assignedToEmails.length) {
    throw new Error('Select at least one engineer to assign this task to.');
  }
  await request('/tasks', {
    method: 'POST',
    body: {
      createdByEmail: payload.createdByEmail,
      title: payload.title,
      description: payload.description,
      priority: payload.priority,
      internalDeadline: payload.internalDeadline,
      clientDeadline: payload.clientDeadline,
      assignedToEmails,
    },
  });
  return loadTasks({ companyId });
};

export const editTask = async (payload) => {
  const companyId = requireCompany(payload.companyId);
  const body = {
    title: payload.title,
    description: payload.description,
    priority: payload.priority,
    internalDeadline: payload.internalDeadline,
    clientDeadline: payload.clientDeadline,
    authorEmail: payload.authorEmail,
    authorName: payload.author || null,
  };
  if (payload.assignedToIds?.length) {
    const maps = buildUserMaps(await fetchCompanyUsers(companyId));
    body.assignedToEmails = resolveAssigneeEmails(maps, payload);
  }
  await request(`/tasks/${enc(payload.taskId)}`, { method: 'PATCH', body });
  return loadTasks({ companyId });
};

export const updateTaskStatus = async (payload) => {
  const companyId = requireCompany(payload.companyId);
  await request(`/tasks/${enc(payload.taskId)}/status`, {
    method: 'PATCH',
    body: {
      status: payload.status,
      progressPercent: payload.progressPercent,
      note: payload.note,
      authorEmail: payload.authorEmail,
      authorName: payload.author || null,
    },
  });
  return loadTasks({ companyId });
};

export const toggleMilestoneSync = async (payload) => {
  const companyId = requireCompany(payload.companyId);
  await request(`/tasks/${enc(payload.taskId)}/milestone-sync`, {
    method: 'PATCH',
    body: {
      isSynced: payload.isSynced,
      authorEmail: payload.authorEmail,
      authorName: payload.author || null,
    },
  });
  return loadTasks({ companyId });
};

export const addTaskLog = async (payload) => {
  const companyId = requireCompany(payload.companyId);
  await request(`/tasks/${enc(payload.taskId)}/logs`, {
    method: 'POST',
    body: {
      note: payload.note,
      authorEmail: payload.authorEmail,
      authorName: payload.author || null,
    },
  });
  return loadTasks({ companyId });
};
