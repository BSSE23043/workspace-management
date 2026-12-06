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

const pad2 = (value) => String(value).padStart(2, '0');

export const todayStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
};

const parseUtcDateOnly = (dateStr) => {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return Date.UTC(year, month - 1, day);
};

export const addDays = (dateStr, days) => {
  const date = new Date(parseUtcDateOnly(dateStr));
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
};

// Alias with a name that reads better in the attendance day-stepper.
export const shiftDate = (dateStr, delta) => addDays(dateStr, delta);

export const diffInDays = (fromDate, toDate) => {
  if (!fromDate || !toDate) return 0;
  const diff = parseUtcDateOnly(toDate) - parseUtcDateOnly(fromDate);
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
