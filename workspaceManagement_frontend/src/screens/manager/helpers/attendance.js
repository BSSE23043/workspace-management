const PRESENT_STATUSES = ['PRESENT', 'CORRECTED_PRESENT'];
const ATTENDANCE_STATUS = {
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
};

const getDayLogs = (logs, date) =>
  (logs || []).filter((log) => log.date === date);

const isPresentInDayLogs = (dayLogs, userId) =>
  dayLogs.some(
    (log) =>
      log.userId === userId && PRESENT_STATUSES.includes(log.status)
  );

const presentRow = (member, log) => ({
  id: member.id,
  name: member.name,
  title: member.title,
  checkIn: log?.checkInTime || 'Checked In',
  status: ATTENDANCE_STATUS.PRESENT,
  distance: log?.distanceMeters != null ? `${log.distanceMeters}m` : '—',
});

const absentRow = (member) => ({
  id: member.id,
  name: member.name,
  title: member.title,
  checkIn: 'No Punch Recorded',
  status: ATTENDANCE_STATUS.ABSENT,
  distance: '—',
});

// Split the manager's team into recorded and missing attendance buckets.
export const buildTeamAttendanceGroups = ({ team, logs, date }) => {
  const groups = { present: [], absent: [] };
  const dayLogs = getDayLogs(logs, date);

  (team || []).forEach((member) => {
    const log = dayLogs.find((entry) => entry.userId === member.id);

    if (isPresentInDayLogs(dayLogs, member.id)) {
      groups.present.push(presentRow(member, log));
    } else {
      groups.absent.push(absentRow(member));
    }
  });

  return groups;
};

export const buildAttendanceFilters = (groups, teamCount) => [
  { id: 'ALL', label: 'All', count: teamCount },
  { id: 'PRESENT', label: 'Present', count: groups.present.length },
  { id: 'ABSENT', label: 'Absent', count: groups.absent.length },
];

export const buildAttendanceSections = ({ groups, activeFilter }) => {
  const sections = [];

  if (
    (activeFilter === 'ALL' || activeFilter === 'PRESENT') &&
    groups.present.length > 0
  ) {
    sections.push({
      title: `CHECKED-IN & ACTIVE (${groups.present.length})`,
      data: groups.present,
      accent: '#16A34A',
    });
  }

  if (
    (activeFilter === 'ALL' || activeFilter === 'ABSENT') &&
    groups.absent.length > 0
  ) {
    sections.push({
      title: `NO ATTENDANCE RECORD (${groups.absent.length})`,
      data: groups.absent,
      accent: '#DC2626',
    });
  }

  return sections;
};

// Dashboard KPI: how many direct reports have a PRESENT punch on `date`.
export const countTeamPresent = (logs, teamIds, date) => {
  const ids = new Set(teamIds || []);
  if (ids.size === 0) return 0;
  return getDayLogs(logs, date).filter(
    (log) => ids.has(log.userId) && PRESENT_STATUSES.includes(log.status)
  ).length;
};
