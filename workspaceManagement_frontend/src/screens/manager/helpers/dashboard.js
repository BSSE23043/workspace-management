import { taskHasConflict } from './deadlines';
import { countTeamPresent } from './attendance';
import { filterTasksForTeam, getDirectReports, getTeamIds } from './team';

// Single source for every KPI on the manager dashboard.
export const buildDashboardMetrics = ({
  users,
  managerId,
  tasks,
  logs,
  requirements,
  date,
}) => {
  const myTeam = getDirectReports(users, managerId);
  const teamIds = getTeamIds(myTeam);
  const teamTasks = filterTasksForTeam(tasks, teamIds);

  return {
    myTeam,
    teamIds,
    teamTasks,
    conflictingTasks: teamTasks.filter(taskHasConflict),
    presentCount: countTeamPresent(logs, teamIds, date),
    requirementsCount: (requirements || []).length,
  };
};
