import { api } from './api';

export interface AppVersionConfig {
  id?: string;
  platform: 'ANDROID' | 'IOS' | string;
  latestVersion: string;
  minimumSupportedVersion: string;
  forceUpdate: boolean;
  updateUrl: string;
  title: string;
  message: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export const appVersionService = {
  /**
   * Fetch current public version configuration
   */
  async getPublicVersion(platform: string = 'ANDROID'): Promise<AppVersionConfig> {
    const response = await api.get<ApiResponse<AppVersionConfig>>('/app/version', {
      params: { platform },
    });
    return response.data.data;
  },

  /**
   * Fetch all version configurations (Admin only)
   */
  async getAdminVersions(): Promise<AppVersionConfig[]> {
    const response = await api.get<ApiResponse<AppVersionConfig[]>>('/admin/app-version');
    return response.data.data || [];
  },

  /**
   * Update or create platform version configuration (Admin only)
   */
  async updateAdminVersion(payload: AppVersionConfig): Promise<AppVersionConfig> {
    const response = await api.put<ApiResponse<AppVersionConfig>>('/admin/app-version', payload);
    return response.data.data;
  },
};

