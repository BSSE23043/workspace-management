import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { timeAgo } from '../../utils/timeAgo';
import { Page } from '../../components/layout/AppShell';
import { Alert, Card, Icon, Loader, ProgressBar, SectionTitle, StatCard, StatGrid } from '../../components/ui';
import useClientRequirements from './useClientRequirements';

// Web port of ClientDashboardScreen: deliverable counters (all derived from
// the client's own requirements), the review-only notice and the latest
// broadcast for each requirement. Clients never create requirements.
const ClientDashboardPage = () => {
  const { currentUser } = useAuth();
  const { requirements, loading, error } = useClientRequirements();

  if (loading) {
    return (
      <Page eyebrow="Client Portal" title="Client Executive Dashboard">
        <Loader label="Loading your deliverables…" />
      </Page>
    );
  }

  const count = (state) => requirements.filter((r) => r.lifecycleState === state).length;

  return (
    <Page eyebrow="Client Portal" title="Client Executive Dashboard" subtitle="Enterprise Partner Deliverable Tracker & Progress Hub">
      <h2 className="welcome-line">Welcome, {currentUser?.name || 'Client'} Team</h2>
      {Boolean(error) && <Alert tone="danger" title="Could not load requirements">{error}</Alert>}

      <SectionTitle>Contract Deliverables Status</SectionTitle>
      <StatGrid>
        <StatCard label="Total Requirements" value={requirements.length} icon="flag" />
        <StatCard label="In Progress" value={count('IN_PROGRESS')} icon="time" tone="info" />
        <StatCard label="Awaiting Your Input" value={count('AWAITING_CLIENT')} icon="chatbubble-ellipses" tone="warning" />
        <StatCard label="Completed" value={count('COMPLETED')} icon="checkmark-done" tone="success" />
      </StatGrid>

      <div className="note-box mt-8 mb-12">
        <Icon name="shield-checkmark" size={14} /> Review-Only Mode: all project requirements are officially scoped and provisioned by
        Engineering Management.
      </div>

      <SectionTitle>Recent Milestone Broadcasts</SectionTitle>
      {requirements.length === 0 ? (
        <Card>
          <p className="text-secondary">
            No requirements have been scoped to your organization yet. Engineering Management will publish them here as soon as they
            are created.
          </p>
        </Card>
      ) : (
        <div className="grid-2">
          {requirements.map((req) => {
            const latest = req.broadcasts?.[0];
            return (
              <Link key={req.id} to={`/client/milestones?req=${encodeURIComponent(req.id)}`} className="card card-link">
                <span className="card-link-head">
                  <span>
                    <span className="ticket-id">{req.code}</span> {req.title}
                  </span>
                  <span className="tone-text-success">{req.progressPercent}%</span>
                </span>
                <ProgressBar value={req.progressPercent} />
                <span className="text-secondary">{latest?.content || 'Milestone progress is monitored by engineering managers.'}</span>
                <span className="card-link-head">
                  <span className="list-item-sub">
                    {latest?.author || 'Engineering Management'}
                    {latest?.createdAt ? ` • ${timeAgo(latest.createdAt)}` : ''}
                  </span>
                  <span className="list-item-sub">View Milestones →</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </Page>
  );
};

export default ClientDashboardPage;
