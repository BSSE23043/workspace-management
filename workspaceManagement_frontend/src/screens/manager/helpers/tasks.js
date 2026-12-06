export const filterTasksByStatus = (tasks, status) => {
  if (!Array.isArray(tasks)) return [];
  if (!status || status === 'ALL') return tasks;
  return tasks.filter((task) => task.status === status);
};

export const findTaskById = (tasks, taskId) =>
  (tasks || []).find((task) => task.id === taskId) || null;

export const getAssigneeLabel = (task) => {
  if (Array.isArray(task?.assignedToNames) && task.assignedToNames.length > 0) {
    return task.assignedToNames.join(', ');
  }
  return task?.assignedToName || 'Unassigned';
};

export const getTaskAssignees = (task) => {
  if (Array.isArray(task?.assignedToIds) && task.assignedToIds.length > 0) {
    return task.assignedToIds;
  }
  return task?.assignedToId ? [task.assignedToId] : [];
};

const resolveAssignees = (assignedToIds, engineers) => {
  const selected = (engineers || []).filter((engineer) =>
    (assignedToIds || []).includes(engineer.id)
  );
  return {
    ids: selected.map((engineer) => engineer.id),
    names: selected.map((engineer) => engineer.name),
  };
};

export const buildCreateTaskPayload = ({
  companyId,
  title,
  assignedToIds,
  engineers,
  createdByEmail,
  createdByName,
  priority,
  internalDeadline,
  clientDeadline,
}) => {
  const { ids, names } = resolveAssignees(assignedToIds, engineers);
  return {
    companyId,
    title: title.trim(),
    assignedToIds: ids,
    assignedToNames: names,
    assignedToId: ids[0],
    assignedToName: names.join(', '),
    createdByEmail,
    createdByName,
    priority,
    internalDeadline,
    clientDeadline,
  };
};

export const buildEditTaskPayload = ({
  taskId,
  title,
  description,
  priority,
  internalDeadline,
  clientDeadline,
  assignedToIds,
  engineers,
  author,
  authorEmail,
  companyId,
}) => {
  const { ids, names } = resolveAssignees(assignedToIds, engineers);
  return {
    taskId,
    title: title.trim(),
    description: description.trim(),
    priority,
    internalDeadline,
    clientDeadline,
    assignedToIds: ids,
    assignedToNames: names,
    author,
    authorEmail,
    companyId,
  };
};

export const getTaskProgressLabel = (task) =>
  `${String(task?.status || '').replace('_', ' ')} • ${task?.progressPercent ?? 0}%`;
