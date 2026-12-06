import request from './apiClient';

export const fetchSalaryConfigApi = async (userEmail) => {
  const payload = await request(`/salary?userEmail=${encodeURIComponent(userEmail)}`);
  return payload ? payload.data : null;
};

export const saveCompanySalaryConfigApi = async (hrEmail, config) => {
  const payload = await request('/salary/company', {
    method: 'PUT',
    body: { hrEmail, ...config },
  });
  return payload ? payload.data : null;
};

export const saveEmployeeSalaryOverrideApi = async ({ hrEmail, userEmail, config }) => {
  const payload = await request(`/salary/employees/${encodeURIComponent(userEmail)}`, {
    method: 'PUT',
    body: { hrEmail, ...config },
  });
  return payload ? payload.data : null;
};
