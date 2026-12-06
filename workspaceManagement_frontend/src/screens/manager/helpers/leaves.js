import { LEAVE_STATUS_TABS } from './constants';
import { countByStatus } from './team';

export const filterLeavesByStatus = (leaves, status) =>
  (leaves || []).filter((leave) => leave.status === status);

export const buildLeaveStatusTabs = (leaves) =>
  LEAVE_STATUS_TABS.map((tab) => ({
    ...tab,
    count: countByStatus(leaves, tab.id),
  }));

export const getLeaveComment = (comments, leaveId) =>
  (comments && comments[leaveId]) || '';
