import request, { enc } from './http';

export const fetchPlatformStats = () => request('/super-admin/stats');

export const fetchCompanyAdmins = async () => {
  const data = await request('/super-admin/admins');
  return data?.admins || [];
};

export const createCompanyAdmin = ({ companyName, adminName, email, password }) =>
  request('/super-admin/admins', {
    method: 'POST',
    body: { companyName, adminName, email, password },
  });

export const deleteCompanyAdmin = (email) =>
  request(`/super-admin/admins/${enc(email)}`, { method: 'DELETE' });
