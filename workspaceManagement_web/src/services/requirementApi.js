import request, { enc } from './http';

// Client side of requirements (MySQL). The manager side still lives in
// localStorage, mirroring the mobile app's AsyncStorage requirementService.
export const fetchClientRequirements = async (clientEmail) => {
  const payload = await request(`/requirements?clientEmail=${enc(clientEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const submitClarificationReply = async ({ reqId, authorEmail, message }) => {
  const payload = await request(`/requirements/${enc(reqId)}/replies`, {
    method: 'POST',
    body: { authorEmail, message },
  });
  return payload?.data || null;
};
