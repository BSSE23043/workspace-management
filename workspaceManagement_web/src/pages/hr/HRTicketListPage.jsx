import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchHrTickets } from '../../services/ticketApi';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Alert, Chip, ChipGroup, EmptyState, Icon, IconButton, Loader, StatusBadge } from '../../components/ui';

// Web port of HRTicketListScreen: status tabs with counts and the ticket queue.
const HRTicketListPage = () => {
  const { currentUser } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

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
      setLoadError(err.message || 'Could not load the HR ticket queue.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    reload();
  }, [reload]);

  const count = (status) => tickets.filter((t) => t.status === status).length;
  const tabs = [
    { id: 'ALL', label: 'All', count: tickets.length },
    { id: 'OPEN', label: 'Open', count: count('OPEN') },
    { id: 'IN_PROGRESS', label: 'Progress', count: count('IN_PROGRESS') },
    { id: 'RESOLVED', label: 'Resolved', count: count('RESOLVED') },
    { id: 'REJECTED', label: 'Rejected', count: count('REJECTED') },
  ];
  const filtered = tickets.filter((t) => selectedStatus === 'ALL' || t.status === selectedStatus);

  return (
    <Page
      eyebrow="Human Resources"
      title="HR Support Ticket Queue"
      actions={<IconButton icon="refresh" label="Reload tickets" onClick={reload} />}
    >
      {Boolean(loadError) && <Alert tone="danger" title="Could not load tickets">{loadError}</Alert>}
      <ChipGroup className="mb-12">
        {tabs.map((t) => (
          <Chip key={t.id} variant="tab" label={t.label} count={t.count} selected={selectedStatus === t.id} onClick={() => setSelectedStatus(t.id)} />
        ))}
      </ChipGroup>

      {loading ? (
        <Loader label="Loading HR tickets…" />
      ) : filtered.length === 0 ? (
        <EmptyState icon="ticket" title="No tickets" message="No tickets found for this filter." />
      ) : (
        <ul className="log-grid hr-ticket-grid">
          {filtered.map((t) => (
            <li key={t.id}>
              <Link to={`/hr/tickets/${encodeURIComponent(t.id)}`} className="ticket-card">
                <span className="ticket-top">
                  <span className="ticket-id">#{t.id}</span>
                  <StatusBadge status={t.status} />
                  <span className="ticket-date">{formatDate(t.date)}</span>
                </span>
                <span className="ticket-subject">{t.subject}</span>
                <span className="ticket-expl">{t.explanation}</span>
                <span className="ticket-user">
                  <Icon name="person" size={13} /> {t.userName}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
};

export default HRTicketListPage;
