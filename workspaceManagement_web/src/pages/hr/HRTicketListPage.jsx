import { useState } from 'react';
import { Link } from 'react-router-dom';
import { loadTickets } from '../../services/local/ticketStore';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import { Chip, ChipGroup, EmptyState, Icon, IconButton, StatusBadge } from '../../components/ui';

// Web port of HRTicketListScreen: status tabs with counts and the ticket queue.
const HRTicketListPage = () => {
  const [tickets, setTickets] = useState(loadTickets);
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  const count = (status) => tickets.filter((t) => t.status === status).length;
  const tabs = [
    { id: 'ALL', label: 'All', count: tickets.length },
    { id: 'OPEN', label: 'Open', count: count('OPEN') },
    { id: 'IN_PROGRESS', label: 'Progress', count: count('IN_PROGRESS') },
    { id: 'RESOLVED', label: 'Resolved', count: count('RESOLVED') },
  ];
  const filtered = tickets.filter((t) => selectedStatus === 'ALL' || t.status === selectedStatus);

  return (
    <Page
      eyebrow="Human Resources"
      title="HR Support Ticket Queue"
      actions={<IconButton icon="refresh" label="Reload tickets" onClick={() => setTickets(loadTickets())} />}
    >
      <ChipGroup className="mb-12">
        {tabs.map((t) => (
          <Chip key={t.id} variant="tab" label={t.label} count={t.count} selected={selectedStatus === t.id} onClick={() => setSelectedStatus(t.id)} />
        ))}
      </ChipGroup>

      {filtered.length === 0 ? (
        <EmptyState icon="ticket" title="No tickets" message="No tickets found for this filter." />
      ) : (
        <ul className="log-grid">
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
