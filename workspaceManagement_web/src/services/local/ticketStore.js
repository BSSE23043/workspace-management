import { STORAGE_KEYS, getItem, setItem } from '../storage';
import { todayStr } from '../../utils/dates';

// Port of the mobile ticketService: HR support tickets live in browser
// storage under @wms_tickets (AsyncStorage in the app). Each mutation reads
// the list, applies the change and writes it back, returning the new list.
export const loadTickets = () => {
  const stored = getItem(STORAGE_KEYS.TICKETS, []);
  return Array.isArray(stored) ? stored : [];
};

export const saveTickets = (tickets) => setItem(STORAGE_KEYS.TICKETS, tickets);

const timelineEntry = (sender, message) => ({ sender, time: 'Just now', createdAt: Date.now(), message });

const mutate = (ticketId, fn) => {
  const tickets = loadTickets();
  const t = tickets.find((item) => item.id === ticketId);
  if (t) {
    t.timeline = Array.isArray(t.timeline) ? t.timeline : [];
    fn(t);
  }
  return saveTickets(tickets);
};

export const createTicket = (payload) => {
  const tickets = loadTickets();
  tickets.unshift({
    id: `TKT-${Math.floor(100 + Math.random() * 900)}`,
    date: todayStr(),
    status: 'OPEN',
    timeline: [timelineEntry(payload.userName || 'Employee', payload.explanation || 'Ticket submitted')],
    ...payload,
  });
  return saveTickets(tickets);
};

export const resolveTicket = ({ ticketId, replyMessage }) =>
  mutate(ticketId, (t) => {
    t.status = 'RESOLVED';
    if (replyMessage) t.timeline.push(timelineEntry('HR Operations', replyMessage));
  });

export const markInProgress = ({ ticketId, note }) =>
  mutate(ticketId, (t) => {
    t.status = 'IN_PROGRESS';
    t.timeline.push(
      timelineEntry(
        'HR Operations',
        note || 'Ticket status changed to IN_PROGRESS. HR is actively investigating with the relevant teams.'
      )
    );
  });

export const reopenTicket = ({ ticketId, note }) =>
  mutate(ticketId, (t) => {
    t.status = 'OPEN';
    t.timeline.push(timelineEntry('HR Operations', note || 'Ticket reopened for further review.'));
  });

export const rejectTicket = ({ ticketId, replyMessage }) =>
  mutate(ticketId, (t) => {
    t.status = 'REJECTED';
    if (replyMessage) t.timeline.push(timelineEntry('HR Operations', replyMessage));
  });

export const addTicketMessage = ({ ticketId, sender, message }) =>
  mutate(ticketId, (t) => {
    t.timeline.push(timelineEntry(sender, message));
  });
