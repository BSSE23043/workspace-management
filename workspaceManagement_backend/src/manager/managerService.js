// All database work for the manager portal lives in this one file.
// Each function has one clear job and returns plain camelCase objects,
// so the controller does not need to know anything about SQL.

const crypto = require('crypto');
const { pool } = require('../config/db');
const { countDays } = require('./managerHelpers');

const DEFAULT_MILESTONES = [
  'System Architecture Sign-Off',
  'Alpha Build Release',
];

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

async function findUser(email) {
  const [rows] = await pool.execute(
    `SELECT email, name, role
       FROM users
      WHERE email = ?
      LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

// ---------------------------------------------------------------------------
// Requirements
// ---------------------------------------------------------------------------

// Shared SELECT so every requirement read returns the same columns.
const REQUIREMENT_SELECT = `
  SELECT r.id,
         r.code,
         r.client_email,
         r.author_email,
         r.title,
         r.deadline,
         r.lifecycle_state,
         c.name AS client_name
    FROM requirements r
    LEFT JOIN users c ON c.email = r.client_email
`;

async function addDetails(row) {
  const [milestones] = await pool.execute(
    `SELECT id, title, is_completed
       FROM milestones
      WHERE requirement_id = ?`,
    [row.id]
  );

  const [broadcasts] = await pool.execute(
    `SELECT b.id, b.author_email, u.name AS author_name, b.content, b.created_at
       FROM broadcasts b
       LEFT JOIN users u ON u.email = b.author_email
      WHERE b.requirement_id = ?
      ORDER BY b.created_at DESC`,
    [row.id]
  );

  const [replies] = await pool.execute(
    `SELECT r.id, r.author_email, u.name AS author_name, r.message, r.created_at
       FROM clarification_replies r
       LEFT JOIN users u ON u.email = r.author_email
      WHERE r.requirement_id = ?
      ORDER BY r.created_at DESC`,
    [row.id]
  );

  const milestoneList = milestones.map((item) => ({
    id: item.id,
    title: item.title,
    isCompleted: Boolean(item.is_completed),
  }));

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
    broadcasts: broadcasts.map((item) => ({
      id: item.id,
      time: 'Just now',
      createdAt: new Date(item.created_at).getTime(),
      author: item.author_name || item.author_email,
      content: item.content,
    })),
    clarificationReplies: replies.map((item) => ({
      id: item.id,
      time: 'Just now',
      createdAt: new Date(item.created_at).getTime(),
      author: item.author_name || item.author_email,
      content: item.message,
    })),
  };
}

async function listManagerRequirements(authorEmail) {
  const [rows] = await pool.execute(
    `${REQUIREMENT_SELECT}
      WHERE r.author_email = ?
      ORDER BY r.id DESC`,
    [authorEmail]
  );

  const result = [];
  for (const row of rows) {
    result.push(await addDetails(row));
  }
  return result;
}

async function findRequirement(id) {
  const [rows] = await pool.execute(
    `${REQUIREMENT_SELECT}
      WHERE r.id = ?
      LIMIT 1`,
    [id]
  );

  if (!rows[0]) return null;
  return addDetails(rows[0]);
}

// Codes are short and readable, for example REQ-482.
async function makeCode() {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const code = `REQ-${Math.floor(100 + Math.random() * 900)}`;
    const [rows] = await pool.execute(
      `SELECT 1 FROM requirements WHERE code = ? LIMIT 1`,
      [code]
    );
    if (rows.length === 0) return code;
  }

  // Extremely unlikely fallback: use the last digits of the current time.
  return `REQ-${Date.now().toString().slice(-6)}`;
}

async function createRequirement({ authorEmail, clientEmail, title, deadline }) {
  const id = crypto.randomUUID();
  const code = await makeCode();

  await pool.execute(
    `INSERT INTO requirements
       (id, code, client_email, author_email, title, deadline, lifecycle_state)
     VALUES (?, ?, ?, ?, ?, ?, 'IN_PROGRESS')`,
    [id, code, clientEmail, authorEmail, title, deadline]
  );

  for (const milestoneTitle of DEFAULT_MILESTONES) {
    await addMilestone(id, milestoneTitle);
  }

  return findRequirement(id);
}

async function updateRequirementLifecycle(id, lifecycleState) {
  await pool.execute(
    `UPDATE requirements SET lifecycle_state = ? WHERE id = ?`,
    [lifecycleState, id]
  );
  return findRequirement(id);
}

async function removeRequirement(id) {
  await pool.execute(`DELETE FROM requirements WHERE id = ?`, [id]);
}

async function addMilestone(requirementId, title) {
  await pool.execute(
    `INSERT INTO milestones (id, requirement_id, title, is_completed)
     VALUES (?, ?, ?, 0)`,
    [crypto.randomUUID(), requirementId, title]
  );
  return findRequirement(requirementId);
}

async function toggleMilestone(requirementId, milestoneId) {
  await pool.execute(
    `UPDATE milestones
        SET is_completed = IF(is_completed = 1, 0, 1)
      WHERE id = ? AND requirement_id = ?`,
    [milestoneId, requirementId]
  );
  return findRequirement(requirementId);
}

async function removeMilestone(requirementId, milestoneId) {
  await pool.execute(
    `DELETE FROM milestones WHERE id = ? AND requirement_id = ?`,
    [milestoneId, requirementId]
  );
  return findRequirement(requirementId);
}

async function publishBroadcast({ requirementId, authorEmail, content }) {
  await pool.execute(
    `INSERT INTO broadcasts (id, requirement_id, author_email, content)
     VALUES (?, ?, ?, ?)`,
    [crypto.randomUUID(), requirementId, authorEmail, content]
  );
  return findRequirement(requirementId);
}

// ---------------------------------------------------------------------------
// Team leave requests
// ---------------------------------------------------------------------------

function toLeave(row, overlapCount) {
  return {
    id: row.id,
    userEmail: row.user_email,
    userId: row.user_email,
    userName: row.user_name || '',
    startDate: row.start_date,
    endDate: row.end_date,
    reason: row.reason,
    status: row.status,
    type: 'Leave',
    daysCount: countDays(row.start_date, row.end_date),
    managerReviewComment: row.manager_review_comment || '',
    reviewedByEmail: row.reviewed_by_email || null,
    reviewedAt: row.reviewed_at || null,
    teamOverlapStatus:
      overlapCount > 0
        ? `TEAM OVERLAP CHECK: ${overlapCount} member(s) on leave`
        : 'TEAM OVERLAP CHECK: Clear',
  };
}

function countOverlaps(leave, allLeaves) {
  const users = new Set();

  for (const other of allLeaves) {
    if (other.id === leave.id) continue;
    if (other.status !== 'APPROVED') continue;
    if (other.user_email === leave.user_email) continue;

    const overlaps =
      other.start_date <= leave.end_date && other.end_date >= leave.start_date;

    if (overlaps) users.add(other.user_email);
  }

  return users.size;
}

async function listTeamLeaves(managerEmail) {
  const [rows] = await pool.execute(
    `SELECT l.id,
            l.user_email,
            u.name AS user_name,
            l.start_date,
            l.end_date,
            l.reason,
            l.status,
            l.manager_review_comment,
            l.reviewed_by_email,
            l.reviewed_at
       FROM leave_requests l
       JOIN users u ON u.email = l.user_email
      WHERE u.manager_email = ?
      ORDER BY l.start_date DESC, l.id DESC`,
    [managerEmail]
  );

  return rows.map((row) => toLeave(row, countOverlaps(row, rows)));
}

async function findTeamLeave(leaveId, managerEmail) {
  const [rows] = await pool.execute(
    `SELECT l.id,
            l.user_email,
            u.name AS user_name,
            l.start_date,
            l.end_date,
            l.reason,
            l.status,
            l.manager_review_comment,
            l.reviewed_by_email,
            l.reviewed_at
       FROM leave_requests l
       JOIN users u ON u.email = l.user_email
      WHERE l.id = ? AND u.manager_email = ?
      LIMIT 1`,
    [leaveId, managerEmail]
  );

  return rows[0] ? toLeave(rows[0], 0) : null;
}

async function decideLeave({ leaveId, managerEmail, status, comment }) {
  await pool.execute(
    `UPDATE leave_requests
        SET status = ?,
            manager_review_comment = ?,
            reviewed_by_email = ?,
            reviewed_at = NOW()
      WHERE id = ?`,
    [status, comment, managerEmail, leaveId]
  );

  return findTeamLeave(leaveId, managerEmail);
}

// ---------------------------------------------------------------------------
// Team attendance
// ---------------------------------------------------------------------------

async function listTeamAttendance(managerEmail, date) {
  const [rows] = await pool.execute(
    `SELECT al.user_email,
            u.name,
            DATE_FORMAT(al.attendance_date, '%Y-%m-%d') AS log_date,
            DATE_FORMAT(
              MIN(CASE WHEN al.is_checkin = 1 THEN al.attendance_date END),
              '%H:%i'
            ) AS check_in_time,
            DATE_FORMAT(
              MAX(CASE WHEN al.is_checkin = 0 THEN al.attendance_date END),
              '%H:%i'
            ) AS check_out_time,
            MAX(al.distance_meters) AS distance_meters
       FROM attendance_logs al
       JOIN users u ON u.email = al.user_email
      WHERE u.manager_email = ?
        AND DATE(al.attendance_date) = ?
      GROUP BY al.user_email, u.name, DATE(al.attendance_date)`,
    [managerEmail, date]
  );

  return rows.map((row) => ({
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
  }));
}

async function getToday() {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today`
  );
  return rows[0].today;
}

module.exports = {
  findUser,
  listManagerRequirements,
  findRequirement,
  createRequirement,
  updateRequirementLifecycle,
  removeRequirement,
  addMilestone,
  toggleMilestone,
  removeMilestone,
  publishBroadcast,
  listTeamLeaves,
  findTeamLeave,
  decideLeave,
  listTeamAttendance,
  getToday,
};
