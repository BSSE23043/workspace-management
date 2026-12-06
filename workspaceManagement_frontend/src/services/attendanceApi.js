import request, { API_BASE_URL } from './apiClient';

export const fetchMyAttendance = async (userEmail) => {
  const response = await fetch(
    `${API_BASE_URL}/attendance?userEmail=${encodeURIComponent(userEmail)}`
  );
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload && Array.isArray(payload.data) ? payload.data : [];
};

export const fetchAttendanceStatus = async (userEmail) => {
  const response = await fetch(
    `${API_BASE_URL}/attendance/status?userEmail=${encodeURIComponent(userEmail)}`
  );
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload && payload.data ? payload.data : null;
};

export const checkInToShift = async ({ userEmail, latitude, longitude }) => {
  const response = await fetch(`${API_BASE_URL}/attendance/check-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userEmail, latitude, longitude }),
export const checkInToShift = async ({ userEmail, latitude, longitude, photoBase64 }) => {
  const payload = await request('/attendance/check-in', {
    method: 'POST',
    body: { userEmail, latitude, longitude, photoBase64 },
  });
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload && payload.data ? payload.data : null;
};

export const checkOutOfShift = async ({ userEmail, latitude, longitude }) => {
  const response = await fetch(`${API_BASE_URL}/attendance/check-out`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userEmail, latitude, longitude }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload && payload.data ? payload.data : null;
};

/**
 * Check in with a selfie image. Sends multipart/form-data so the image file
 * travels alongside the text fields (userEmail, latitude, longitude).
 */
export const checkInToShiftWithSelfie = async ({
  userEmail,
  latitude,
  longitude,
  selfieUri,
}) => {
  const formData = new FormData();
  formData.append('userEmail', userEmail);
  formData.append('latitude', String(latitude));
  formData.append('longitude', String(longitude));
  // react-native-image-picker returns { uri, type, fileName } for the asset.
  formData.append('selfie', {
    uri: selfieUri,
    type: 'image/jpeg',
    name: 'selfie.jpg',
  });

  const response = await fetch(`${API_BASE_URL}/attendance/check-in/selfie`, {
    method: 'POST',
    body: formData,
    // Do NOT set Content-Type: fetch sets it automatically with the boundary for FormData.
  });
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload && payload.data ? payload.data : null;
};

/**
 * Check out with a selfie image. Sends multipart/form-data.
 */
export const checkOutOfShiftWithSelfie = async ({
  userEmail,
  latitude,
  longitude,
  selfieUri,
}) => {
  const formData = new FormData();
  formData.append('userEmail', userEmail);
  formData.append('latitude', String(latitude));
  formData.append('longitude', String(longitude));
  formData.append('selfie', {
    uri: selfieUri,
    type: 'image/jpeg',
    name: 'selfie.jpg',
  });

  const response = await fetch(`${API_BASE_URL}/attendance/check-out/selfie`, {
    method: 'POST',
    body: formData,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload && payload.data ? payload.data : null;
};

export const fetchSalaryConfig = async (userEmail) => {
  const response = await fetch(`${API_BASE_URL}/salary?userEmail=${encodeURIComponent(userEmail)}`);
  const payload = await response.json();
  if (!response.ok) throw new Error((payload && payload.error) || 'Request failed');
  return payload ? payload.data : { companyWide: {}, overrides: {} };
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
