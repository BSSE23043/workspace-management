import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchMyTickets, sendTicketMessage } from '../../services/ticketApi';
import { formatDate } from '../../utils/dates';
import { timeAgo } from '../../utils/timeAgo';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, EmptyState, Icon, InlineFeedback, Loader, StatusBadge, useInlineFeedback } from '../../components/ui';

// Web port of MyHRTicketDetailScreen: ticket summary and the discussion thread
// with HR. Closed (resolved / rejected) tickets are read-only.
const BACK = '/employee/requests?tab=tickets';

const MyTicketDetailPage = () => {
  const { ticketId } = useParams();
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      return;
    }
    try {
      setTickets(await fetchMyTickets(currentUser.email));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not load this ticket.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (loading) {
    return (
      <Page eyebrow="HR Support" title="HR Ticket" back={BACK}>
        <Loader label="Loading ticket…" />
      </Page>
    );
  }

  const ticket = tickets.find((t) => String(t.id) === String(ticketId));
  if (!ticket) {
    return (
      <Page eyebrow="HR Support" title="HR Ticket" back={BACK}>
        {loadError ? (
          <Alert tone="danger" title="Could not load ticket">{loadError}</Alert>
        ) : (
          <EmptyState icon="ticket" title="Ticket not found" message="It may have been removed — go back to your ticket log." />
        )}
      </Page>
    );
  }

  const isClosed = ticket.status === 'RESOLVED' || ticket.status === 'REJECTED';

  const handleSend = async (e) => {
    e.preventDefault();
    if (!reply.trim() || sending) return;
    setSending(true);
    try {
      await sendTicketMessage({ ticketId: ticket.id, userEmail: currentUser.email, message: reply.trim() });
      setReply('');
      await reload();
    } catch (err) {
      showFeedback('danger', 'Could not send reply', err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Page eyebrow="HR Support" title={`Ticket #${ticket.id}`} back={BACK}>
      <InlineFeedback feedback={feedback} />
      <div className="grid-2 align-start">
        <Card>
          <div className="log-top">
            <h2 className="org-name">{ticket.subject}</h2>
            <StatusBadge status={ticket.status} />
          </div>
          <p className="ticket-user mt-8">
            <Icon name="calendar" size={13} /> Event Date: {formatDate(ticket.date)}
          </p>
          <div className="explanation-box">
            <span className="field-label">Your Explanation:</span>
            <p>{ticket.explanation}</p>
          </div>
        </Card>

        <Card title="Discussion With HR">
          {(ticket.timeline || []).length === 0 ? (
            <p className="text-secondary mb-12">No messages yet. HR replies and your follow-ups on this ticket will appear here.</p>
          ) : (
            <ol className="timeline">
              {ticket.timeline.map((msg, idx) => (
                <li key={idx} className="timeline-item">
                  <div className="timeline-head">
                    <strong>{msg.sender}</strong>
                    <span>{timeAgo(msg.createdAt) || msg.time}</span>
                  </div>
                  <p>{msg.message}</p>
                </li>
              ))}
            </ol>
          )}
          {isClosed ? (
            <p className="field-help">This ticket is closed — the discussion is read-only.</p>
          ) : (
            <form className="reply-row" onSubmit={handleSend}>
              <input
                className="input"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Reply to HR on this ticket..."
                aria-label="Reply to HR"
              />
              <Button type="submit" loading={sending} disabled={!reply.trim()}>
                Send
              </Button>
            </form>
          )}
        </Card>
      </div>
    </Page>
  );
};

export default MyTicketDetailPage;
