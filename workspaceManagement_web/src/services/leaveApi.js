import request, { enc } from './http';

export const fetchMyLeaves = async (userEmail) => {
  const payload = await request(`/leaves?userEmail=${enc(userEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const submitLeaveRequest = async ({ userEmail, startDate, endDate, reason }) => {
  const payload = await request('/leaves', {
    method: 'POST',
    body: { userEmail, startDate, endDate, reason },
  });
  return payload?.data || null;
};

export const fetchHrLeaves = async (hrEmail) => {
  const payload = await request(`/leaves/hr?hrEmail=${enc(hrEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const reviewLeaveRequest = async ({ leaveId, hrEmail, status, comment }) => {
  const payload = await request(`/leaves/hr/${enc(leaveId)}/status`, {
    method: 'PATCH',
    body: { hrEmail, status, comment },
  });
  return payload?.data || null;
};
