// Date helpers for the manager screens. Every date is a plain YYYY-MM-DD
// string because that is what MySQL DATE columns and the API return.

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const todayStr = () => new Date().toISOString().slice(0, 10);

const parseDateOnly = (dateStr) => new Date(`${dateStr}T00:00:00`);

export const addDays = (dateStr, days) => {
  const date = parseDateOnly(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

// Alias with a name that reads better in the attendance day-stepper.
export const shiftDate = (dateStr, delta) => addDays(dateStr, delta);

export const diffInDays = (fromDate, toDate) => {
  if (!fromDate || !toDate) return 0;
  const diff = parseDateOnly(toDate).getTime() - parseDateOnly(fromDate).getTime();
  if (Number.isNaN(diff)) return 0;
  return Math.round(diff / MS_PER_DAY);
};

export const formatDisplayDate = (dateStr, referenceToday = todayStr()) => {
  if (!dateStr) return '';
  if (dateStr === referenceToday) return 'Today';

  const [year, month, day] = dateStr.split('-');
  if (!year || !month || !day) return dateStr;

  return `${MONTHS[Number(month) - 1] || month} ${Number(day)}, ${year}`;
};

export const isWithinRange = (dateStr, startDate, endDate) =>
  Boolean(dateStr && startDate && endDate) &&
  dateStr >= startDate &&
  dateStr <= endDate;
