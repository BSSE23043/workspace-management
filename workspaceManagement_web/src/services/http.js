import { API_BASE_URL } from '../config/api';

// Single fetch wrapper used by every API module (the mobile app had three
// near-identical copies: services/api.js, services/apiClient.js, taskApi.js).
// - JSON in / JSON out
// - throws an Error with the backend's `error` message on HTTP errors or
//   on `{ success: false }` responses
export const request = async (path, { method = 'GET', body, headers } = {}) => {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(headers || {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    throw new Error(
      'Cannot reach the WMS server. Make sure the backend is running on port 5000.'
    );
  }

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  if (!response.ok || (data && data.success === false)) {
    const error = new Error(
      (data && (data.error || data.message)) || `Request failed (${response.status})`
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

export const enc = encodeURIComponent;

export default request;
