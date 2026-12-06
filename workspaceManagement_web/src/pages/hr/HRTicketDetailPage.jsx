import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { addTicketMessage, loadTickets, markInProgress, reopenTicket, resolveTicket } from '../../services/local/ticketStore';
import { formatDate } from '../../utils/dates';
import { timeAgo } from '../../utils/timeAgo';
import { Page } from '../../components/layout/AppShell';
import { Button, Card, ConfirmDialog, EmptyState, Icon, StatusBadge, useToast } from '../../components/ui';

// Web port of HRTicketDetailScreen: ticket header, lifecycle controls
// (in-progress / resolve / reopen) and the discussion timeline with replies.
const STATE_TEXT = {
  OPEN: 'OPEN (Pending HR Action)',
  IN_PROGRESS: 'IN PROGRESS (Under Active Investigation)',
  RESOLVED: 'RESOLVED (Ticket Closed)',
  REJECTED: 'REJECTED (Ticket Closed)',
};

const HRTicketDetailPage = () => {
  const { ticketId } = useParams();
  const { currentUser } = useAuth();
  const toast = useToast();
  const [tickets, setTickets] = useState(loadTickets);
  const [replyText, setReplyText] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);

  const ticket = tickets.find((t) => t.id === ticketId);
  const isClosed = ticket?.status === 'RESOLVED' || ticket?.status === 'REJECTED';

  if (!ticket) {
    return (
      <Page eyebrow="Human Resources" title="HR Ticket" back="/hr/tickets">
        <EmptyState icon="ticket" title="Ticket not found" message="It may have been removed — go back to the ticket queue." />
      </Page>
    );
  }

  const handleResolve = () => {
    setTickets(resolveTicket({ ticketId: ticket.id, replyMessage: 'Ticket reviewed, resolved and officially closed by HR Operations.' }));
    setConfirmClose(false);
    toast.success('Ticket Closed', `Ticket #${ticket.id} is now closed and marked RESOLVED.`);
  };

  const handleInProgress = () => {
    setTickets(
      markInProgress({
        ticketId: ticket.id,
        note: 'HR Operations has picked up this ticket. Active investigation with IT/Payroll underway.',
      })
    );
    toast.info('Status Updated', `Ticket #${ticket.id} moved to IN_PROGRESS.`);
  };

  const handleReopen = () => {
    setTickets(reopenTicket({ ticketId: ticket.id, note: 'Ticket reopened by HR Operations for follow-up review.' }));
    toast.info('Ticket Reopened', `Ticket #${ticket.id} has been reopened.`);
  };

  const handleReply = (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setTickets(addTicketMessage({ ticketId: ticket.id, sender: `${currentUser?.name || 'HR'} (HR)`, message: replyText.trim() }));
    setReplyText('');
  };

  return (
    <Page eyebrow="HR Ticket" title={`Ticket #${ticket.id}`} back="/hr/tickets">
      <div className="grid-2 align-start">
        <div className="stack">
          <Card>
            <div className="log-top">
              <div>
                <h2 className="org-name">{ticket.subject}</h2>
                <p className="text-secondary">
                  Submitted by {ticket.userName} ({ticket.userId}) • {formatDate(ticket.date)}
                </p>
              </div>
              <StatusBadge status={ticket.status} />
            </div>
            <div className="explanation-box">
              <span className="field-label">Employee Explanation:</span>
              <p>{ticket.explanation}</p>
            </div>
          </Card>

          <Card title="HR Ticket Lifecycle & Resolution Controls" subtitle={`Current State: ${STATE_TEXT[ticket.status] || ticket.status}`}>
            {ticket.status === 'OPEN' && (
              <div className="row">
                <Button variant="outline" icon="time" onClick={handleInProgress}>
                  Move to In-Progress
                </Button>
                <Button variant="success" icon="checkmark" onClick={() => setConfirmClose(true)}>
                  Resolve &amp; Close Ticket
                </Button>
              </div>
            )}
            {ticket.status === 'IN_PROGRESS' && (
              <Button variant="success" icon="checkmark" fullWidth onClick={() => setConfirmClose(true)}>
                Resolve &amp; Close Ticket
              </Button>
            )}
            {isClosed && (
              <div className="resolved-box">
                <span>
                  <Icon name="checkmark-circle" size={16} /> Ticket is {ticket.status === 'REJECTED' ? 'Rejected' : 'Resolved'} &amp; Closed
                </span>
                <Button size="sm" variant="outline" icon="refresh" onClick={handleReopen}>
                  Reopen Ticket
                </Button>
              </div>
            )}
          </Card>
        </div>

        <Card title="Audit & Discussion Timeline">
          <ol className="timeline">
            {(ticket.timeline || []).map((msg, idx) => (
              <li key={idx} className="timeline-item">
                <div className="timeline-head">
                  <strong>{msg.sender}</strong>
                  <span>{timeAgo(msg.createdAt) || msg.time}</span>
                </div>
                <p>{msg.message}</p>
              </li>
            ))}
          </ol>
          {isClosed ? (
            <p className="field-help">This ticket is closed — the discussion is read-only. Reopen it to post a reply.</p>
          ) : (
            <form className="reply-row" onSubmit={handleReply}>
              <input
                className="input"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Post an official note or reply..."
                aria-label="Reply to ticket"
              />
              <Button type="submit" disabled={!replyText.trim()}>
                Reply
              </Button>
            </form>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={confirmClose}
        title="Resolve & Close Ticket"
        message={`Close ticket #${ticket.id} (${ticket.subject})?`}
        confirmLabel="✓ Resolve & Close"
        tone="success"
        onCancel={() => setConfirmClose(false)}
        onConfirm={handleResolve}
      />
    </Page>
  );
};

export default HRTicketDetailPage;
