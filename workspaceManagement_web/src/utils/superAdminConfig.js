// Hardcoded Super Admin (platform owner) — same account as the mobile app's
// utils/superAdminConfig.js. Never stored in MySQL; login is checked client-side.
// (Plaintext credentials are acceptable for this course project only.)
export const SUPER_ADMIN_EMAIL = 'superadmin@wms.com';
export const SUPER_ADMIN_PASSWORD = 'SuperAdmin@123';

export const SUPER_ADMIN_USER = {
  id: 'SUP-001',
  name: 'WMS Platform Owner',
  email: SUPER_ADMIN_EMAIL,
  role: 'SUPER_ADMIN',
  title: 'Super Admin (Platform Owner)',
  location: 'WMS Head Office',
  phone: '+92 300 0000001',
  department: 'Platform Management',
  isActive: true,
  reportsTo: null,
};

export const isSuperAdminEmail = (email) =>
  Boolean(email) && email.toLowerCase().trim() === SUPER_ADMIN_EMAIL;
