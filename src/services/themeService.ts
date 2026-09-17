import api, { ApiResponse } from './api';
import { ThemeMode, DEFAULT_ACCENT_COLOR, DEFAULT_THEME_MODE } from '../utils/themeUtils';

export interface UserThemePreference {
  themeMode: ThemeMode;
  accentColor: string;
}

export const themeService = {
  async getPreferences(): Promise<UserThemePreference> {
    try {
      const response = await api.get<ApiResponse<UserThemePreference>>('/preferences');
      if (response.data?.success && response.data.data) {
        return {
          themeMode: (response.data.data.themeMode as ThemeMode) || DEFAULT_THEME_MODE,
          accentColor: response.data.data.accentColor || DEFAULT_ACCENT_COLOR,
        };
      }
      return {
        themeMode: DEFAULT_THEME_MODE,
        accentColor: DEFAULT_ACCENT_COLOR,
      };
    } catch (error) {
      console.warn('Could not fetch user theme preferences from server, falling back to local defaults', error);
      return {
        themeMode: DEFAULT_THEME_MODE,
        accentColor: DEFAULT_ACCENT_COLOR,
      };
    }
  },

  async updatePreferences(preferences: Partial<UserThemePreference>): Promise<UserThemePreference> {
    const response = await api.put<ApiResponse<UserThemePreference>>('/preferences', preferences);
    if (response.data?.success && response.data.data) {
      return {
        themeMode: (response.data.data.themeMode as ThemeMode) || DEFAULT_THEME_MODE,
        accentColor: response.data.data.accentColor || DEFAULT_ACCENT_COLOR,
      };
    }
    throw new Error(response.data?.message || 'Failed to update preferences');
  },
};
