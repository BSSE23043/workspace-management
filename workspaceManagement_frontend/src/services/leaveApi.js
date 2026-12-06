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
// ---------------------------------------------------------------------------
// Manager attendance support (approved team leaves)
// ---------------------------------------------------------------------------

export const fetchTeamLeaves = async (managerEmail) => {
  const payload = await request(
    `${MANAGER_LEAVES}?managerEmail=${encodeURIComponent(managerEmail)}`
  );
  return readList(payload);
};

export const fetchHrLeaves = async (hrEmail) => {
  const payload = await request(`/leaves/hr?hrEmail=${encodeURIComponent(hrEmail)}`);
  return readList(payload);
};

export const reviewLeaveRequest = async ({ leaveId, hrEmail, status, comment }) => {
  const payload = await request(`/leaves/hr/${encodeURIComponent(leaveId)}/status`, {
    method: 'PATCH',
    body: { hrEmail, status, comment },
  });
  return payload ? payload.data : null;
};
