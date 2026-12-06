import { API_BASE_URL } from './apiClient';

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
