// Shared constants used across every manager screen.

export const TASK_STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'TO_DO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'COMPLETED', label: 'Completed' },
];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

export const REQUIREMENT_LIFECYCLE_STATES = [
  'IN_PROGRESS',
  'AWAITING_CLIENT',
  'COMPLETED',
];

export const LEAVE_STATUS_TABS = [
  { id: 'PENDING', label: 'Pending Review' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
];

export const PRESENT_STATUSES = ['PRESENT', 'CORRECTED_PRESENT'];

export const ATTENDANCE_STATUS = {
  PRESENT: 'PRESENT',
  ON_LEAVE: 'ON_LEAVE',
  ABSENT: 'ABSENT',
};
