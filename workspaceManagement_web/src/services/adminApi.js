import request, { enc } from './http';

// Company profile (MySQL `companies` + `salary_configs`)
export const fetchCompanyProfile = async (companyId) => {
  const data = await request(`/admin/company/${enc(companyId)}`);
  return data?.company || null;
};

export const saveCompanyProfile = async (companyId, payload) => {
  const data = await request(`/admin/company/${enc(companyId)}`, {
    method: 'PUT',
    body: payload,
  });
  return data?.company || null;
};

// Company users (MySQL `users`)
export const fetchCompanyUsers = async (companyId) => {
  const data = await request(`/admin/users?companyId=${enc(companyId)}`);
  return data?.users || [];
};

export const createCompanyUser = async (payload) => {
  const data = await request('/admin/users', { method: 'POST', body: payload });
  return data?.user;
};

export const updateCompanyUser = async (email, payload) => {
  const data = await request(`/admin/users/${enc(email)}`, {
    method: 'PUT',
    body: payload,
  });
  return data?.user;
};

export const toggleCompanyUserStatus = async (email, isActive) => {
  const data = await request(`/admin/users/${enc(email)}/status`, {
    method: 'PATCH',
    body: { isActive },
  });
  return data?.user;
};
