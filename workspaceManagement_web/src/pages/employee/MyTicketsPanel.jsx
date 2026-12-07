import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { createHrTicket, fetchMyTickets } from '../../services/ticketApi';
import { formatDate, todayStr } from '../../utils/dates';
import { Alert, Button, Card, InlineFeedback, Input, Loader, SectionTitle, StatusBadge, TextArea, useInlineFeedback } from '../../components/ui';

// Web port of MyHRTicketsScreen: subject / body / event-date form and the
// employee's ticket history (stored in MySQL via /api/tickets).
const MyTicketsPanel = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [subject, setSubject] = useState('');
  const [explanation, setExplanation] = useState('');
  const [eventDate, setEventDate] = useState(todayStr);
  const [submitting, setSubmitting] = useState(false);

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      return;
    }
    try {
      setTickets(await fetchMyTickets(currentUser.email));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not load your tickets.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !explanation.trim()) {
      showFeedback('danger', 'Validation Error', 'Subject and body are required.');
      return;
    }
    if (!eventDate) {
      showFeedback('danger', 'Validation Error', 'Pick the date of the event you are reporting.');
      return;
    }
    setSubmitting(true);
    try {
      await createHrTicket({
        userEmail: currentUser.email,
        subject: subject.trim(),
        description: explanation.trim(),
        eventDate,
      });
      await reload();
      setSubject('');
      setExplanation('');
      showFeedback('success', 'HR Ticket Submitted', 'Your ticket has been placed into the HR Operations Queue.');
    } catch (err) {
      showFeedback('danger', 'Submission Failed', err.message || 'Could not submit your ticket. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid-2 align-start">
      <Card title="Open an HR Ticket" subtitle="Missed punch, payroll discrepancy or any other HR inquiry">
        <InlineFeedback feedback={feedback} />
        <form onSubmit={handleSubmit} noValidate>
          <Input label="Ticket Subject" value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Forgot to check out" />
          <TextArea
            label="Ticket Body"
            rows={3}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Describe the event you want to report..."
          />
          <Input label="Event Date" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          <Button type="submit" fullWidth loading={submitting}>
            Submit HR Ticket
          </Button>
        </form>
      </Card>

      <div>
        <SectionTitle>Ticket History &amp; Logs</SectionTitle>
        {loading ? (
          <Loader label="Loading tickets…" />
        ) : loadError ? (
          <Alert tone="danger" title="Could not load tickets">{loadError}</Alert>
        ) : tickets.length === 0 ? (
          <Card>
            <p className="text-secondary">No tickets submitted yet — new tickets will appear here.</p>
          </Card>
        ) : (
          <ul className="queue-list">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link to={`/employee/tickets/${encodeURIComponent(t.id)}`} className="ticket-card">
                  <span className="ticket-top">
                    <span className="ticket-id">#{t.id}</span>
                    <StatusBadge status={t.status} />
                    <span className="ticket-date">{formatDate(t.date)}</span>
                  </span>
                  <span className="ticket-subject">{t.subject}</span>
                  <span className="ticket-expl">{t.explanation}</span>
                  <span className="ticket-user">
                    {(t.timeline || []).length} message{(t.timeline || []).length === 1 ? '' : 's'} • View discussion →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default MyTicketsPanel;
