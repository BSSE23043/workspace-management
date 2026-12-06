// Team scoping helpers. A manager's team is every user whose reporting line
// (managerId) points at that manager. Because the backend uses email as the
// user primary key, ids and emails are interchangeable.

export const getDirectReports = (users, managerId) => {
  if (!Array.isArray(users) || !managerId) return [];
  return users.filter((user) => user?.managerId === managerId);
};

export const getTeamIds = (team) =>
  (Array.isArray(team) ? team : []).map((member) => member.id);

export const getCompanyClients = (users, companyId) => {
  if (!Array.isArray(users)) return [];
  return users.filter(
    (user) =>
      user?.role === 'CLIENT' &&
      (!companyId || !user.companyId || user.companyId === companyId)
  );
};

export const filterTasksForTeam = (tasks, teamIds) => {
  const ids = new Set(teamIds || []);
  if (ids.size === 0) return [];
  return (tasks || []).filter(
    (task) =>
      ids.has(task.assignedToId) ||
      (Array.isArray(task.assignedToIds) &&
        task.assignedToIds.some((id) => ids.has(id)))
  );
};

export const countByStatus = (items, status) =>
  (items || []).filter((item) => item.status === status).length;
