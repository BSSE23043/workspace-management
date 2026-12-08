const HttpError = require('../utils/httpError');
const attendanceService = require('../services/attendanceService');
const path = require('path');

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

const parseCoordinate = (value, min, max, name) => {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new HttpError(400, `${name} must be a valid coordinate between ${min} and ${max}`);
  }
  return number;
};

const loadUserContext = async (rawEmail) => {
  const email = normalizeEmail(rawEmail);
  if (!email) throw new HttpError(400, 'userEmail is required');

  const user = await attendanceService.findUserByEmail(email);
  if (!user) throw new HttpError(404, `No user found with email ${email}`);
  if (!user.is_active) throw new HttpError(403, 'This account is deactivated');

  const company = await attendanceService.getCompanySchedule(user.company_id);
  if (!company) throw new HttpError(404, 'Company not found for this user');

  return { email, user, company };
};

const requireAttendanceConfig = (company) => {
  if (company.geofence_lat == null || company.geofence_lng == null) {
    throw new HttpError(409, 'Attendance geofence is not configured for this company');
  }

  if (
    !company.start_time ||
    !company.end_time ||
    !company.checkin_window_start ||
    !company.checkin_window_end ||
    !company.checkout_window_start ||
    !company.checkout_window_end
  ) {
    throw new HttpError(409, 'Shift and attendance windows are not configured for this company');
  }
};

const buildPayload = (company, todayLog, logs) => ({
  company: {
    companyId: company.company_id,
    name: company.name,
    timezone: company.timezone,
    geofenceLat: company.geofence_lat != null ? Number(company.geofence_lat) : null,
    geofenceLng: company.geofence_lng != null ? Number(company.geofence_lng) : null,
    geofenceRadiusM:
      company.geofence_radius_m != null ? Number(company.geofence_radius_m) : null,
  },
  schedule:
    company.start_time && company.end_time
      ? {
          startTime: company.start_time,
          endTime: company.end_time,
          checkInWindowStart: company.checkin_window_start,
          checkInWindowEnd: company.checkin_window_end,
          checkOutWindowStart: company.checkout_window_start,
          checkOutWindowEnd: company.checkout_window_end,
        }
      : null,
  today: todayLog
    ? {
        date: todayLog.date,
        checkInTime: todayLog.checkInTime,
        checkOutTime: todayLog.checkOutTime,
      }
    : null,
  logs,
});

const buildCurrentPayload = async (email, company) => {
  const logs = await attendanceService.listAttendanceByUser(email);
  const { today } = await attendanceService.getDbNow();
  return buildPayload(company, logs.find((log) => log.date === today) || null, logs);
};

const validatePunchContext = async (body) => {
  const { userEmail, latitude, longitude } = body || {};
  const { email, company } = await loadUserContext(userEmail);
  requireAttendanceConfig(company);

  const lat = parseCoordinate(latitude, -90, 90, 'latitude');
  const lng = parseCoordinate(longitude, -180, 180, 'longitude');

  const distance = attendanceService.calculateDistance(
    lat,
    lng,
    Number(company.geofence_lat),
    Number(company.geofence_lng)
  );
  const radius = Number(company.geofence_radius_m);

  if (distance > radius) {
    throw new HttpError(
      403,
      `You are ${distance}m away from ${company.name}. Attendance can only be marked within the ${radius}m geofence.`
    );
  }

  return { email, company, distance };
};

const listMyAttendance = async (req, res) => {
  const email = normalizeEmail(req.query.userEmail);
  if (!email) throw new HttpError(400, 'userEmail query parameter is required');
  const data = await attendanceService.listAttendanceByUser(email);
  res.json({ data });
};

const getStatus = async (req, res) => {
  const { email, company } = await loadUserContext(req.query.userEmail);
  res.json({ data: await buildCurrentPayload(email, company) });
};

const checkIn = async (req, res) => {
  const { email, company, distance } = await validatePunchContext(req.body);
  const { photoBase64 } = req.body || {};
  if (typeof photoBase64 !== 'string' || !photoBase64) {
    throw new HttpError(400, 'A check-in photo is required');
  }
  const { today, nowTime } = await attendanceService.getDbNow();
  const punches = await attendanceService.getPunchesForDate(email, today);

  if (punches.some((punch) => Number(punch.is_checkin) === 1)) {
    throw new HttpError(409, 'You have already checked in today.');
  }

  if (nowTime < company.checkin_window_start || nowTime > company.checkin_window_end) {
    throw new HttpError(
      400,
      `Check-in is only available from ${company.checkin_window_start} to ${company.checkin_window_end}.`
    );
  }

  await attendanceService.createPunch({
    userEmail: email,
    isCheckIn: true,
    distanceMeters: distance,
    photoBase64,
  });

  res.status(201).json({ data: await buildCurrentPayload(email, company) });
};

const checkOut = async (req, res) => {
  const { email, company, distance } = await validatePunchContext(req.body);
  const { today, nowTime } = await attendanceService.getDbNow();
  const punches = await attendanceService.getPunchesForDate(email, today);
  const hasCheckedIn = punches.some((punch) => Number(punch.is_checkin) === 1);
  const hasCheckedOut = punches.some((punch) => Number(punch.is_checkin) === 0);

  if (!hasCheckedIn) {
    throw new HttpError(400, 'You have not checked in today.');
  }

  if (hasCheckedOut) {
    throw new HttpError(409, 'You have already checked out today.');
  }

  if (
    nowTime < company.checkout_window_start ||
    nowTime > company.checkout_window_end
  ) {
    throw new HttpError(
      400,
      `Check-out is only available from ${company.checkout_window_start} to ${company.checkout_window_end}.`
    );
  }

  await attendanceService.createPunch({
    userEmail: email,
    isCheckIn: false,
    distanceMeters: distance,
  });

  res.status(201).json({ data: await buildCurrentPayload(email, company) });
};

const checkInWithSelfie = async (req, res) => {
  const { userEmail, latitude, longitude } = req.body || {};
  if (!req.file) throw new HttpError(400, 'Selfie image is required');

  const { email, company, distance } = await validatePunchContext({
    userEmail,
    latitude,
    longitude,
  });
  const { today, nowTime } = await attendanceService.getDbNow();
  const punches = await attendanceService.getPunchesForDate(email, today);

  if (punches.some((punch) => Number(punch.is_checkin) === 1)) {
    throw new HttpError(409, 'You have already checked in today.');
  }

  if (
    nowTime < company.checkin_window_start ||
    nowTime > company.checkin_window_end
  ) {
    throw new HttpError(
      400,
      `Check-in is only available from ${company.checkin_window_start} to ${company.checkin_window_end}.`
    );
  }

  const selfiePath = path.relative(
    path.join(__dirname, '..', '..'),
    req.file.path
  );
  await attendanceService.createPunchWithSelfie({
    userEmail: email,
    isCheckIn: true,
    distanceMeters: distance,
    selfiePath,
  });

  res.status(201).json({ data: await buildCurrentPayload(email, company) });
};

const checkOutWithSelfie = async (req, res) => {
  const { userEmail, latitude, longitude } = req.body || {};
  if (!req.file) throw new HttpError(400, 'Selfie image is required');

  const { email, company, distance } = await validatePunchContext({
    userEmail,
    latitude,
    longitude,
  });
  const { today, nowTime } = await attendanceService.getDbNow();
  const punches = await attendanceService.getPunchesForDate(email, today);
  const hasCheckedIn = punches.some((punch) => Number(punch.is_checkin) === 1);
  const hasCheckedOut = punches.some((punch) => Number(punch.is_checkin) === 0);

  if (!hasCheckedIn) {
    throw new HttpError(400, 'You have not checked in today.');
  }

  if (hasCheckedOut) {
    throw new HttpError(409, 'You have already checked out today.');
  }

  if (
    nowTime < company.checkout_window_start ||
    nowTime > company.checkout_window_end
  ) {
    throw new HttpError(
      400,
      `Check-out is only available from ${company.checkout_window_start} to ${company.checkout_window_end}.`
    );
  }

  const selfiePath = path.relative(
    path.join(__dirname, '..', '..'),
    req.file.path
  );
  await attendanceService.createPunchWithSelfie({
    userEmail: email,
    isCheckIn: false,
    distanceMeters: distance,
    selfiePath,
  });

  res.status(201).json({ data: await buildCurrentPayload(email, company) });
};

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const isValidDateOnly = (value) => {
  if (typeof value !== 'string' || !DATE_ONLY_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const loadHrContext = async (rawEmail) => {
  const email = normalizeEmail(rawEmail);
  if (!email) throw new HttpError(400, 'hrEmail is required');

  const user = await attendanceService.findUserByEmail(email);
  if (!user) throw new HttpError(404, `No user found with email ${email}`);
  if (!user.is_active) throw new HttpError(403, 'This account is deactivated');
  if (user.role !== 'HR') throw new HttpError(403, 'HR access is required');

  return user;
};

const listCompanyAttendance = async (req, res) => {
  const hr = await loadHrContext(req.query.hrEmail);
  const date = req.query.date;
  const startDate = req.query.startDate || date;
  const endDate = req.query.endDate || date;

  if (!isValidDateOnly(startDate) || !isValidDateOnly(endDate) || startDate > endDate) {
    throw new HttpError(400, 'A valid date or date range is required');
  }

  const result = await attendanceService.getCompanyAttendance(
    hr.company_id,
    startDate,
    endDate
  );
  res.json({ data: result.records, trackingStart: result.trackingStart });
};

const markAttendanceAsNonAttendance = async (req, res) => {
  const hr = await loadHrContext(req.body?.hrEmail);
  const userEmail = normalizeEmail(req.body?.userEmail);
  const date = req.body?.date;

  if (!userEmail) throw new HttpError(400, 'userEmail is required');
  if (!isValidDateOnly(date)) throw new HttpError(400, 'A valid attendance date is required');

  const updated = await attendanceService.markAttendanceAsNonAttendance({
    companyId: hr.company_id,
    userEmail,
    date,
  });
  if (!updated) {
    throw new HttpError(409, 'No active attendance punches were found for this employee and date.');
  }

  res.json({ data: { userEmail, date, status: 'ABSENT' } });
};

const getAttendancePhoto = async (req, res) => {
  const hr = await loadHrContext(req.query.hrEmail);
  const photo = await attendanceService.getAttendancePhoto(req.params.attendanceId);
  if (!photo || photo.companyId !== hr.company_id) {
    throw new HttpError(404, 'Attendance photo not found');
  }

  res.type(photo.contentType);
  res.set('Cache-Control', 'private, no-store');
  res.sendFile(photo.filePath);
};

module.exports = {
  listMyAttendance,
  getStatus,
  checkIn,
  checkOut,
  checkInWithSelfie,
  checkOutWithSelfie,
  listCompanyAttendance,
  markAttendanceAsNonAttendance,
  getAttendancePhoto,
};
