import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  ThemeMode,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_THEME_MODE,
  applyThemeToDocument,
  resolveThemeMode,
  isValidHex,
} from '../utils/themeUtils';
import { themeService, UserThemePreference } from '../services/themeService';
import { withThemeTransition } from '../utils/themeTransition';

interface ThemeContextType {
  themeMode: ThemeMode;
  accentColor: string;
  isDark: boolean;
  isLoading: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  setAccentColor: (color: string) => void;
  setTheme: (mode: ThemeMode, color: string) => void;
  resetTheme: () => void;
}

const STORAGE_MODE_KEY = 'hrms_theme_mode';
const STORAGE_ACCENT_KEY = 'hrms_accent_color';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize state from localStorage or default
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const savedMode = localStorage.getItem(STORAGE_MODE_KEY) as ThemeMode;
      if (savedMode && ['light', 'dark', 'system'].includes(savedMode)) {
        return savedMode;
      }
    }
    return DEFAULT_THEME_MODE;
  });

  const [accentColor, setAccentColorState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const savedAccent = localStorage.getItem(STORAGE_ACCENT_KEY);
      if (savedAccent && isValidHex(savedAccent)) {
        // Auto-migrate cached legacy lime colors to corporate blue default
        if (savedAccent.toUpperCase() === '#A3E635' || savedAccent.toUpperCase() === '#84CC16') {
          localStorage.setItem(STORAGE_ACCENT_KEY, DEFAULT_ACCENT_COLOR);
          return DEFAULT_ACCENT_COLOR;
        }
        return savedAccent;
      }
    }
    return DEFAULT_ACCENT_COLOR;
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    return resolveThemeMode(themeMode) === 'dark';
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Apply to DOM whenever themeMode or accentColor changes
  const applyCurrentTheme = useCallback((mode: ThemeMode, color: string) => {
    applyThemeToDocument(color, mode);
    setIsDark(resolveThemeMode(mode) === 'dark');
  }, []);

  // Sync to DOM on initial mount & state change
  useEffect(() => {
    applyCurrentTheme(themeMode, accentColor);
  }, [themeMode, accentColor, applyCurrentTheme]);

  // Handle system color scheme change dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = () => {
      if (themeMode === 'system') {
        applyCurrentTheme('system', accentColor);
      }
    };

    mediaQuery.addEventListener('change', handleSystemThemeChange);
    return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
  }, [themeMode, accentColor, applyCurrentTheme]);

  // Sync with cross-tab localStorage changes
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_MODE_KEY && e.newValue) {
        setThemeModeState(e.newValue as ThemeMode);
      }
      if (e.key === STORAGE_ACCENT_KEY && e.newValue && isValidHex(e.newValue)) {
        setAccentColorState(e.newValue);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Fetch preferences from API on mount/token presence
  useEffect(() => {
    let isMounted = true;

    const loadRemotePreferences = async () => {
      const token = localStorage.getItem('hrms_auth_token');
      if (!token) return;

      setIsLoading(true);
      try {
        const remotePrefs = await themeService.getPreferences();
        if (isMounted && remotePrefs) {
          if (remotePrefs.themeMode) {
            setThemeModeState(remotePrefs.themeMode);
            localStorage.setItem(STORAGE_MODE_KEY, remotePrefs.themeMode);
          }
          if (remotePrefs.accentColor && isValidHex(remotePrefs.accentColor)) {
            setAccentColorState(remotePrefs.accentColor);
            localStorage.setItem(STORAGE_ACCENT_KEY, remotePrefs.accentColor);
          }
          applyCurrentTheme(remotePrefs.themeMode, remotePrefs.accentColor);
        }
      } catch (err) {
        console.warn('Failed to load theme preferences from backend:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadRemotePreferences();

    return () => {
      isMounted = false;
    };
  }, [applyCurrentTheme]);

  // Debounced API sync helper
  const syncToApi = useCallback((mode: ThemeMode, color: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      const token = localStorage.getItem('hrms_auth_token');
      if (!token) return;

      try {
        await themeService.updatePreferences({
          themeMode: mode,
          accentColor: color,
        });
      } catch (err) {
        console.warn('Could not persist theme to server:', err);
      }
    }, 500);
  }, []);

  const setTheme = useCallback((mode: ThemeMode, color: string) => {
    const safeColor = isValidHex(color) ? color : accentColor;
    const isModeSwitch = resolveThemeMode(mode) !== resolveThemeMode(themeMode);

    const apply = () => {
      setThemeModeState(mode);
      setAccentColorState(safeColor);
      localStorage.setItem(STORAGE_MODE_KEY, mode);
      localStorage.setItem(STORAGE_ACCENT_KEY, safeColor);
      applyCurrentTheme(mode, safeColor);
      syncToApi(mode, safeColor);
    };

    // Animate only when switching between light ↔ dark, not on accent-color-only changes
    if (isModeSwitch) {
      withThemeTransition(apply);
    } else {
      apply();
    }
  }, [accentColor, themeMode, applyCurrentTheme, syncToApi]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setTheme(mode, accentColor);
  }, [accentColor, setTheme]);

  const setAccentColor = useCallback((color: string) => {
    if (isValidHex(color)) {
      setTheme(themeMode, color);
    }
  }, [themeMode, setTheme]);

  const resetTheme = useCallback(() => {
    setTheme(DEFAULT_THEME_MODE, DEFAULT_ACCENT_COLOR);
  }, [setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        accentColor,
        isDark,
        isLoading,
        setThemeMode,
        setAccentColor,
        setTheme,
        resetTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
