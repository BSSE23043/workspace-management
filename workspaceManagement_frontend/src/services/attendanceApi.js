import request, { API_BASE_URL } from './apiClient';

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

export const checkInToShift = async ({ userEmail, latitude, longitude, photoBase64 }) => {
  const payload = await request('/attendance/check-in', {
    method: 'POST',
    body: { userEmail, latitude, longitude, photoBase64 },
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
export const fetchTeamAttendanceCsv = async (managerEmail, date) => {
  const query = `managerEmail=${encodeURIComponent(managerEmail)}${
    date ? `&date=${encodeURIComponent(date)}` : ''
  }`;
  const response = await fetch(
    `${API_BASE_URL}/manager/attendance/export?${query}`
  );
  const csv = await response.text();

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = JSON.parse(csv);
      message = payload.error || payload.message || message;
    } catch (error) {
      // Keep the HTTP status message when the server response is not JSON.
    }
    throw new Error(message);
  }

  return csv;
};
export const fetchCompanyAttendance = async (hrEmail, date) => {
  const query = `hrEmail=${encodeURIComponent(hrEmail)}&date=${encodeURIComponent(date)}`;
  const payload = await request(`/attendance/company?${query}`);
  return {
    records: Array.isArray(payload?.data) ? payload.data : [],
    trackingStart: payload?.trackingStart || null,
  };
};

export const fetchCompanyAttendanceRange = async (hrEmail, startDate, endDate) => {
  const query = `hrEmail=${encodeURIComponent(hrEmail)}&startDate=${encodeURIComponent(
    startDate
  )}&endDate=${encodeURIComponent(endDate)}`;
  const payload = await request(`/attendance/company?${query}`);
  return {
    records: Array.isArray(payload?.data) ? payload.data : [],
    trackingStart: payload?.trackingStart || null,
  };
};

export const getAttendancePhotoUri = (attendanceId, hrEmail) =>
  `${API_BASE_URL}/attendance/photos/${encodeURIComponent(
    attendanceId
  )}?hrEmail=${encodeURIComponent(hrEmail)}`;
