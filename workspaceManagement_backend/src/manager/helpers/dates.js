// Date and timestamp helpers used by manager services.

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function countDays(startDate, endDate) {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  return Math.max(1, Math.round((end - start) / MS_PER_DAY) + 1);
}

function toTimestamp(value) {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

module.exports = {
  countDays,
  toTimestamp,
};
