import { STORAGE_KEYS, getItem, setItem } from '../storage';

// Port of the mobile requirementService (@wms_requirements): the manager's
// client requirements, milestones and broadcasts.
export const loadRequirements = () => {
  const stored = getItem(STORAGE_KEYS.REQUIREMENTS, []);
  return Array.isArray(stored) ? stored : [];
};

export const saveRequirements = (requirements) => setItem(STORAGE_KEYS.REQUIREMENTS, requirements);
