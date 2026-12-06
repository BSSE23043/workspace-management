import request from './apiClient';

const readList = (payload) => (Array.isArray(payload?.data) ? payload.data : []);

// ---------------------------------------------------------------------------
// Employee self-service
// ---------------------------------------------------------------------------

export const fetchMyLeaves = async (userEmail) => {
  const payload = await request(
    `/leaves?userEmail=${encodeURIComponent(userEmail)}`
  );
  return readList(payload);
};

export const submitLeaveRequest = async ({
  userEmail,
  startDate,
  endDate,
  reason,
}) => {
  const payload = await request('/leaves', {
    method: 'POST',
    body: { userEmail, startDate, endDate, reason },
  });
  return payload ? payload.data : null;
};
