import { API_BASE_URL } from '../config/api';
import request, { enc } from './http';

const managerRequirementsPath = '/manager/requirements';
const readList = (payload) => (Array.isArray(payload?.data) ? payload.data : []);

export const fetchManagerRequirements = async (authorEmail) => {
  const payload = await request(`${managerRequirementsPath}?authorEmail=${enc(authorEmail)}`);
  return readList(payload);
};

const refreshRequirements = (authorEmail) => fetchManagerRequirements(authorEmail);

export const createManagerRequirement = async ({ authorEmail, clientEmail, title, deadline }) => {
  await request(managerRequirementsPath, {
    method: 'POST',
    body: { authorEmail, clientEmail, title, deadline },
  });
  return refreshRequirements(authorEmail);
};

export const updateManagerRequirement = async ({ reqId, lifecycleState, authorEmail }) => {
  await request(`${managerRequirementsPath}/${enc(reqId)}`, {
    method: 'PATCH',
    body: { lifecycleState },
  });
  return refreshRequirements(authorEmail);
};

export const deleteManagerRequirement = async ({ reqId, authorEmail }) => {
  await request(`${managerRequirementsPath}/${enc(reqId)}`, { method: 'DELETE' });
  return refreshRequirements(authorEmail);
};

export const addManagerMilestone = async ({ reqId, title, authorEmail }) => {
  await request(`${managerRequirementsPath}/${enc(reqId)}/milestones`, {
    method: 'POST',
    body: { title },
  });
  return refreshRequirements(authorEmail);
};

export const toggleManagerMilestone = async ({ reqId, milestoneId, authorEmail }) => {
  await request(`${managerRequirementsPath}/${enc(reqId)}/milestones/${enc(milestoneId)}`, {
    method: 'PATCH',
  });
  return refreshRequirements(authorEmail);
};

export const deleteManagerMilestone = async ({ reqId, milestoneId, authorEmail }) => {
  await request(`${managerRequirementsPath}/${enc(reqId)}/milestones/${enc(milestoneId)}`, {
    method: 'DELETE',
  });
  return refreshRequirements(authorEmail);
};

export const publishManagerBroadcast = async ({ reqId, authorEmail, content }) => {
  await request(`${managerRequirementsPath}/${enc(reqId)}/broadcasts`, {
    method: 'POST',
    body: { authorEmail, content },
  });
  return refreshRequirements(authorEmail);
};

export const fetchTeamAttendance = async (managerEmail, date) => {
  const query = `managerEmail=${enc(managerEmail)}${date ? `&date=${enc(date)}` : ''}`;
  const payload = await request(`/manager/attendance?${query}`);
  return readList(payload);
};

export const fetchTeamAttendanceCsv = async (managerEmail, date) => {
  const query = `managerEmail=${enc(managerEmail)}${date ? `&date=${enc(date)}` : ''}`;
  const response = await fetch(`${API_BASE_URL}/manager/attendance/export?${query}`);
  const csv = await response.text();

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = JSON.parse(csv);
      message = payload.error || payload.message || message;
    } catch {
      // Keep the HTTP status message when the server response is not JSON.
    }
    throw new Error(message);
  }

  return csv;
};

