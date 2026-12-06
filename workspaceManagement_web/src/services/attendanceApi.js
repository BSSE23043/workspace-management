import request, { enc } from './http';

export const fetchMyAttendance = async (userEmail) => {
  const payload = await request(`/attendance?userEmail=${enc(userEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const fetchAttendanceStatus = async (userEmail) => {
  const payload = await request(`/attendance/status?userEmail=${enc(userEmail)}`);
  return payload?.data || null;
};

export const checkInToShift = async ({ userEmail, latitude, longitude }) => {
  const payload = await request('/attendance/check-in', {
    method: 'POST',
    body: { userEmail, latitude, longitude },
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
