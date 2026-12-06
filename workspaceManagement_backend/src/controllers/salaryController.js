const HttpError = require('../utils/httpError');
const salaryService = require('../services/salaryService');

const normalizeEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '');

const getSalaryConfig = async (req, res) => {
  const email = normalizeEmail(req.query.userEmail);
  if (!email) throw new HttpError(400, 'userEmail query parameter is required');
  const user = await salaryService.findUserByEmail(email);
  if (!user) throw new HttpError(404, `No user found with email ${email}`);
  const data = await salaryService.loadSalaryConfig(user.company_id);
  res.json({ data });
};

const loadHr = async (rawEmail) => {
  const email = normalizeEmail(rawEmail);
  if (!email) throw new HttpError(400, 'hrEmail is required');
  const hr = await salaryService.findUserByEmail(email);
  if (!hr) throw new HttpError(404, `No user found with email ${email}`);
  if (!hr.is_active) throw new HttpError(403, 'This account is deactivated');
  if (hr.role !== 'HR') throw new HttpError(403, 'HR access is required');
  return hr;
};

const readSalaryConfig = (body) => {
  const baseSalary = Number(body?.baseSalary);
  const workingDaysPerPeriod = Number(
    body?.workingDaysPerPeriod ?? body?.expectedWorkingDays
  );
  const deductionPerAbsentDay = Number(body?.deductionPerAbsentDay);

  if (
    !Number.isFinite(baseSalary) ||
    baseSalary <= 0 ||
    !Number.isInteger(workingDaysPerPeriod) ||
    workingDaysPerPeriod < 1 ||
    workingDaysPerPeriod > 31 ||
    !Number.isFinite(deductionPerAbsentDay) ||
    deductionPerAbsentDay < 0
  ) {
    throw new HttpError(
      400,
      'Provide a positive base salary, 1-31 working days, and a non-negative absence deduction.'
    );
  }

  return { baseSalary, workingDaysPerPeriod, deductionPerAbsentDay };
};

const updateCompanySalaryConfig = async (req, res) => {
  const hr = await loadHr(req.body?.hrEmail);
  const config = readSalaryConfig(req.body);
  const data = await salaryService.saveSalaryConfig({
    companyId: hr.company_id,
    config,
  });
  res.json({ data });
};

const updateEmployeeSalaryOverride = async (req, res) => {
  const hr = await loadHr(req.body?.hrEmail);
  const userEmail = decodeURIComponent(req.params.userEmail || '')
    .trim()
    .toLowerCase();
  const employee = await salaryService.findUserByEmail(userEmail);
  if (!employee || employee.company_id !== hr.company_id) {
    throw new HttpError(404, 'Employee not found in this company');
  }
  if (!['EMPLOYEE', 'MANAGER'].includes(employee.role)) {
    throw new HttpError(400, 'Salary overrides are only available for employees and managers');
  }

  const config = readSalaryConfig(req.body);
  const data = await salaryService.saveSalaryConfig({
    companyId: hr.company_id,
    userEmail: employee.email,
    config,
  });
  res.json({ data });
};

module.exports = {
  getSalaryConfig,
  updateCompanySalaryConfig,
  updateEmployeeSalaryOverride,
};
