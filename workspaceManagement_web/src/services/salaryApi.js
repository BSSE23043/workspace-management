import request, { enc } from './http';

// GET /api/salary?userEmail= -> { data: { companyWide, overrides } }
export const fetchSalaryConfig = async (userEmail) => {
  const payload = await request(`/salary?userEmail=${enc(userEmail)}`);
  return payload?.data || { companyWide: {}, overrides: {} };
};

export const saveCompanySalaryConfig = async (hrEmail, config) => {
  const payload = await request('/salary/company', {
    method: 'PUT',
    body: { hrEmail, ...config },
  });
  return payload?.data || { companyWide: {}, overrides: {} };
};

export const saveEmployeeSalaryOverride = async ({ hrEmail, userEmail, config }) => {
  const payload = await request(`/salary/employees/${enc(userEmail)}`, {
    method: 'PUT',
    body: { hrEmail, ...config },
  });
  return payload?.data || { companyWide: {}, overrides: {} };
};
