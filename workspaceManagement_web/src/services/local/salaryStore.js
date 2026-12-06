import { STORAGE_KEYS, getItem, setItem } from '../storage';

// Port of the mobile salaryService (@wms_salary_config): company-wide payroll
// policy plus per-employee overrides, edited by HR.
export const SEED_SALARY_CONFIG = {
  companyWide: { workingDaysPerPeriod: 22, deductionPerAbsentDay: 5000, baseSalaryDefault: 150000 },
  overrides: {},
};

export const loadSalaryConfig = () => {
  const stored = getItem(STORAGE_KEYS.SALARY_CONFIG, null);
  return {
    companyWide: { ...SEED_SALARY_CONFIG.companyWide, ...(stored?.companyWide || {}) },
    overrides: { ...(stored?.overrides || {}) },
  };
};

export const saveSalaryConfig = (config) => setItem(STORAGE_KEYS.SALARY_CONFIG, config);

export const updateCompanySalaryConfig = (payload) => {
  const config = loadSalaryConfig();
  config.companyWide = { ...config.companyWide, ...payload };
  return saveSalaryConfig(config);
};

export const updateEmployeeSalaryOverride = ({ userId, config: overrideConfig }) => {
  const config = loadSalaryConfig();
  config.overrides[userId] = { ...(config.overrides[userId] || config.companyWide), ...overrideConfig };
  return saveSalaryConfig(config);
};
