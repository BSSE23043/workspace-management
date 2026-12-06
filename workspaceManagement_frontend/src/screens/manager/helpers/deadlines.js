import { diffInDays } from './dates';

// The dual-deadline engine: internal engineering due date vs external client
// contractual due date. A negative buffer means the task finishes late.
export const getDeadlineRisk = (internalDeadline, clientDeadline) => {
  const diffDays = diffInDays(internalDeadline, clientDeadline);
  const hasConflict = diffDays < 0;
  const absDays = Math.abs(diffDays);

  return {
    diffDays,
    bufferDays: diffDays,
    hasConflict,
    conflictText: hasConflict
      ? `⚠️ DEADLINE CONFLICT: Internal date exceeds Client deadline by ${absDays} days!`
      : '',
    safeText: hasConflict
      ? ''
      : `✓ Schedule Safe: ${diffDays} days buffer before client delivery.`,
    conflictSentence: `Task will finish ${absDays} days AFTER client contractual deadline!`,
    safeSentence: `Engineering delivery has a ${diffDays}-day safety margin before external client delivery.`,
  };
};

// Tasks already carry hasConflict/bufferDays from MySQL. Prefer those values
// and fall back to computing them from the two dates.
export const getTaskDeadlineRisk = (task) => {
  const risk = getDeadlineRisk(task?.internalDeadline, task?.clientDeadline);
  const bufferDays =
    task?.bufferDays !== undefined && task?.bufferDays !== null
      ? Number(task.bufferDays)
      : risk.bufferDays;

  return {
    ...risk,
    bufferDays,
    hasConflict: Boolean(task?.hasConflict) || bufferDays < 0,
  };
};

export const taskHasConflict = (task) => getTaskDeadlineRisk(task).hasConflict;
