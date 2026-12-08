import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchCompanyUsers, toggleCompanyUserStatus } from '../../services/adminApi';
import { ROLE_THEMES } from '../../theme/roles';
import { Page } from '../../components/layout/AppShell';
import { Alert, Avatar, Button, Chip, ChipGroup, EmptyState, Icon, IconButton, InlineFeedback, Loader, useInlineFeedback } from '../../components/ui';

// Web port of EmployeeDirectoryScreen: search, role filter chips with counts,
// A-Z sort, users grouped by role (SectionList → sections) and an inline
// active/deactivated switch that persists to MySQL.
const ROLE_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'EMPLOYEE', label: 'Employee' },
  { id: 'MANAGER', label: 'Manager' },
  { id: 'HR', label: 'HR' },
  { id: 'CLIENT', label: 'Client' },
];

const EmployeeDirectoryPage = () => {
  const { currentUser, avatarFor } = useAuth();
  const location = useLocation();
  const { feedback, showFeedback } = useInlineFeedback();
  const navigate = useNavigate();
  const companyId = currentUser?.companyId;

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [sortAsc, setSortAsc] = useState(true);
  const [toggling, setToggling] = useState('');

  useEffect(() => {
    if (location.state?.feedback) {
      showFeedback(location.state.feedback.tone, location.state.feedback.title, location.state.feedback.message);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, showFeedback]);

  const loadUsers = useCallback(async () => {
    if (!companyId) return;
    try {
      const list = await fetchCompanyUsers(companyId);
      setUsers(list.filter((u) => u.role !== 'ADMIN'));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [companyId]);

  useEffect(() => {
    loadUsers().finally(() => setLoading(false));
  }, [loadUsers]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadUsers();
    setRefreshing(false);
  };

  const handleToggleActive = async (user) => {
    const nextStatus = user.isActive === false;
    setToggling(user.email);
    try {
      const updated = await toggleCompanyUserStatus(user.email, nextStatus);
      setUsers((prev) => prev.map((u) => (u.email === user.email ? { ...u, ...updated } : u)));
      showFeedback('info', nextStatus ? 'Account Activated' : 'Account Deactivated', `${user.name} ${nextStatus ? 'can log in again' : 'can no longer log in'}.`);
    } catch (err) {
      showFeedback('danger', 'Status Not Changed', err.message);
    } finally {
      setToggling('');
    }
  };

  const sections = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const filtered = users
      .filter((u) => {
        const matchesRole = selectedRole === 'ALL' || u.role === selectedRole;
        const matchesSearch = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
        return matchesRole && matchesSearch;
      })
      .sort((a, b) => (sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));

    const roleMap = {};
    filtered.forEach((u) => {
      const key = u.role || 'OTHER';
      (roleMap[key] = roleMap[key] || []).push(u);
    });
    return Object.keys(roleMap).map((key) => ({ role: key, title: `ROLE: ${key} (${roleMap[key].length})`, data: roleMap[key] }));
  }, [users, selectedRole, searchQuery, sortAsc]);

  return (
    <Page
      eyebrow="Company Admin Portal"
      title="Employee Directory & Role Filter"
      back="/admin"
      actions={
        <>
          <IconButton icon="refresh" label="Refresh directory" onClick={handleRefresh} disabled={refreshing} />
          <Link to="/admin/employees/new">
            <Button icon="add">Add User</Button>
          </Link>
        </>
      }
    >
      <InlineFeedback feedback={feedback} />
      <div className="search-box">
        <Icon name="search" size={16} />
        <input
          className="input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search employees by name or email..."
          aria-label="Search employees"
        />
        {Boolean(searchQuery) && <IconButton icon="close" label="Clear search" size={14} onClick={() => setSearchQuery('')} />}
      </div>

      <div className="filter-bar">
        <ChipGroup>
          {ROLE_FILTERS.map((f) => (
            <Chip
              key={f.id}
              label={f.label}
              count={f.id === 'ALL' ? users.length : users.filter((u) => u.role === f.id).length}
              selected={selectedRole === f.id}
              onClick={() => setSelectedRole(f.id)}
            />
          ))}
        </ChipGroup>
        <Chip label={`Sort: ${sortAsc ? 'A-Z' : 'Z-A'}`} onClick={() => setSortAsc((s) => !s)} />
      </div>

      {Boolean(error) && <Alert tone="danger" title="Could not load the directory">{error}</Alert>}

      {loading ? (
        <Loader label="Loading directory…" />
      ) : sections.length === 0 ? (
        <EmptyState icon="search" title="No users found" message="No users found matching your criteria." />
      ) : (
        sections.map((section) => (
          <section key={section.role} className="dir-section">
            <h3 className="dir-section-title">{section.title}</h3>
            <ul className="dir-list">
              {section.data.map((u) => {
                const roleTheme = ROLE_THEMES[u.role] || ROLE_THEMES.EMPLOYEE;
                const isActive = u.isActive !== false;
                return (
                  <li key={u.email} className={`dir-card ${isActive ? '' : 'is-inactive'}`}>
                    <button
                      type="button"
                      className="dir-card-main"
                      onClick={() => navigate(`/admin/employees/${encodeURIComponent(u.email)}`)}
                    >
                      <Avatar name={u.name} src={avatarFor(u.email)} size={44} />
                      <span className="dir-card-info">
                        <span className="dir-name-row">
                          <span className="list-item-title">{u.name}</span>
                          <span className="role-pill" style={{ background: roleTheme.primary }}>
                            {u.role}
                          </span>
                        </span>
                        <span className="list-item-sub">{u.email}</span>
                        <span className="list-item-sub">
                          {u.title}
                          {Boolean(u.reportsTo) && <span className="reports-to"> • Reports to: {u.reportsTo}</span>}
                        </span>
                      </span>
                    </button>
                    <label className="dir-switch">
                      <span className={isActive ? 'text-success' : 'text-danger'}>{isActive ? 'Active' : 'Deact'}</span>
                      <input
                        type="checkbox"
                        role="switch"
                        className="switch-input"
                        checked={isActive}
                        disabled={toggling === u.email}
                        onChange={() => handleToggleActive(u)}
                        aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${u.name}`}
                      />
                      <span className="switch-track" aria-hidden="true" />
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </Page>
  );
};

export default EmployeeDirectoryPage;
