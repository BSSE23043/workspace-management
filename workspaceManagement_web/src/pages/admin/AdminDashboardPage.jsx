import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchCompanyProfile, fetchCompanyUsers } from '../../services/adminApi';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, Icon, Loader, SectionTitle, StatCard, StatGrid } from '../../components/ui';
import { DAY_LABELS, normalizeWorkingDays } from './companyConstants';

// Web port of AdminDashboardScreen: organisation card (or a setup prompt for a
// fresh Company Admin), live workforce snapshot and module shortcuts.
const SHORTCUTS = [
  {
    to: '/admin/company',
    title: 'Company Profile & Geofence Policy',
    subtitle: 'Perimeter coordinates, geofence radius & shift rules',
    icon: 'business',
  },
  {
    to: '/admin/employees',
    title: 'Employee Directory & Role Filter',
    subtitle: 'Role filters, active toggles & edit user',
    icon: 'people',
  },
];

const AdminDashboardPage = () => {
  const { currentUser } = useAuth();
  const companyId = currentUser?.companyId;
  const [company, setCompany] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    let alive = true;
    Promise.all([fetchCompanyProfile(companyId), fetchCompanyUsers(companyId)])
      .then(([profile, list]) => {
        if (!alive) return;
        setCompany(profile || {});
        setUsers(list);
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [companyId]);

  const snapshot = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.isActive !== false).length;
    return { total, active, deactivated: total - active };
  }, [users]);

  return (
    <Page eyebrow="Company Admin Portal" title="Admin Executive Dashboard" subtitle={currentUser?.companyName || undefined}>
      {loading ? (
        <Loader label="Loading company overview…" />
      ) : (
        <>
          {Boolean(error) && <Alert tone="danger" title="Could not load dashboard data">{error}</Alert>}

          {company?.name ? (
            <Card className="org-card">
              <h2 className="org-name">{company.name}</h2>
              {Boolean(company.enterpriseId) && <p className="text-secondary">Enterprise ID: {company.enterpriseId}</p>}
              <div className="org-details">
                {Boolean(company.mainCampus) && (
                  <span>
                    <Icon name="location" size={15} /> {company.mainCampus}
                  </span>
                )}
                <span>
                  <Icon name="calendar" size={15} /> Shift Days:{' '}
                  {normalizeWorkingDays(company.workingDays).map((d) => DAY_LABELS[d] || d).join(' - ') || '—'}
                </span>
                {Boolean(company.timezone) && (
                  <span>
                    <Icon name="time" size={15} /> {company.timezone}
                  </span>
                )}
              </div>
              <div className="org-footer">
                <Icon name="refresh" size={13} /> Geofence Center: Lat {company.latitude}, Lon {company.longitude} • Radius{' '}
                {company.geofenceRadiusMeters} m
              </div>
            </Card>
          ) : (
            <Card className="setup-card">
              <span className="welcome-icon">
                <Icon name="business" size={26} />
              </span>
              <h2>Set Up Your Company Profile</h2>
              <p className="text-secondary">
                Your company details are not configured yet. Open the Company Profile module to enter your company name,
                campus location, geofence perimeter and payroll policy.
              </p>
              <Link to="/admin/company">
                <Button size="lg" icon="business">
                  Configure Company Profile
                </Button>
              </Link>
            </Card>
          )}

          <SectionTitle>Workforce Snapshot</SectionTitle>
          <StatGrid>
            <StatCard label="Total Headcount" value={snapshot.total} icon="people" />
            <StatCard label="Active Users" value={snapshot.active} icon="checkmark" tone="success" />
            <StatCard label="Deactivated" value={snapshot.deactivated} icon="close" tone="danger" />
          </StatGrid>

          <SectionTitle>Administrative Modules &amp; Shortcuts</SectionTitle>
          <div className="grid-2">
            {SHORTCUTS.map((sc) => (
              <Link key={sc.to} to={sc.to} className="module-card">
                <span className="module-icon">
                  <Icon name={sc.icon} size={20} />
                </span>
                <span>
                  <span className="module-title">{sc.title}</span>
                  <span className="module-desc">{sc.subtitle}</span>
                </span>
                <Icon name="chevron-forward" size={18} />
              </Link>
            ))}
          </div>
        </>
      )}
    </Page>
  );
};

export default AdminDashboardPage;
