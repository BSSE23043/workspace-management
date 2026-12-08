const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { pool } = require('../config/db');
const HttpError = require('../utils/httpError');

const EARTH_RADIUS_METERS = 6371000;
const MAX_ATTENDANCE_PHOTO_BYTES = 5 * 1024 * 1024;
const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
const ATTENDANCE_PHOTO_DIR = path.join(BACKEND_ROOT, 'uploads', 'attendance');
const ATTENDANCE_SELFIE_DIR = path.join(BACKEND_ROOT, 'uploads', 'selfies');

const saveAttendancePhoto = async (photoBase64) => {
  if (typeof photoBase64 !== 'string' || !photoBase64) {
    throw new HttpError(400, 'A check-in photo is required');
  }

  const base64 = photoBase64.replace(/^data:image\/(?:jpeg|png);base64,/i, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw new HttpError(400, 'The check-in photo is not valid base64 image data');
  }

  const image = Buffer.from(base64, 'base64');
  if (image.length === 0 || image.length > MAX_ATTENDANCE_PHOTO_BYTES) {
    throw new HttpError(400, 'The check-in photo must be smaller than 5 MB');
  }

  let extension;
  if (image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) {
    extension = '.jpg';
  } else if (
    image.length >= 8 &&
    image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    extension = '.png';
  } else {
    throw new HttpError(400, 'The check-in photo must be a JPEG or PNG image');
  }

  await fs.mkdir(ATTENDANCE_PHOTO_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}${extension}`;
  const filePath = path.join(ATTENDANCE_PHOTO_DIR, filename);
  await fs.writeFile(filePath, image, { flag: 'wx' });
  return { filename, filePath, contentType: extension === '.png' ? 'image/png' : 'image/jpeg' };
};

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const toRadians = (value) => (Number(value) * Math.PI) / 180;
  const deltaLat = toRadians(Number(lat2) - Number(lat1));
  const deltaLon = toRadians(Number(lon2) - Number(lon1));
  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(deltaLon / 2) *
      Math.sin(deltaLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c * 10) / 10;
};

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

const getCompanySchedule = async (companyId) => {
  const [rows] = await pool.execute(
    `SELECT c.company_id, c.name, c.timezone, c.geofence_lat, c.geofence_lng,
            c.geofence_radius_m,
            TIME_FORMAT(s.starting_time, '%H:%i') AS start_time,
            TIME_FORMAT(s.ending_time, '%H:%i') AS end_time,
            TIME_FORMAT(s.checkin_window_start, '%H:%i') AS checkin_window_start,
            TIME_FORMAT(s.checkin_window_end, '%H:%i') AS checkin_window_end,
            TIME_FORMAT(s.checkout_window_start, '%H:%i') AS checkout_window_start,
            TIME_FORMAT(s.checkout_window_end, '%H:%i') AS checkout_window_end
       FROM companies c
       LEFT JOIN schedule s ON s.company_id = c.company_id
      WHERE c.company_id = ?
      LIMIT 1`,
    [companyId]
  );
  return rows[0] || null;
};

const getDbNow = async () => {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today,
            TIME_FORMAT(NOW(), '%H:%i') AS nowTime`
  );
  return rows[0];
};

const getPunchesForDate = async (userEmail, date) => {
  const [rows] = await pool.execute(
    `SELECT is_checkin
       FROM attendance_logs
      WHERE user_email = ? AND DATE(attendance_date) = ?
      ORDER BY attendance_date ASC`,
    [userEmail, date]
  );
  return rows;
};

const markAttendanceAsNonAttendance = async ({
  companyId,
  userEmail,
  date,
}) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT al.id
         FROM attendance_logs al
         JOIN users u ON u.email = al.user_email
        WHERE u.company_id = ?
          AND al.user_email = ?
          AND DATE(al.attendance_date) = ?
        FOR UPDATE`,
      [companyId, userEmail, date]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return false;
    }

    const ids = rows.map((row) => row.id);
    const placeholders = ids.map(() => '?').join(', ');
    const [result] = await connection.execute(
      `DELETE FROM attendance_logs WHERE id IN (${placeholders})`,
      ids
    );

    if (result.affectedRows !== ids.length) {
      throw new Error('Attendance changed while it was being updated; retry the action.');
    }

    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const createPunch = async ({ userEmail, isCheckIn, distanceMeters, photoBase64 }) => {
  const id = crypto.randomUUID();
  const photo = isCheckIn ? await saveAttendancePhoto(photoBase64) : null;
  try {
    await pool.execute(
      `INSERT INTO attendance_logs
        (id, user_email, attendance_date, is_checkin, distance_meters, photo_path)
       VALUES (?, ?, NOW(), ?, ?, ?)`,
      [id, userEmail, isCheckIn ? 1 : 0, distanceMeters, photo?.filename || null]
    );
  } catch (error) {
    if (photo) await fs.unlink(photo.filePath);
    throw error;
  }
  return id;
};

const createPunchWithSelfie = async ({
  userEmail,
  isCheckIn,
  distanceMeters,
  selfiePath,
}) => {
  const id = crypto.randomUUID();
  await pool.execute(
    `INSERT INTO attendance_logs (id, user_email, attendance_date, is_checkin, distance_meters, selfie_path)
     VALUES (?, ?, NOW(), ?, ?, ?)`,
    [id, userEmail, isCheckIn ? 1 : 0, distanceMeters, selfiePath]
  );
  return id;
};

const listAttendanceByUser = async (userEmail) => {
  const [rows] = await pool.execute(
    `SELECT al.id, al.user_email, al.is_checkin, al.distance_meters,
            al.photo_path, al.selfie_path,
            DATE_FORMAT(al.attendance_date, '%Y-%m-%d') AS log_date,
            TIME_FORMAT(al.attendance_date, '%H:%i') AS log_time,
            u.name
       FROM attendance_logs al
       LEFT JOIN users u ON u.email = al.user_email
      WHERE al.user_email = ?
      ORDER BY al.attendance_date ASC, al.id ASC`,
    [userEmail]
  );

  const byDate = new Map();
  for (const row of rows) {
    if (!byDate.has(row.log_date)) byDate.set(row.log_date, []);
    byDate.get(row.log_date).push(row);
  }

  const logs = [];
  for (const [date, dayRows] of byDate) {
    const checkIns = dayRows.filter((row) => Number(row.is_checkin) === 1);
    const checkOuts = dayRows.filter((row) => Number(row.is_checkin) === 0);
    const firstCheckIn = checkIns[0];
    const lastCheckOut = checkOuts[checkOuts.length - 1];
    const reference = firstCheckIn || lastCheckOut || dayRows[0];

    logs.push({
      id: reference.id,
      userId: reference.user_email,
      userName: reference.name || '',
      date,
      checkInTime: firstCheckIn ? firstCheckIn.log_time : null,
      checkOutTime: lastCheckOut ? lastCheckOut.log_time : null,
      checkInPhotoId:
        firstCheckIn?.photo_path || firstCheckIn?.selfie_path
          ? firstCheckIn.id
          : null,
      distanceMeters:
        reference.distance_meters != null ? Number(reference.distance_meters) : null,
      status: 'PRESENT',
      statusCategory: 'PRESENT & VERIFIED',
    });
  }

  logs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return logs;
};

const getCompanyAttendance = async (companyId, startDate, endDate = startDate) => {
  const [rows] = await pool.execute(
    `SELECT al.user_email, u.name, u.role,
            DATE_FORMAT(al.attendance_date, '%Y-%m-%d') AS log_date,
            TIME_FORMAT(MIN(CASE WHEN al.is_checkin = 1 THEN al.attendance_date END), '%H:%i') AS check_in_time,
            TIME_FORMAT(MAX(CASE WHEN al.is_checkin = 0 THEN al.attendance_date END), '%H:%i') AS check_out_time,
            SUBSTRING_INDEX(
              GROUP_CONCAT(
                CASE
                  WHEN al.is_checkin = 1
                    AND (al.photo_path IS NOT NULL OR al.selfie_path IS NOT NULL)
                  THEN al.id
                END
                ORDER BY al.attendance_date ASC SEPARATOR ','
              ),
              ',',
              1
            ) AS check_in_photo_id,
            MAX(CASE WHEN al.is_checkin = 1 THEN al.distance_meters END) AS distance_meters
       FROM attendance_logs al
       JOIN users u ON u.email = al.user_email
      WHERE u.company_id = ?
        AND DATE(al.attendance_date) BETWEEN ? AND ?
      GROUP BY al.user_email, u.name, u.role, DATE(al.attendance_date)
      ORDER BY log_date DESC, u.name ASC`,
    [companyId, startDate, endDate]
  );
  const [trackingRows] = await pool.execute(
    `SELECT DATE_FORMAT(MIN(al.attendance_date), '%Y-%m-%d') AS tracking_start
       FROM attendance_logs al
       JOIN users u ON u.email = al.user_email
      WHERE u.company_id = ?`,
    [companyId]
  );
  const { today } = await getDbNow();

  return {
    trackingStart: trackingRows[0]?.tracking_start || today,
    records: rows.map((row) => ({
      id: `${row.user_email}-${row.log_date}`,
      userId: row.user_email,
      userName: row.name || '',
      role: row.role,
      date: row.log_date,
      checkInTime: row.check_in_time,
      checkOutTime: row.check_out_time,
      checkInPhotoId: row.check_in_photo_id || null,
      distanceMeters: row.distance_meters != null ? Number(row.distance_meters) : null,
      status: 'PRESENT',
      statusCategory: 'PRESENT & VERIFIED',
    })),
  };
};

const getAttendancePhoto = async (attendanceId) => {
  const [rows] = await pool.execute(
    `SELECT al.photo_path, al.selfie_path, u.company_id
       FROM attendance_logs al
       JOIN users u ON u.email = al.user_email
      WHERE al.id = ? AND al.is_checkin = 1
      LIMIT 1`,
    [attendanceId]
  );
  const row = rows[0];
  if (!row || (!row.photo_path && !row.selfie_path)) return null;

  if (row.photo_path) {
    const filename = path.basename(row.photo_path);
    if (filename !== row.photo_path || !/^[0-9a-f-]+\.(?:jpg|png)$/i.test(filename)) {
      throw new Error('Stored attendance photo path is invalid');
    }

    return {
      companyId: row.company_id,
      filePath: path.join(ATTENDANCE_PHOTO_DIR, filename),
      contentType: filename.endsWith('.png') ? 'image/png' : 'image/jpeg',
    };
  }

  const filePath = path.resolve(BACKEND_ROOT, row.selfie_path);
  const relativePath = path.relative(ATTENDANCE_SELFIE_DIR, filePath);
  const extension = path.extname(filePath).toLowerCase();
  if (
    !relativePath ||
    relativePath.startsWith('..') ||
    path.isAbsolute(relativePath) ||
    !['.jpg', '.jpeg', '.png'].includes(extension)
  ) {
    throw new Error('Stored attendance selfie path is invalid');
  }

  return {
    companyId: row.company_id,
    filePath,
    contentType: extension === '.png' ? 'image/png' : 'image/jpeg',
  };
};

module.exports = {
  calculateDistance,
  findUserByEmail,
  getCompanySchedule,
  getDbNow,
  getPunchesForDate,
  markAttendanceAsNonAttendance,
  createPunch,
  createPunchWithSelfie,
  listAttendanceByUser,
  getCompanyAttendance,
  getAttendancePhoto,
};
