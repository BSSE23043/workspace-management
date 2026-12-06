import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { loginUser, updateUserProfile } from '../services/authApi';
import { isValidEmail, isValidPassword } from '../utils/validation';
import { SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD, SUPER_ADMIN_USER } from '../utils/superAdminConfig';
import { getItem, setItem, STORAGE_KEYS } from '../services/storage';

// Web port of the mobile AuthContext.
// Differences from mobile (which keeps the session in memory only):
//  - "Remember this device" ON  -> session saved in localStorage (survives restarts)
//  - "Remember this device" OFF -> session saved in sessionStorage (ends with the tab)
//  - the password the backend echoes back is never stored
//  - display pictures are kept per account in this browser (like the mobile
//    app, whose DP is a device-local file URI): users.avatar_key is a
//    VARCHAR(255) and cannot hold an uploaded image
const AuthContext = createContext(null);
const KEY = STORAGE_KEYS.AUTH_SESSION;

const stripSecrets = (user) => {
  if (!user) return user;
  const { password: _password, ...safe } = user;
  return safe;
};

const readSession = () => {
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = store.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore unreadable storage
    }
  }
  return null;
};

const writeSession = (user, remember) => {
  try {
    window.localStorage.removeItem(KEY);
    window.sessionStorage.removeItem(KEY);
    if (user) (remember ? window.localStorage : window.sessionStorage).setItem(KEY, JSON.stringify(user));
  } catch {
    // storage disabled: session stays in memory only
  }
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(readSession);
  const [remember, setRemember] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(KEY));
    } catch {
      return false;
    }
  });

  const [avatars, setAvatars] = useState(() => getItem(STORAGE_KEYS.AVATARS, {}) || {});

  // Sets (or clears, with a falsy uri) the browser-stored DP of any user;
  // the Company Admin uses this when assigning an employee's DP.
  const setAvatarFor = useCallback((email, dataUri) => {
    const key = String(email || '').toLowerCase().trim();
    if (!key) return;
    setAvatars((prev) => {
      const next = { ...prev };
      if (dataUri) next[key] = dataUri;
      else delete next[key];
      return setItem(STORAGE_KEYS.AVATARS, next);
    });
  }, []);

  const avatarFor = useCallback((email) => avatars[String(email || '').toLowerCase().trim()] || null, [avatars]);

  const setOwnAvatar = useCallback(
    (dataUri) => {
      if (currentUser?.email) setAvatarFor(currentUser.email, dataUri);
    },
    [currentUser, setAvatarFor]
  );

  const login = useCallback(async (email, password, rememberDevice = true) => {
    if (!isValidEmail(email)) {
      return { success: false, error: 'Please enter a valid work email address' };
    }
    if (!isValidPassword(password)) {
      return { success: false, error: 'Password must be at least 6 characters' };
    }
    const normalized = email.toLowerCase().trim();

    let user;
    if (normalized === SUPER_ADMIN_EMAIL) {
      // Step 1: hardcoded platform owner (never stored in MySQL)
      if (password !== SUPER_ADMIN_PASSWORD) {
        return { success: false, error: 'Incorrect password entered' };
      }
      user = SUPER_ADMIN_USER;
    } else {
      // Step 2: MySQL-backed account
      try {
        const res = await loginUser(normalized, password);
        user = stripSecrets(res.user);
      } catch (err) {
        return { success: false, error: err.message || 'Unable to authenticate with database server' };
      }
    }

    setCurrentUser(user);
    setRemember(rememberDevice);
    writeSession(user, rememberDevice);
    return { success: true, user };
  }, []);

  // Persists profile changes (name/email/phone/avatar) to MySQL users and
  // merges the result into the active session.
  const updateCurrentUser = useCallback(
    async (fields) => {
      if (!currentUser) return { success: false, error: 'No active session.' };
      try {
        const res = await updateUserProfile({ email: currentUser.email, ...fields });
        const updated = stripSecrets({ ...currentUser, ...(res?.user || {}), ...fields });
        setCurrentUser(updated);
        writeSession(updated, remember);
        return { success: true, user: updated };
      } catch (err) {
        return { success: false, error: err.message || 'Failed to update profile in database.' };
      }
    },
    [currentUser, remember]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    writeSession(null);
  }, []);

  const sessionUser = useMemo(
    () =>
      currentUser && avatarFor(currentUser.email)
        ? { ...currentUser, avatarCustomUri: avatarFor(currentUser.email) }
        : currentUser,
    [currentUser, avatarFor]
  );

  const value = useMemo(
    () => ({ currentUser: sessionUser, login, logout, updateCurrentUser, setOwnAvatar, setAvatarFor, avatarFor }),
    [sessionUser, login, logout, updateCurrentUser, setOwnAvatar, setAvatarFor, avatarFor]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

export default AuthContext;
