// Pure functions that convert MySQL rows into the camelCase JSON objects
// expected by the React Native manager screens.

function toTimestamp(value) {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function mapMilestone(row) {
  return {
    id: row.id,
    title: row.title,
    isCompleted: Boolean(row.is_completed),
  };
}

function mapTimelineEntry(row, textField = 'content') {
  return {
    id: row.id,
    time: 'Just now',
    createdAt: toTimestamp(row.created_at),
    author: row.author_name || row.author_email,
    content: row[textField],
  };
}

function mapRequirement(row, milestones, broadcasts, replies) {
  const milestoneList = milestones.map(mapMilestone);
  const completed = milestoneList.filter((item) => item.isCompleted).length;
  const total = milestoneList.length;

  return {
    id: row.id,
    code: row.code,
    title: row.title,
    organization: row.client_name || row.client_email,
    clientRepresentative: row.client_email,
    clientId: row.client_email,
    clientEmail: row.client_email,
    clientName: row.client_name || '',
    authorEmail: row.author_email,
    contractDeadline: row.deadline,
    lifecycleState: row.lifecycle_state,
    completedMilestones: completed,
    totalMilestones: total,
    progressPercent: total === 0 ? 0 : Math.round((completed / total) * 100),
    milestones: milestoneList,
    broadcasts: broadcasts.map((item) => mapTimelineEntry(item, 'content')),
    clarificationReplies: replies.map((item) =>
      mapTimelineEntry(item, 'message')
    ),
  };
}

function mapLeave(row) {
  return {
    id: row.id,
    userEmail: row.user_email,
    userId: row.user_email,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
  };
}

function mapAttendanceLog(row) {
  return {
    id: row.user_email,
    userId: row.user_email,
    userName: row.name || '',
    date: row.log_date,
    checkInTime: row.check_in_time || null,
    checkOutTime: row.check_out_time || null,
    distanceMeters:
      row.distance_meters != null ? Number(row.distance_meters) : null,
    status: 'PRESENT',
    statusCategory: 'PRESENT & VERIFIED',
    terminal: 'Terminal 04-A',
    bssid: 'AcmeCorp-Internal',
    isGeofenceVerified: true,
  };
}

module.exports = {
  mapRequirement,
  mapLeave,
  mapAttendanceLog,
};
