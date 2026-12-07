import request, { enc } from './http';

export const fetchMyTickets = async (userEmail) => {
  const payload = await request(`/tickets?userEmail=${enc(userEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const fetchHrTickets = async (hrEmail) => {
  const payload = await request(`/tickets/hr?hrEmail=${enc(hrEmail)}`);
  return Array.isArray(payload?.data) ? payload.data : [];
};

export const createHrTicket = async ({ userEmail, subject, description, eventDate }) => {
  const payload = await request('/tickets', {
    method: 'POST',
    body: { userEmail, subject, description, eventDate },
  });
  return payload?.data || null;
};

export const sendTicketMessage = async ({ ticketId, userEmail, message }) => {
  const payload = await request(`/tickets/${enc(ticketId)}/messages`, {
    method: 'POST',
    body: { authorEmail: userEmail, message },
  });
  return payload?.data || null;
};

export const updateHrTicketStatus = async ({ ticketId, hrEmail, status, note }) => {
  const payload = await request(`/tickets/${enc(ticketId)}/status`, {
    method: 'PATCH',
    body: { hrEmail, status, note },
  });
  return payload?.data || null;
};
