import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { submitClarificationReply } from '../../services/requirementApi';
import { formatDate } from '../../utils/dates';
import { timeAgo } from '../../utils/timeAgo';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, Chip, ChipGroup, EmptyState, Icon, InlineFeedback, Loader, ProgressBar, SectionTitle, StatusBadge, useInlineFeedback } from '../../components/ui';
import useClientRequirements from './useClientRequirements';

// Web port of MyRequirementsScreen: filter tabs, the featured requirement
// (SLA, milestone checklist, management broadcasts, clarification replies)
// and the client's other requirements. The selected one lives in ?req=.
const FILTERS = [
  { id: 'ALL', label: 'All', match: () => true },
  { id: 'IN_PROGRESS', label: 'In Progress', match: (r) => r.lifecycleState !== 'COMPLETED' },
  { id: 'COMPLETED', label: 'Completed', match: (r) => r.lifecycleState === 'COMPLETED' },
];

const ClientMilestonesPage = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const [params, setParams] = useSearchParams();
  const { requirements, setRequirements, loading, error, reload } = useClientRequirements();
  const [filter, setFilter] = useState('ALL');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  if (loading) {
    return (
      <Page eyebrow="Client Portal" title="Requirements & Milestones">
        <Loader label="Loading requirements…" />
      </Page>
    );
  }

  const visible = requirements.filter(FILTERS.find((f) => f.id === filter).match);
  const featured = visible.find((r) => String(r.id) === params.get('req')) || visible[0] || null;
  const others = visible.filter((r) => r.id !== featured?.id);

  const select = (id) => {
    setParams({ req: id }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!reply.trim() || !featured) return;
    setSending(true);
    try {
      const updated = await submitClarificationReply({ reqId: featured.id, authorEmail: currentUser?.email, message: reply.trim() });
      if (updated?.id) setRequirements((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      else await reload();
      setReply('');
      showFeedback('success', 'Clarification Sent', 'Your reply has been dispatched to the engineering manager.');
    } catch (err) {
      showFeedback('danger', 'Reply Not Sent', err.message || 'Could not send your reply. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Page eyebrow="Client Portal" title="Requirements & Milestones" subtitle={`${currentUser?.name || 'Client'} Deliverables`}>
      <InlineFeedback feedback={feedback} />
      {Boolean(error) && <Alert tone="danger" title="Could not load requirements">{error}</Alert>}
      <ChipGroup className="mb-12">
        {FILTERS.map((f) => (
          <Chip
            key={f.id}
            variant="tab"
            label={f.label}
            count={requirements.filter(f.match).length}
            selected={filter === f.id}
            onClick={() => setFilter(f.id)}
          />
        ))}
      </ChipGroup>

      {!featured ? (
        <EmptyState
          icon="flag"
          title={requirements.length === 0 ? 'No requirements yet' : 'Nothing in this filter'}
          message={
            requirements.length === 0
              ? 'No requirements have been scoped to your organization yet. Engineering Management will publish them here as soon as they are created.'
              : 'Try another filter tab.'
          }
        />
      ) : (
        <div className="grid-2 align-start">
          <div className="stack">
            <Card>
              <div className="ticket-top mb-12">
                <span className="ticket-id">{featured.code}</span>
                <StatusBadge status={featured.lifecycleState} />
              </div>
              <h2 className="org-name">{featured.title}</h2>
              <p className="ticket-user mt-8">
                <Icon name="calendar" size={13} /> Contractual Delivery SLA: {formatDate(featured.contractDeadline)}
              </p>
              <span className="field-label mt-8">
                Milestone Progress: {featured.progressPercent}% ({featured.completedMilestones} of {featured.totalMilestones} Completed)
              </span>
              <ProgressBar value={featured.progressPercent} />
            </Card>

            <Card title="Verified Milestones Checklist">
              {(featured.milestones || []).length === 0 ? (
                <p className="text-secondary">No milestones defined yet.</p>
              ) : (
                <ul className="milestone-list is-readonly">
                  {featured.milestones.map((m) => (
                    <li key={m.id} className={m.isCompleted ? 'is-done' : ''}>
                      <Icon name={m.isCompleted ? 'checkmark-circle' : 'time'} size={15} className={m.isCompleted ? 'tone-text-success' : 'text-muted'} />
                      <span>{m.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="stack">
            <Card title="Official Broadcasts From Engineering Management">
              {(featured.broadcasts || []).length === 0 ? (
                <p className="text-secondary">No broadcasts yet. Updates Engineering Management publishes for this requirement will appear here.</p>
              ) : (
                <ol className="timeline">
                  {featured.broadcasts.map((b) => (
                    <li key={b.id} className="timeline-item">
                      <div className="timeline-head">
                        <strong>{b.author}</strong>
                        <span>{timeAgo(b.createdAt) || b.time}</span>
                      </div>
                      <p>{b.content}</p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <Card title="Reply to Management Clarification">
              {(featured.clarificationReplies || []).length > 0 && (
                <ol className="timeline">
                  {featured.clarificationReplies.map((cr) => (
                    <li key={cr.id} className="timeline-item timeline-client">
                      <div className="timeline-head">
                        <strong>{cr.author}</strong>
                        <span>{timeAgo(cr.createdAt) || cr.time}</span>
                      </div>
                      <p>{cr.content}</p>
                    </li>
                  ))}
                </ol>
              )}
              <form className="reply-row" onSubmit={handleSend}>
                <input
                  className="input"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Type your response to engineering..."
                  aria-label="Reply to engineering"
                />
                <Button type="submit" loading={sending} disabled={!reply.trim()}>
                  Send
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {others.length > 0 && (
        <>
          <SectionTitle>Other Requirements &amp; Modules</SectionTitle>
          <ul className="queue-list">
            {others.map((r) => (
              <li key={r.id}>
                <button type="button" className="ticket-card task-pick" onClick={() => select(r.id)}>
                  <span className="ticket-top">
                    <span className="ticket-id">{r.code}</span>
                    <StatusBadge status={r.lifecycleState} />
                    <span className="ticket-date">Due: {formatDate(r.contractDeadline)}</span>
                  </span>
                  <span className="ticket-subject">{r.title}</span>
                  <span className="ticket-user">
                    {r.progressPercent}% Completed • {r.completedMilestones} of {r.totalMilestones} Milestones • View details →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  );
};

export default ClientMilestonesPage;
