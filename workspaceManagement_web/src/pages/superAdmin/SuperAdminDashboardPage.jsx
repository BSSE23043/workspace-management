import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchPlatformStats } from '../../services/superAdminApi';
import { Page } from '../../components/layout/AppShell';
import { Alert, Card, Icon, SectionTitle, StatCard, StatGrid } from '../../components/ui';

// Web port of SuperAdminDashboardScreen: welcome card, platform snapshot
// (GET /api/super-admin/stats), onboarding steps and a module shortcut.
const STEPS = [
  'A company contacts us to subscribe to WMS.',
  'You create a Company Admin account (email + password) from the "Company Admins" page.',
  'That Admin logs in and manages their own employees, attendance, payroll, tasks and clients.',
];

const SuperAdminDashboardPage = () => {
  const { currentUser } = useAuth();
  const [stats, setStats] = useState({ adminCount: 0, companyCount: 0 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPlatformStats()
      .then((s) => active && setStats({ adminCount: Number(s.adminCount || 0), companyCount: Number(s.companyCount || 0) }))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <Page eyebrow="Super Admin Portal" title="Platform Overview">
      <Card className="welcome-card">
        <span className="welcome-icon">
          <Icon name="shield-checkmark" size={24} />
        </span>
        <div>
          <h2>Welcome, {currentUser?.name}</h2>
          <p className="text-secondary">
            You manage the WMS platform itself. Companies register with us, and you provision a Company Admin
            account for each of them. Company Admins then manage their own HR, Managers, Employees and Clients
            inside their own portal.
          </p>
        </div>
      </Card>

      {error && <Alert tone="danger" title="Could not load platform statistics">{error}</Alert>}

      <SectionTitle>Platform Snapshot</SectionTitle>
      <StatGrid>
        <StatCard label="Company Admins" value={loading ? '…' : stats.adminCount} icon="people" />
        <StatCard label="Registered Companies" value={loading ? '…' : stats.companyCount} icon="business" tone="info" />
      </StatGrid>

      <div className="grid-2">
        <Card title="How Company Onboarding Works">
          <ol className="steps">
            {STEPS.map((text, i) => (
              <li key={text}>
                <span className="step-badge">{i + 1}</span>
                <span className="text-secondary">{text}</span>
              </li>
            ))}
          </ol>
        </Card>

        <div>
          <SectionTitle>Administrative Modules</SectionTitle>
          <Link to="/super-admin/admins" className="module-card">
            <span className="module-icon">
              <Icon name="people" size={20} />
            </span>
            <span>
              <span className="module-title">Company Admins</span>
              <span className="module-desc">Add or remove Company Admin accounts</span>
            </span>
            <Icon name="chevron-forward" size={18} className="text-muted" />
          </Link>
        </div>
      </div>
    </Page>
  );
};

export default SuperAdminDashboardPage;
