import storageService, { STORAGE_KEYS } from '../../../services/storageService';

// Local-only manager preferences (device UI settings, not shared data) belong
// in AsyncStorage. Everything business-related now lives in MySQL.
const DEFAULTS = {
  soundOnTasks: true,
};

export const loadManagerPreferences = async () => {
  const stored = await storageService.getItem(
    STORAGE_KEYS.MANAGER_PREFERENCES,
    DEFAULTS
  );
  return {
    ...DEFAULTS,
    ...(stored && typeof stored === 'object' ? stored : {}),
  };
};

export const saveManagerPreference = async (patch) => {
  const current = await loadManagerPreferences();
  const next = { ...current, ...patch };
  await storageService.setItem(STORAGE_KEYS.MANAGER_PREFERENCES, next);
  return next;
};
