import request from './apiClient';

export const fetchMyAttendance = async (userEmail) => {
  const payload = await request(
    `/attendance?userEmail=${encodeURIComponent(userEmail)}`
  );
  return payload && Array.isArray(payload.data) ? payload.data : [];
};

export const fetchAttendanceStatus = async (userEmail) => {
  const payload = await request(
    `/attendance/status?userEmail=${encodeURIComponent(userEmail)}`
  );
  return payload && payload.data ? payload.data : null;
};

export const checkInToShift = async ({ userEmail, latitude, longitude }) => {
  const payload = await request('/attendance/check-in', {
    method: 'POST',
    body: { userEmail, latitude, longitude },
  });
  return payload && payload.data ? payload.data : null;
};

export const checkOutOfShift = async ({ userEmail, latitude, longitude }) => {
  const payload = await request('/attendance/check-out', {
    method: 'POST',
    body: { userEmail, latitude, longitude },
  });
  return payload && payload.data ? payload.data : null;
};

// Manager view: only the direct reports of `managerEmail` for one day.
export const fetchTeamAttendance = async (managerEmail, date) => {
  const query = `managerEmail=${encodeURIComponent(managerEmail)}${
    date ? `&date=${encodeURIComponent(date)}` : ''
  }`;
  const payload = await request(`/manager/attendance?${query}`);
  return payload && Array.isArray(payload.data) ? payload.data : [];
};
