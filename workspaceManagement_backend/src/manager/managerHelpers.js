// Small helpers shared by the manager controller and service.
// Keeping them here makes the rest of the code easier to read.

const LIFECYCLE_STATES = ['IN_PROGRESS', 'AWAITING_CLIENT', 'COMPLETED'];

function cleanEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function countDays(startDate, endDate) {
  const day = 1000 * 60 * 60 * 24;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  return Math.max(1, Math.round((end - start) / day) + 1);
}

module.exports = {
  LIFECYCLE_STATES,
  cleanEmail,
  cleanText,
  isValidDate,
  countDays,
};
