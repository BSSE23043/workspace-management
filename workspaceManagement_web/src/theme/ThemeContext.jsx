import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getRolePalette } from './roles';
import { getItem, setItem, STORAGE_KEYS } from '../services/storage';

// Web replacement for the mobile Redux `theme` slice + useTheme() hook.
// Holds the dark-mode flag (persisted to localStorage) and the active role,
// and writes the resulting palette into CSS variables on <html> so every
// stylesheet can use var(--primary), var(--card), ...
const ThemeContext = createContext(null);

const CSS_VARS = {
  primary: '--primary',
  secondary: '--secondary',
  light: '--primary-light',
  badge: '--primary-badge',
  text: '--primary-text',
  background: '--background',
  surface: '--surface',
  card: '--card',
  cardBorder: '--card-border',
  textPrimary: '--text-primary',
  textSecondary: '--text-secondary',
  textMuted: '--text-muted',
  divider: '--divider',
  inputBackground: '--input-bg',
  inputBorder: '--input-border',
};

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(() =>
    Boolean(getItem(STORAGE_KEYS.THEME_PREFERENCE, false))
  );
  const [role, setRole] = useState('ADMIN');

  const palette = useMemo(() => getRolePalette(isDark, role), [isDark, role]);

  useEffect(() => {
    const root = document.documentElement;
    Object.entries(CSS_VARS).forEach(([key, cssVar]) => {
      root.style.setProperty(cssVar, palette[key]);
    });
    root.dataset.theme = isDark ? 'dark' : 'light';
  }, [palette, isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => setItem(STORAGE_KEYS.THEME_PREFERENCE, !prev));
  }, []);

  const value = useMemo(
    () => ({
      isDark,
      toggleTheme,
      role,
      setRole,
      palette,
      getRolePalette: (r) => getRolePalette(isDark, r),
    }),
    [isDark, toggleTheme, role, palette]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
};

export default ThemeContext;
