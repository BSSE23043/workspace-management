// Role permissions & palettes — same values as the mobile app's
// utils/permissions.js + hooks/useTheme.js so both clients look alike.
export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  HR: 'HR',
  MANAGER: 'MANAGER',
  EMPLOYEE: 'EMPLOYEE',
  CLIENT: 'CLIENT',
};

export const ROLE_THEMES = {
  SUPER_ADMIN: { primary: '#0F172A', secondary: '#020617', light: '#F1F5F9', badge: '#E2E8F0', text: '#0F172A', roleLabel: 'Super Admin (Platform Owner)' },
  ADMIN: { primary: '#1E293B', secondary: '#0F172A', light: '#F1F5F9', badge: '#E2E8F0', text: '#0F172A', roleLabel: 'Company Administrator' },
  HR: { primary: '#0F766E', secondary: '#115E59', light: '#F0FDFA', badge: '#CCFBF1', text: '#134E4A', roleLabel: 'HR & Payroll Specialist' },
  MANAGER: { primary: '#1D4ED8', secondary: '#1E40AF', light: '#EFF6FF', badge: '#DBEAFE', text: '#1E3A8A', roleLabel: 'Engineering Manager' },
  EMPLOYEE: { primary: '#4338CA', secondary: '#3730A3', light: '#EEF2FF', badge: '#E0E7FF', text: '#312E81', roleLabel: 'Employee' },
  CLIENT: { primary: '#92400E', secondary: '#78350F', light: '#FFFBEB', badge: '#FEF3C7', text: '#451A03', roleLabel: 'Client Representative' },
};

// Light/dark surface colours (identical to the mobile getRolePalette()).
export const getRolePalette = (isDark, role = ROLES.EMPLOYEE) => ({
  ...(ROLE_THEMES[role] || ROLE_THEMES.EMPLOYEE),
  isDark,
  background: isDark ? '#0B0F17' : '#F8FAFC',
  surface: isDark ? '#151D2A' : '#FFFFFF',
  card: isDark ? '#1E293B' : '#FFFFFF',
  cardBorder: isDark ? '#334155' : '#E2E8F0',
  textPrimary: isDark ? '#F8FAFC' : '#0F172A',
  textSecondary: isDark ? '#94A3B8' : '#64748B',
  textMuted: isDark ? '#64748B' : '#94A3B8',
  divider: isDark ? '#334155' : '#F1F5F9',
  inputBackground: isDark ? '#0F172A' : '#F8FAFC',
  inputBorder: isDark ? '#334155' : '#CBD5E1',
});

export const canManageCompanyAdmins = (role) => role === ROLES.SUPER_ADMIN;
export const canEditUserAccounts = (role) => role === ROLES.ADMIN;
export const canEditOwnProfileFields = (role) => role === ROLES.ADMIN;
export const canCreateRequirements = (role) => role === ROLES.MANAGER || role === ROLES.ADMIN;
export const canCreateTasks = (role) => role === ROLES.MANAGER || role === ROLES.ADMIN;
export const canOverrideAttendance = (role) => role === ROLES.HR || role === ROLES.ADMIN;
export const canApproveLeaves = (role) => role === ROLES.MANAGER || role === ROLES.ADMIN;
export const canConfigureSalary = (role) => role === ROLES.HR || role === ROLES.ADMIN;
