// Sidebar navigation per role. Mirrors the mobile navigators: each mobile
// bottom tab (or Admin drawer entry) becomes a sidebar link; stack-only
// screens (detail pages, forms, profiles) are routes without a link.
export const NAV_BY_ROLE = {
  SUPER_ADMIN: {
    home: '/super-admin',
    profile: '/super-admin/profile',
    portal: 'Platform Console',
    items: [
      { to: '/super-admin', label: 'Dashboard', icon: 'grid', end: true },
      { to: '/super-admin/admins', label: 'Company Admins', icon: 'business' },
    ],
  },
  ADMIN: {
    home: '/admin',
    profile: '/admin/profile',
    portal: 'WMS Admin',
    items: [
      { to: '/admin', label: 'Executive Dashboard', icon: 'grid', end: true },
      { to: '/admin/company', label: 'Company & Geofence', icon: 'location' },
      { to: '/admin/employees', label: 'Employee Directory', icon: 'people' },
    ],
  },
  HR: {
    home: '/hr',
    profile: '/hr/profile',
    portal: 'HR & Payroll',
    items: [
      { to: '/hr', label: 'Dashboard', icon: 'grid', end: true },
      { to: '/hr/attendance', label: 'Attendance', icon: 'calendar' },
      { to: '/hr/payroll', label: 'Payroll', icon: 'cash' },
      { to: '/hr/tickets', label: 'Tickets', icon: 'ticket' },
    ],
  },
  MANAGER: {
    home: '/manager',
    profile: '/manager/profile',
    portal: 'Manager Portal',
    items: [
      { to: '/manager', label: 'Dashboard', icon: 'grid', end: true },
      { to: '/manager/attendance', label: 'My Attendance', icon: 'location' },
      { to: '/manager/team', label: 'Team & Leave', icon: 'people' },
      { to: '/manager/tasks', label: 'Tasks', icon: 'briefcase' },
      { to: '/manager/requirements', label: 'Requirements', icon: 'flag' },
    ],
  },
  EMPLOYEE: {
    home: '/employee',
    profile: '/employee/profile',
    portal: 'Employee Workspace',
    items: [
      { to: '/employee', label: 'Workspace', icon: 'grid', end: true },
      { to: '/employee/attendance', label: 'Attendance', icon: 'location' },
      { to: '/employee/salary', label: 'Salary', icon: 'wallet' },
      { to: '/employee/requests', label: 'Work & Requests', icon: 'briefcase' },
    ],
  },
  CLIENT: {
    home: '/client',
    profile: '/client/profile',
    portal: 'Client Portal',
    items: [
      { to: '/client', label: 'Dashboard', icon: 'grid', end: true },
      { to: '/client/milestones', label: 'Milestones', icon: 'flag' },
    ],
  },
};

export const navForRole = (role) => NAV_BY_ROLE[role] || NAV_BY_ROLE.EMPLOYEE;
