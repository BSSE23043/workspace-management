// Read-only leave queries for a manager's direct reports (used to mark
// employees as ON_LEAVE in the daily team attendance view).

const { pool } = require('../../config/db');
const { countLeaveOverlaps, mapLeave } = require('../helpers');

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

  return rows.map((row) => mapLeave(row, countLeaveOverlaps(row, rows)));
}

module.exports = { listTeamLeaves };
