import { STORAGE_KEYS, getItem, setItem } from '../storage';

// Port of the mobile leaveService (@wms_leaves): the list HR and managers
// approve / reject from. Mutations return the updated list.
export const loadLeaves = () => {
  const stored = getItem(STORAGE_KEYS.LEAVES, []);
  return Array.isArray(stored) ? stored : [];
};

export const saveLeaves = (leaves) => setItem(STORAGE_KEYS.LEAVES, leaves);

export const applyLeave = (payload) => {
  const leaves = loadLeaves();
  leaves.unshift({
    id: `LV-${Date.now()}`,
    ...payload,
    status: 'PENDING',
    managerReviewComment: '',
    teamOverlapStatus: 'Clear • Verified by System',
  });
  return saveLeaves(leaves);
};

const decide = (leaveId, status, comment) => {
  const leaves = loadLeaves();
  const leave = leaves.find((l) => l.id === leaveId);
  if (leave) {
    leave.status = status;
    leave.managerReviewComment = comment;
  }
  return saveLeaves(leaves);
};

export const approveLeave = ({ leaveId, comment }) => decide(leaveId, 'APPROVED', comment || 'Approved by Manager');
export const rejectLeave = ({ leaveId, comment }) => decide(leaveId, 'REJECTED', comment || 'Rejected by Manager');
