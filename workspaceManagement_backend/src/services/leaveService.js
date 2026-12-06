const crypto = require('crypto');
const { pool } = require('../config/db');

const DAY_MS = 1000 * 60 * 60 * 24;

const countDays = (startDate, endDate) => {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  return Math.max(1, Math.round((end - start) / DAY_MS) + 1);
};

const toApi = (row) => ({
  id: row.id,
  userId: row.user_email,
  userEmail: row.user_email,
  userName: row.user_name || '',
  startDate: row.start_date,
  endDate: row.end_date,
  reason: row.reason,
  type: 'Leave',
  managerReviewComment: row.manager_review_comment || '',
  status: row.status,
  daysCount: countDays(row.start_date, row.end_date),
});

const findUserByEmail = async (email) => {
  const [rows] = await pool.execute(
    `SELECT email, name, role, company_id, is_active
       FROM users
      WHERE email = ?
      LIMIT 1`,
    [email]
  );
  return rows[0] || null;
};

const listLeavesByUser = async (userEmail) => {
  const [rows] = await pool.execute(
    `SELECT id, user_email, start_date, end_date, reason, status, manager_review_comment
       FROM leave_requests
      WHERE user_email = ?
      ORDER BY start_date DESC, id DESC`,
    [userEmail]
  );
  return rows.map(toApi);
};

const listLeavesByCompany = async (companyId) => {
  const [rows] = await pool.execute(
    `SELECT l.id, l.user_email, u.name AS user_name,
            l.start_date, l.end_date, l.reason, l.status, l.manager_review_comment
       FROM leave_requests l
       JOIN users u ON u.email = l.user_email
      WHERE u.company_id = ?
      ORDER BY (l.status = 'PENDING') DESC, l.start_date DESC, l.id DESC`,
    [companyId]
  );
  return rows.map(toApi);
};

const reviewLeave = async ({
  leaveId,
  companyId,
  status,
  comment,
  reviewedByEmail,
}) => {
  const [result] = await pool.execute(
    `UPDATE leave_requests l
       JOIN users u ON u.email = l.user_email
        SET l.status = ?,
            l.manager_review_comment = ?,
            l.reviewed_by_email = ?,
            l.reviewed_at = NOW()
      WHERE l.id = ? AND u.company_id = ? AND l.status = 'PENDING'`,
    [status, comment || null, reviewedByEmail, leaveId, companyId]
  );
  if (result.affectedRows === 0) return null;

  const [rows] = await pool.execute(
    `SELECT l.id, l.user_email, u.name AS user_name,
            l.start_date, l.end_date, l.reason, l.status, l.manager_review_comment
       FROM leave_requests l
       JOIN users u ON u.email = l.user_email
      WHERE l.id = ? AND u.company_id = ?
      LIMIT 1`,
    [leaveId, companyId]
  );
  return rows[0] ? toApi(rows[0]) : null;
};

const findOverlappingLeave = async (userEmail, startDate, endDate) => {
  const [rows] = await pool.execute(
    `SELECT id, start_date, end_date
       FROM leave_requests
      WHERE user_email = ?
        AND status <> 'REJECTED'
        AND start_date <= ?
        AND end_date >= ?
      LIMIT 1`,
    [userEmail, endDate, startDate]
  );
  return rows[0] || null;
};

const createLeave = async ({ userEmail, startDate, endDate, reason }) => {
  const id = crypto.randomUUID();
  await pool.execute(
    `INSERT INTO leave_requests (id, user_email, start_date, end_date, reason, status)
     VALUES (?, ?, ?, ?, ?, 'PENDING')`,
    [id, userEmail, startDate, endDate, reason]
  );

  const [rows] = await pool.execute(
    `SELECT id, user_email, start_date, end_date, reason, status, manager_review_comment
       FROM leave_requests
      WHERE id = ?`,
    [id]
  );
  return toApi(rows[0]);
};

module.exports = {
  countDays,
  findUserByEmail,
  listLeavesByUser,
  listLeavesByCompany,
  reviewLeave,
  findOverlappingLeave,
  createLeave,
};
