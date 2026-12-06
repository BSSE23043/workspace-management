// Browser counterpart of the mobile app's storageService (AsyncStorage).
// Same `@wms_*` key names so the data model stays recognisable.
export const STORAGE_KEYS = {
  ATTENDANCE: '@wms_attendance',
  LEAVES: '@wms_leaves',
  REQUIREMENTS: '@wms_requirements',
  TICKETS: '@wms_tickets',
  SALARY_CONFIG: '@wms_salary_config',
  THEME_PREFERENCE: '@wms_theme_preference',
  AUTH_SESSION: '@wms_auth_current_user',
  AVATARS: '@wms_avatars',
};

export const getItem = (key, fallback = null) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

export const setItem = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full / disabled: the app keeps working with in-memory state
  }
  return value;
};

export const removeItem = (key) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

export default { getItem, setItem, removeItem, STORAGE_KEYS };
