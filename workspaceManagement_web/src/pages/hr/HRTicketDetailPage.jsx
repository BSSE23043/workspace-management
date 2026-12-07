import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchHrTickets, sendTicketMessage, updateHrTicketStatus } from '../../services/ticketApi';
import { formatDate } from '../../utils/dates';
import { timeAgo } from '../../utils/timeAgo';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, ConfirmDialog, EmptyState, Icon, IconButton, Loader, StatusBadge, useToast } from '../../components/ui';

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
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      setLoadError('The HR account is missing its email address.');
      return;
    }

    setLoading(true);
    try {
      setTickets(await fetchHrTickets(currentUser.email));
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

  const ticket = tickets.find((item) => item.id === ticketId);
  const isClosed = ticket?.status === 'RESOLVED' || ticket?.status === 'REJECTED';

  const changeStatus = async (status, note, title, message) => {
    if (!ticket || !currentUser?.email || busy) return false;
    setBusy(true);
    try {
      const updated = await updateHrTicketStatus({ ticketId: ticket.id, hrEmail: currentUser.email, status, note });
      if (!updated) throw new Error('The server did not return the updated ticket.');
      setTickets((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(title, message);
      return true;
    } catch (err) {
      toast.error('Ticket Update Failed', err.message || 'Could not update ticket status.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async () => {
    const saved = await changeStatus(
      'RESOLVED',
      'Ticket reviewed, resolved and officially closed by HR Operations.',
      'Ticket Closed',
      `Ticket #${ticket.id} is now closed and marked RESOLVED.`
    );
    if (saved) setConfirmClose(false);
  };

  const handleInProgress = () =>
    changeStatus(
      'IN_PROGRESS',
      'HR Operations has picked up this ticket. Active investigation with IT/Payroll underway.',
      'Status Updated',
      `Ticket #${ticket.id} moved to IN_PROGRESS.`
    );

  const handleReopen = () =>
    changeStatus('OPEN', 'Ticket reopened by HR Operations for follow-up review.', 'Ticket Reopened', `Ticket #${ticket.id} has been reopened.`);

  const handleReply = async (event) => {
    event.preventDefault();
    if (!replyText.trim() || !ticket || !currentUser?.email || busy) return;
    setBusy(true);
    try {
      const updated = await sendTicketMessage({ ticketId: ticket.id, userEmail: currentUser.email, message: replyText.trim() });
      if (!updated) throw new Error('The server did not return the updated ticket.');
      setTickets((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
      setReplyText('');
    } catch (err) {
      toast.error('Reply Failed', err.message || 'Could not send this reply.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Page eyebrow="Human Resources" title="HR Ticket" back="/hr/tickets">
        <Loader label="Loading ticket…" />
      </Page>
    );
  }

  if (!ticket) {
    return (
      <Page eyebrow="Human Resources" title="HR Ticket" back="/hr/tickets">
        {loadError ? (
          <Alert tone="danger" title="Could not load ticket">{loadError}</Alert>
        ) : (
          <EmptyState icon="ticket" title="Ticket not found" message="It may have been removed — go back to the ticket queue." />
        )}
      </Page>
    );
  }

  return (
    <Page eyebrow="HR Ticket" title={`Ticket #${ticket.id}`} back="/hr/tickets" actions={<IconButton icon="refresh" label="Reload ticket" onClick={reload} />}>
      {loadError && <Alert tone="danger" title="Could not refresh ticket">{loadError}</Alert>}
      <div className="grid-2 hr-ticket-detail-grid">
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
                <Button variant="outline" icon="time" loading={busy} onClick={handleInProgress}>
                  Move to In-Progress
                </Button>
                <Button variant="success" icon="checkmark" disabled={busy} onClick={() => setConfirmClose(true)}>
                  Resolve &amp; Close Ticket
                </Button>
              </div>
            )}
            {ticket.status === 'IN_PROGRESS' && (
              <Button variant="success" icon="checkmark" fullWidth disabled={busy} onClick={() => setConfirmClose(true)}>
                Resolve &amp; Close Ticket
              </Button>
            )}
            {isClosed && (
              <div className="resolved-box">
                <span>
                  <Icon name="checkmark-circle" size={16} /> Ticket is {ticket.status === 'REJECTED' ? 'Rejected' : 'Resolved'} &amp; Closed
                </span>
                <Button size="sm" variant="outline" icon="refresh" loading={busy} onClick={handleReopen}>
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
                onChange={(event) => setReplyText(event.target.value)}
                placeholder="Post an official note or reply..."
                aria-label="Reply to ticket"
              />
              <Button type="submit" loading={busy} disabled={!replyText.trim()}>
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
        loading={busy}
        onCancel={() => setConfirmClose(false)}
        onConfirm={handleResolve}
      />
    </Page>
  );
};

export default HRTicketDetailPage;
