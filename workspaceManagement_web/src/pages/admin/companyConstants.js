// Working-day keys stored in companies.working_days (same keys as the mobile app).
export const ALL_DAYS = [
  { key: 'M', label: 'Mon' },
  { key: 'T1', label: 'Tue' },
  { key: 'W', label: 'Wed' },
  { key: 'T2', label: 'Thu' },
  { key: 'F', label: 'Fri' },
  { key: 'S1', label: 'Sat' },
  { key: 'S2', label: 'Sun' },
];

export const DAY_LABELS = Object.fromEntries(ALL_DAYS.map((d) => [d.key, d.label]));

// Roles a Company Admin can provision (EmployeeFormScreen SYSTEM_ROLES).
export const SYSTEM_ROLES = [
  { id: 'EMPLOYEE', label: 'Employee', desc: 'Can submit leave, punch attendance, view salary & work tasks' },
  { id: 'MANAGER', label: 'Manager', desc: 'Handles client requirements and task management' },
  { id: 'HR', label: 'HR Specialist', desc: 'Configures deduction rates, handles tickets & attendance overrides' },
  { id: 'CLIENT', label: 'Client Representative', desc: 'Tracks requirement milestones & sends broadcast clarifications' },
];

// Older seed rows store ['M','T','W','T','F'] (ambiguous T/S). Map them to the
// unique keys by order: first T → Tue, second T → Thu, first S → Sat, second S → Sun.
export const normalizeWorkingDays = (days) => {
  if (!Array.isArray(days)) return [];
  const seen = { T: 0, S: 0 };
  const out = days.map((d) => {
    if (d === 'T' || d === 'S') {
      seen[d] += 1;
      return `${d}${seen[d] > 1 ? 2 : 1}`;
    }
    return d;
  });
  return ALL_DAYS.map((d) => d.key).filter((k) => out.includes(k));
};
