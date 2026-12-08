import { API_BASE_URL } from '../config/api';
import request, { enc } from './http';

const mapCompanyAttendance = (payload) => ({
  records: Array.isArray(payload?.data) ? payload.data : [],
  trackingStart: payload?.trackingStart || null,
});

export const fetchCompanyAttendance = async (hrEmail, date) => {
  const payload = await request(`/attendance/company?hrEmail=${enc(hrEmail)}&date=${enc(date)}`);
  return mapCompanyAttendance(payload);
};

export const fetchCompanyAttendanceRange = async (hrEmail, startDate, endDate) => {
  const query = `hrEmail=${enc(hrEmail)}&startDate=${enc(startDate)}&endDate=${enc(endDate)}`;
  return mapCompanyAttendance(await request(`/attendance/company?${query}`));
};

export const markAttendanceAsNonAttendance = async ({ hrEmail, userEmail, date }) => {
  const payload = await request('/attendance/company/non-attendance', {
    method: 'POST',
    body: { hrEmail, userEmail, date },
  });
  return payload?.data || null;
};

export const getAttendancePhotoUri = (attendanceId, hrEmail) =>
  `${API_BASE_URL}/attendance/photos/${enc(attendanceId)}?hrEmail=${enc(hrEmail)}`;

export const fetchMyAttendance = async (userEmail) => {
  const payload = await request(`/attendance?userEmail=${enc(userEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const fetchAttendanceStatus = async (userEmail) => {
  const payload = await request(`/attendance/status?userEmail=${enc(userEmail)}`);
  return payload?.data || null;
};

export const checkInToShift = async ({ userEmail, latitude, longitude, photoBase64 }) => {
  const payload = await request('/attendance/check-in', {
    method: 'POST',
    body: { userEmail, latitude, longitude, photoBase64 },
  });
  return payload?.data || null;
};

export const checkOutOfShift = async ({ userEmail, latitude, longitude }) => {
  const payload = await request('/attendance/check-out', {
    method: 'POST',
    body: { userEmail, latitude, longitude },
  });
  return payload?.data || null;
};

export const checkOutOfShiftWithSelfie = async ({
  userEmail,
  latitude,
  longitude,
  selfieBlob,
}) => {
  const formData = new FormData();
  formData.append('userEmail', userEmail);
  formData.append('latitude', String(latitude));
  formData.append('longitude', String(longitude));
  formData.append('selfie', selfieBlob, 'selfie.jpg');

  const response = await fetch(`${API_BASE_URL}/attendance/check-out/selfie`, {
    method: 'POST',
    body: formData,
  });
  const raw = await response.text();
  let payload = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status})`);
  }
  return payload?.data || null;
};
