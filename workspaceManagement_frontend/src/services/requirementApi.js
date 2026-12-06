import request from './apiClient';

const MANAGER_REQUIREMENTS = '/manager/requirements';

const readList = (payload) => (Array.isArray(payload?.data) ? payload.data : []);

// ---------------------------------------------------------------------------
// Client portal
// ---------------------------------------------------------------------------

export const fetchClientRequirements = async (clientEmail) => {
  const payload = await request(
    `/requirements?clientEmail=${encodeURIComponent(clientEmail)}`
  );
  return readList(payload);
};

export const submitClarificationReply = async ({
  reqId,
  authorEmail,
  message,
}) => {
  const payload = await request(
    `/requirements/${encodeURIComponent(reqId)}/replies`,
    {
      method: 'POST',
      body: { authorEmail, message },
    }
  );
  return payload ? payload.data : null;
};

// ---------------------------------------------------------------------------
// Manager portal
//
// Every write returns the manager's fresh requirement list, so a screen can
// simply call the function and put the result into state.
// ---------------------------------------------------------------------------

export const fetchManagerRequirements = async (authorEmail) => {
  const payload = await request(
    `${MANAGER_REQUIREMENTS}?authorEmail=${encodeURIComponent(authorEmail)}`
  );
  return readList(payload);
};

const refreshManagerList = (authorEmail) =>
  fetchManagerRequirements(authorEmail);

export const createRequirement = async ({
  authorEmail,
  clientEmail,
  title,
  deadline,
}) => {
  await request(MANAGER_REQUIREMENTS, {
    method: 'POST',
    body: { authorEmail, clientEmail, title, deadline },
  });
  return refreshManagerList(authorEmail);
};

export const updateRequirementLifecycle = async ({
  reqId,
  lifecycleState,
  authorEmail,
}) => {
  await request(`${MANAGER_REQUIREMENTS}/${encodeURIComponent(reqId)}`, {
    method: 'PATCH',
    body: { lifecycleState },
  });
  return refreshManagerList(authorEmail);
};

export const deleteRequirement = async ({ reqId, authorEmail }) => {
  await request(`${MANAGER_REQUIREMENTS}/${encodeURIComponent(reqId)}`, {
    method: 'DELETE',
  });
  return refreshManagerList(authorEmail);
};

export const addRequirementMilestone = async ({
  reqId,
  title,
  authorEmail,
}) => {
  await request(
    `${MANAGER_REQUIREMENTS}/${encodeURIComponent(reqId)}/milestones`,
    {
      method: 'POST',
      body: { title },
    }
  );
  return refreshManagerList(authorEmail);
};

export const toggleRequirementMilestone = async ({
  reqId,
  milestoneId,
  authorEmail,
}) => {
  await request(
    `${MANAGER_REQUIREMENTS}/${encodeURIComponent(
      reqId
    )}/milestones/${encodeURIComponent(milestoneId)}`,
    { method: 'PATCH' }
  );
  return refreshManagerList(authorEmail);
};

export const removeRequirementMilestone = async ({
  reqId,
  milestoneId,
  authorEmail,
}) => {
  await request(
    `${MANAGER_REQUIREMENTS}/${encodeURIComponent(
      reqId
    )}/milestones/${encodeURIComponent(milestoneId)}`,
    { method: 'DELETE' }
  );
  return refreshManagerList(authorEmail);
};

export const publishRequirementBroadcast = async ({
  reqId,
  authorEmail,
  content,
}) => {
  await request(
    `${MANAGER_REQUIREMENTS}/${encodeURIComponent(reqId)}/broadcasts`,
    {
      method: 'POST',
      body: { authorEmail, content },
    }
  );
  return refreshManagerList(authorEmail);
};
