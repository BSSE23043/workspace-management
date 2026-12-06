import request from './http';

// POST /api/auth/login -> { success, user }
export const loginUser = (email, password) =>
  request('/auth/login', { method: 'POST', body: { email, password } });

// PUT /api/auth/profile -> { success, user }
export const updateUserProfile = (payload) =>
  request('/auth/profile', { method: 'PUT', body: payload });
