import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchMyLeaves, submitLeaveRequest } from '../../services/leaveApi';
import { validateLeaveDates } from '../../utils/validation';
import { addDays, daysBetween, formatDate, todayStr } from '../../utils/dates';
import { Alert, Button, Card, InlineFeedback, Input, Loader, SectionTitle, StatusBadge, TextArea, useInlineFeedback } from '../../components/ui';

// Web port of MyLeaveRequestsScreen: leave form with overlap validation and
// the employee's submitted requests (stored in MySQL via /api/leaves).
const MyLeavesPanel = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(() => addDays(todayStr(), 1));
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      return;
    }
    try {
      setLeaves(await fetchMyLeaves(currentUser.email));
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not load your leave requests.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    reload();
  }, [reload]);

  const validation = validateLeaveDates(startDate, endDate, leaves);
  const daysCount = validation.valid ? daysBetween(startDate, endDate) + 1 : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!validation.valid) return;
    if (!reason.trim()) {
      showFeedback('danger', 'Validation Error', 'Please enter a reason for your leave request.');
      return;
    }
    setSubmitting(true);
    try {
      await submitLeaveRequest({ userEmail: currentUser.email, startDate, endDate, reason: reason.trim() });
      await reload();
      setReason('');
      setSubmitted(false);
      showFeedback(
        'success',
        'Leave Request Submitted',
        `Your request for ${daysCount} day${daysCount === 1 ? '' : 's'} has been forwarded to your reporting manager for review.`
      );
    } catch (err) {
      showFeedback('danger', 'Submission Failed', err.message || 'Could not submit your leave request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid-2 align-start">
      <Card title="Submit Leave Request" subtitle="Requests are verified against your existing leave dates">
        <InlineFeedback feedback={feedback} />
        <form onSubmit={handleSubmit} noValidate>
          <div className="grid-2">
            <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="End Date" type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          {submitted && !validation.valid ? (
            <p className="field-error mb-12">{validation.error}</p>
          ) : (
            validation.valid && (
              <p className="field-help mb-12">
                {daysCount} day{daysCount === 1 ? '' : 's'} • {formatDate(startDate)} → {formatDate(endDate)}
              </p>
            )
          )}
          <TextArea
            label="Reason & Handover Details"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe urgency and sprint task handover..."
          />
          <Button type="submit" fullWidth loading={submitting}>
            Submit Leave Request
          </Button>
        </form>
      </Card>

      <div>
        <SectionTitle>My Submitted Requests</SectionTitle>
        {loading ? (
          <Loader label="Loading your leave requests…" />
        ) : loadError ? (
          <Alert tone="danger" title="Could not load leave requests">{loadError}</Alert>
        ) : leaves.length === 0 ? (
          <Card>
            <p className="text-secondary">You have not submitted any leave requests yet.</p>
          </Card>
        ) : (
          <div className="stack">
            {leaves.map((req) => (
              <Card key={req.id}>
                <div className="log-top">
                  <div>
                    <strong>Leave Request</strong>
                    <p className="text-secondary">
                      {formatDate(req.startDate)} → {formatDate(req.endDate)} ({req.daysCount} day{req.daysCount === 1 ? '' : 's'})
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
                <p className="text-secondary mt-8">Reason: {req.reason}</p>
                {Boolean(req.managerReviewComment) && (
                  <div className="note-box mt-8">Manager Comment: {req.managerReviewComment}</div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyLeavesPanel;
