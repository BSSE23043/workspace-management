// Daily attendance queries for a manager's direct reports.

const { pool } = require('../config/db');
const { mapAttendanceLog } = require('../utils/managerHelpers');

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

  return rows.map(mapAttendanceLog);
}

async function listTeamAttendanceReport(managerEmail, date) {
  const [rows] = await pool.execute(
    `SELECT u.email,
            u.name,
            ? AS log_date,
            DATE_FORMAT(
              MIN(CASE WHEN al.is_checkin = 1 THEN al.attendance_date END),
              '%H:%i'
            ) AS check_in_time,
            DATE_FORMAT(
              MAX(CASE WHEN al.is_checkin = 0 THEN al.attendance_date END),
              '%H:%i'
            ) AS check_out_time,
            MAX(al.distance_meters) AS distance_meters,
            CASE WHEN COUNT(al.id) > 0 THEN 'PRESENT' ELSE 'ABSENT' END AS status
       FROM users u
       LEFT JOIN attendance_logs al
         ON al.user_email = u.email
        AND DATE(al.attendance_date) = ?
      WHERE u.manager_email = ?
      GROUP BY u.email, u.name
      ORDER BY u.name ASC`,
    [date, date, managerEmail]
  );

  return rows.map((row) => ({
    name: row.name || '',
    email: row.email,
    date: row.log_date,
    status: row.status,
    checkInTime: row.check_in_time || '',
    checkOutTime: row.check_out_time || '',
    distanceMeters:
      row.distance_meters != null ? Number(row.distance_meters) : '',
  }));
}

async function getToday() {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today`
  );
  return rows[0].today;
}

module.exports = {
  listTeamAttendance,
  listTeamAttendanceReport,
  getToday,
};
