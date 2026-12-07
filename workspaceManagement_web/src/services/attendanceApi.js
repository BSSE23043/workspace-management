import { API_BASE_URL } from '../config/api';
import request, { enc } from './http';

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
