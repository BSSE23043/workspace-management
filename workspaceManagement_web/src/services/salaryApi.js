import request, { enc } from './http';

// GET /api/salary?userEmail= -> { data: { companyWide, overrides } }
export const fetchSalaryConfig = async (userEmail) => {
  const payload = await request(`/salary?userEmail=${enc(userEmail)}`);
  return payload?.data || { companyWide: {}, overrides: {} };
};
