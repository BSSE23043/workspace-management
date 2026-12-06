import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { ROLE_THEMES } from '../../theme/roles';
import { navForRole } from '../../navigation/navConfig';
import { Avatar, Icon, IconButton } from '../ui';

// Authenticated page frame: role-coloured sidebar (replaces the mobile bottom
// tabs / Admin drawer) + top bar with theme toggle and profile avatar
// (the mobile HeaderBar's avatar -> profile shortcut).
export const AppShell = ({ user, onLogout, children }) => {
  const { isDark, toggleTheme, setRole } = useTheme();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const role = user?.role || 'EMPLOYEE';
  const nav = navForRole(role);

  useEffect(() => setRole(role), [role, setRole]);
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className={`shell ${menuOpen ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <Link to={nav.home} className="brand">
          <span className="brand-logo" aria-hidden="true">
            <span /><span /><span /><span />
          </span>
          <span>
            <span className="brand-name">WMS</span>
            <span className="brand-portal">{nav.portal}</span>
          </span>
        </Link>

        <nav className="nav">
          {nav.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon name={item.icon} size={15} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link to={nav.profile} className="user-card">
            <Avatar name={user?.name} src={user?.avatarCustomUri} size={34} />
            <span className="user-meta">
              <span className="user-name">{user?.name || 'Signed in'}</span>
              <span className="user-role">{ROLE_THEMES[role]?.roleLabel}</span>
            </span>
          </Link>
          <button type="button" className="nav-link nav-logout" onClick={onLogout}>
            <Icon name="log-out" size={15} />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      <button
        type="button"
        className="sidebar-backdrop"
        aria-label="Close menu"
        tabIndex={menuOpen ? 0 : -1}
        onClick={() => setMenuOpen(false)}
      />

      <div className="main">
        <header className="topbar">
          <IconButton
            icon="menu"
            label="Open menu"
            className="menu-toggle"
            onClick={() => setMenuOpen(true)}
          />
          <div className="topbar-role">
            <span className="role-dot" aria-hidden="true" />
            {user?.companyName || ROLE_THEMES[role]?.roleLabel}
          </div>
          <div className="topbar-actions">
            <IconButton
              icon={isDark ? 'sun' : 'moon'}
              label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            />
            <Link to={nav.profile} className="topbar-avatar" aria-label="View profile">
              <Avatar name={user?.name} src={user?.avatarCustomUri} size={32} />
            </Link>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
};

// Page header inside the content area (title + subtitle + right actions),
// the web equivalent of each mobile screen's HeaderBar title.
export const Page = ({ title, subtitle, eyebrow, actions, back, children }) => (
  <div className="page">
    <div className="page-header">
      <div>
        {back && (
          <Link to={back} className="back-link">
            <Icon name="arrow-back" size={13} /> Back
          </Link>
        )}
        {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
    {children}
  </div>
);

export default AppShell;
