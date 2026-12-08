import axios from 'axios';
import { ShiftItem, EmployeeMasterData, MasterTrackerRecord, MasterTrackerMetrics, BranchItem, HolidayItem, DailyActivityReport, PendingDARRecord, DARSummaryMetrics, CompanyEvent, EmployeeAchievement, CelebrationsSummary, PersonalTodoItem, TaskItem, FaceKioskSummary, FaceEmployeeItem, AttendancePermissionItem, PermissionBalanceResponse, MissedPunchOutRecord } from '../types/hrms';
import { IdCardData } from '../types/idCard';
import { getISTDateString } from '../utils/istDate';

// Default to production API https://api.cmkhr.com/api/v1 to route to the backend server
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? 'https://api.cmkhr.com/api/v1' : 'http://localhost:5001/api/v1');

/**
 * Safely resolves an employee avatar / photo URL.
 * If backend returns a relative endpoint like `/api/v1/employees/:id/photo`,
 * this prepends the active API server origin to ensure images load properly anywhere.
 */
export function resolveAvatarUrl(url?: string | null): string {
  if (!url || typeof url !== 'string' || url === 'null' || url === 'undefined' || !url.trim()) {
    return '';
  }
  const clean = url.trim();
  if (clean.startsWith('data:') || clean.startsWith('blob:')) {
    return clean;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  // In development, route api.cmkhr.com/api/v1 calls to the active local API server
  if (!import.meta.env.PROD && clean.includes('api.cmkhr.com/api/v1')) {
    return clean.replace('https://api.cmkhr.com/api/v1', API_BASE_URL).replace('http://api.cmkhr.com/api/v1', API_BASE_URL);
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  if (clean.startsWith('/api/')) {
    return `${origin}${clean}`;
  }
  if (clean.startsWith('api/')) {
    return `${origin}/${clean}`;
  }
  if (clean.startsWith('/employees/')) {
    return `${origin}/api/v1${clean}`;
  }
  if (clean.startsWith('/')) {
    return `${origin}${clean}`;
  }
  return clean;
}

/**
 * Checks whether an avatar is a manual user-uploaded photo (as opposed to default avatars, dicebear, or face kiosk photos)
 */
export function isManualPhoto(avatar?: string | null): boolean {
  if (!avatar || typeof avatar !== 'string') return false;
  const trimmed = avatar.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return false;
  if (trimmed.includes('api.dicebear.com')) return false;
  if (trimmed.includes('photo-1534528741775-53994a69daeb')) return false;
  if (/\/employees\/[^/]+\/photo\?source=face/i.test(trimmed)) return false;
  return true;
}

/**
 * Priority resolution:
 * 1. Manual uploaded profile photo (highest priority)
 * 2. Face kiosk photo (if no manual photo exists)
 * 3. Fallback URL or empty string (for monogram/initials)
 */
export function getEffectiveAvatar(
  avatar?: string | null,
  facePhotoUrl?: string | null
): string {
  if (avatar && isManualPhoto(avatar)) {
    return resolveAvatarUrl(avatar);
  }
  if (facePhotoUrl) {
    return resolveAvatarUrl(facePhotoUrl);
  }
  if (avatar && avatar.trim() && avatar !== 'null' && avatar !== 'undefined') {
    return resolveAvatarUrl(avatar);
  }
  return '';
}

// Centralized Axios instance configured for CMK HRMS Express + Prisma REST API
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  withCredentials: true,
});

// Request interceptor to attach Bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('hrms_auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// In-flight GET deduplication: concurrent identical GETs share one network request
const inflightGets = new Map<string, { promise: Promise<any>; refCount: number }>();

function buildDedupeKey(config: { method?: string; url?: string; params?: any }): string | null {
  if (config.method !== 'get') return null;
  const p = config.params ? JSON.stringify(config.params, Object.keys(config.params).sort()) : '';
  return `GET:${config.url}${p ? '?' + p : ''}`;
}

const originalGet = api.get.bind(api);
api.get = function deduplicatedGet(...args: Parameters<typeof originalGet>) {
  const [url, config] = args;
  const key = buildDedupeKey({ method: 'get', url: url as string, params: config?.params });
  if (!key) return originalGet(...args);

  const entry = inflightGets.get(key);
  if (entry) {
    entry.refCount++;
    return entry.promise;
  }

  const promise = originalGet(...args).finally(() => { inflightGets.delete(key); });
  inflightGets.set(key, { promise, refCount: 1 });
  return promise;
} as typeof api.get;

// Response interceptor to handle transient stream/protocol drops and token invalidation
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config as (typeof error.config & { __retryCount?: number }) | undefined;
    const method = (config?.method || 'get').toLowerCase();
    const isTransientNetworkError =
      !error?.response &&
      error?.code !== 'ERR_CANCELED' &&
      (typeof navigator === 'undefined' || navigator.onLine !== false);

    // Retry idempotent GET requests up to 2 times when HTTP/2 / QUIC streams reset cleanly
    if (config && method === 'get' && isTransientNetworkError) {
      const retryCount = config.__retryCount || 0;
      if (retryCount < 2) {
        config.__retryCount = retryCount + 1;
        const delayMs = 350 * config.__retryCount + Math.floor(Math.random() * 250);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return api.request(config);
      }
    }

    if (error.response?.status === 401) {
      localStorage.removeItem('hrms_auth_token');
      localStorage.removeItem('hrms_user_data');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hrms:session-expired'));
      }
    }
    return Promise.reject(error);
  }
);

export interface LoginPayload {
  email: string;
  password: string;
  remember_me?: boolean;
  device_name?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[]>;
}

export interface BackendEmployee {
  id: string;
  employee_code: string;
  name: string;
  email: string;
  avatar: string;
  department: string;
  designation: string;
  branch: string;
  branchId?: string;
  weeklyOff?: string;
  reporting_manager: string;
  reportingManager?: string;
  reportingManagerName?: string;
  reporting_manager_id?: string;
  reportingManagerId?: string;
  joining_date: string;
  phone: string;
  shift: string;
  shiftId?: string;
  status: string;
  allowMobilePunch?: boolean;
  role: string;
  payType?: 'monthly' | 'daily_wage';
  payTypeSource?: 'auto' | 'manual';
  lastWageRate?: number | null;
  lastWagePeriodKey?: string | null;
  payTypeHistories?: any[];
  workingSite?: string;
  workingSiteId?: string;
  salaryStructure?: any;
  grossSalary?: number;
  panNumber?: string;
  aadharNumber?: string;
  uanNumber?: string;
  esicNumber?: string;
  drivingLicense?: string;
  passportNumber?: string;
  voterId?: string;
  kycStatus?: 'pending' | 'verified' | 'rejected';
  kycVerifiedAt?: string;
  kycVerifiedBy?: string;
  documents?: any[];
  facePhotoUrl?: string | null;
  master?: any;
  confirmationStatus?: 'probation' | 'confirmed' | 'extended';
  probationStatus?: string;
  probationStartDate?: string | null;
  probationEndDate?: string | null;
  probationMonths?: number;
  probationPeriodMonths?: number;
  confirmedAt?: string | null;
  isProbation?: boolean;
  daysLeft?: number;
}

export const authService = {
  async login(payload: LoginPayload): Promise<ApiResponse<{
    token: string;
    token_type: string;
    expires_at: string;
    user: any;
  }>> {
    const response = await api.post<ApiResponse<{
      token: string;
      token_type: string;
      expires_at: string;
      user: any;
    }>>('/auth/login', payload);

    if (process.env.NODE_ENV !== 'production' || import.meta.env.DEV) {
      console.log(`[AUTH] login status: ${response.status}`);
      console.log(`[AUTH] token received: ${Boolean(response.data?.data?.token)}`);
    }

    if (response.data.success && response.data.data.token) {
      if (response.data.data.user?.avatar) {
        response.data.data.user.avatar = resolveAvatarUrl(response.data.data.user.avatar);
      }
      localStorage.setItem('hrms_auth_token', response.data.data.token);
      localStorage.setItem('hrms_user_data', JSON.stringify(response.data.data.user));
    }
    return response.data;
  },

  async logout(): Promise<ApiResponse<null>> {
    try {
      const response = await api.post<ApiResponse<null>>('/auth/logout');
      return response.data;
    } finally {
      localStorage.removeItem('hrms_auth_token');
      localStorage.removeItem('hrms_user_data');
    }
  },

  async getProfile(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/auth/me');
    if (response.data?.data?.avatar) {
      response.data.data.avatar = resolveAvatarUrl(response.data.data.avatar);
    }
    return response.data;
  },

  async updateProfile(data: { name?: string; phone?: string; avatar?: string }): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>('/auth/profile', data);
    if (response.data?.data?.avatar) {
      response.data.data.avatar = resolveAvatarUrl(response.data.data.avatar);
    }
    return response.data;
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/auth/change-password', payload);
    return response.data;
  },
};

export const employeeService = {
  async getEmployees(params?: {
    department?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<ApiResponse<any>> {
    if (process.env.NODE_ENV !== 'production' || import.meta.env.DEV) {
      console.log('[EMPLOYEES] request started');
    }
    const response = await api.get<ApiResponse<any>>('/employees', { params });
    const payload = response.data?.data;
    if (Array.isArray(payload)) {
      response.data.data = payload.map((emp: any) => ({
        ...emp,
        avatar: resolveAvatarUrl(emp.avatar),
        facePhotoUrl: emp.facePhotoUrl ? resolveAvatarUrl(emp.facePhotoUrl) : null,
      }));
    } else if (payload && Array.isArray((payload as any).data)) {
      (response.data.data as any).data = (payload as any).data.map((emp: any) => ({
        ...emp,
        avatar: resolveAvatarUrl(emp.avatar),
        facePhotoUrl: emp.facePhotoUrl ? resolveAvatarUrl(emp.facePhotoUrl) : null,
      }));
    }
    return response.data;
  },

  async getEligibleManagers(excludeId?: string): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/employees/eligible-managers', {
      params: excludeId ? { excludeId } : undefined,
    });
    return response.data;
  },

  async getEmployee(id: string): Promise<ApiResponse<BackendEmployee>> {
    return this.getEmployeeById(id);
  },

  async getEmployeeById(id: string): Promise<ApiResponse<BackendEmployee>> {
    const response = await api.get<ApiResponse<BackendEmployee>>(`/employees/${id}`);
    if (response.data?.data) {
      response.data.data = {
        ...response.data.data,
        avatar: resolveAvatarUrl(response.data.data.avatar),
        facePhotoUrl: response.data.data.facePhotoUrl ? resolveAvatarUrl(response.data.data.facePhotoUrl) : null,
      };
    }
    return response.data;
  },

  async getIdCardData(id: string): Promise<ApiResponse<IdCardData>> {
    const response = await api.get<ApiResponse<IdCardData>>(`/employees/${id}/id-card`);
    return response.data;
  },

  async updateEmployee(id: string, data: any): Promise<ApiResponse<BackendEmployee>> {
    const response = await api.patch<ApiResponse<BackendEmployee>>(`/employees/${id}`, data);
    return response.data;
  },

  async resetPassword(id: string, payload?: { newPassword?: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/employees/${id}/reset-password`, payload || {});
    return response.data;
  },

  async deleteEmployee(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/employees/${id}`);
    return response.data;
  },

  async exitEmployee(
    id: string,
    payload: {
      exitType: 'resignation' | 'termination';
      remarks: string;
      noticePeriod?: string;
      lastWorkingDate?: string;
    }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/employees/${id}/exit`, payload);
    return response.data;
  },

  async updateCompensation(id: string, data: any): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/employees/${id}/compensation`, data);
    return response.data;
  },

  async updateWorkingSite(id: string, data: { workingSite: string; workingSiteId?: string }): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>(`/employees/${id}/workplace`, data);
    return response.data;
  },

  async bulkUpdateMobilePunch(payload: {
    employeeIds: string[];
    allowMobilePunch: boolean;
  }): Promise<ApiResponse<{ count: number; updatedIds: string[] }>> {
    const response = await api.post<ApiResponse<any>>('/employees/bulk-mobile-punch', payload);
    return response.data;
  },

  async getProbationEmployees(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/employees/probation');
    return response.data;
  },

  async confirmEmployee(
    id: string,
    payload: { effectiveDate?: string; remarks?: string; changes?: any }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/employees/${id}/confirm`, payload);
    return response.data;
  },

  async extendProbation(
    id: string,
    payload: { months: number; reason: string }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/employees/${id}/extend-probation`, payload);
    return response.data;
  },
};

export const workingSiteService = {
  async getWorkingSites(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/working-sites');
    return response.data;
  },

  async createWorkingSite(payload: { name: string; code?: string; type?: string; address?: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/working-sites', payload);
    return response.data;
  },
};

export const shiftService = {
  async getShifts(): Promise<ApiResponse<ShiftItem[]>> {
    const response = await api.get<ApiResponse<ShiftItem[]>>('/shifts');
    return response.data;
  },

  async createShift(payload: {
    code: string;
    name: string;
    inTime: string;
    outTime: string;
    cutoffTime?: string;
    workingHours?: number;
    status?: 'active' | 'inactive';
  }): Promise<ApiResponse<ShiftItem>> {
    const response = await api.post<ApiResponse<ShiftItem>>('/shifts', payload);
    return response.data;
  },

  async updateShift(id: string, payload: Partial<ShiftItem>): Promise<ApiResponse<ShiftItem>> {
    const response = await api.patch<ApiResponse<ShiftItem>>(`/shifts/${id}`, payload);
    return response.data;
  },

  async deleteShift(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/shifts/${id}`);
    return response.data;
  },
};

export const adminService = {
  async getUsers(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/admin/users');
    return response.data;
  },

  async createUser(payload: {
    name: string;
    email: string;
    password: string;
    role_name: string;
    phone?: string;
    department?: string;
    designation?: string;
    branch?: string;
    reporting_manager?: string;
    allowMobilePunch?: boolean;
    monthlyCtc?: number;
    grossSalary?: number;
    effectiveFromMonth?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/admin/users', payload);
    return response.data;
  },

  async createBulkUsers(employees: any[]): Promise<ApiResponse<{ createdCount: number; errors: any[]; total: number }>> {
    const response = await api.post<ApiResponse<any>>('/admin/users/bulk', { employees });
    return response.data;
  },

  async getRoles(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/admin/roles');
    return response.data;
  },

  async updateUserRole(
    id: string,
    payload: {
      role_name?: string;
      role_id?: number;
      permissions?: Record<string, boolean> | null;
    }
  ): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/admin/users/${id}/role`, payload);
    return response.data;
  },

  async toggleUserStatus(id: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/admin/users/${id}/toggle-status`);
    return response.data;
  },

  async getDepartments(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/admin/departments');
    return response.data;
  },

  async createDepartment(payload: {
    name: string;
    code: string;
    hodName?: string;
    hodDesignation?: string;
    membersCount?: number;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/admin/departments', payload);
    return response.data;
  },

  async getOrgHierarchy(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/admin/org-hierarchy');
    return response.data;
  },

  async getAuditLogs(params?: {
    category?: string;
    action?: string;
    actorId?: string;
    targetType?: string;
    targetId?: string;
    result?: string;
    source?: string;
    module?: string;
    event?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/audit-logs', { params });
    return response.data;
  },

  async getAuditLogById(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/audit-logs/${id}`);
    return response.data;
  },

  async exportAuditLogs(
    params?: {
      category?: string;
      action?: string;
      actorId?: string;
      targetType?: string;
      targetId?: string;
      result?: string;
      source?: string;
      search?: string;
      startDate?: string;
      endDate?: string;
    },
    format: 'xlsx' | 'csv' = 'xlsx'
  ): Promise<Blob> {
    const response = await api.get('/audit-logs/export', {
      params: { ...params, format },
      responseType: 'blob',
    });
    return response.data;
  },

  async getAuditStats(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/audit-logs/stats');
    return response.data;
  },

  async getSettings(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/admin/settings');
    return response.data;
  },

  async updateSettings(payload: any): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/admin/settings', payload);
    return response.data;
  },

  // Multi-campus Branch Management
  async getBranches(): Promise<ApiResponse<BranchItem[]>> {
    const response = await api.get<ApiResponse<BranchItem[]>>('/admin/branches');
    return response.data;
  },

  async createBranch(payload: {
    code: string;
    name: string;
    address?: string;
    city?: string;
    state?: string;
    timezone?: string;
    geofenceLat?: number;
    geofenceLng?: number;
    geofenceRadius?: number;
    weeklyOff?: string;
  }): Promise<ApiResponse<BranchItem>> {
    const response = await api.post<ApiResponse<BranchItem>>('/admin/branches', payload);
    return response.data;
  },

  async updateBranch(
    id: string,
    payload: {
      code?: string;
      name?: string;
      address?: string;
      city?: string;
      state?: string;
      timezone?: string;
      geofenceLat?: number;
      geofenceLng?: number;
      geofenceRadius?: number;
      weeklyOff?: string;
      status?: string;
    }
  ): Promise<ApiResponse<BranchItem & { syncedEmployeesCount?: number }>> {
    const response = await api.patch<ApiResponse<BranchItem & { syncedEmployeesCount?: number }>>(`/admin/branches/${id}`, payload);
    return response.data;
  },

  async deleteBranch(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/admin/branches/${id}`);
    return response.data;
  },

  async getBranchEmployees(branchId: string): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>(`/admin/branches/${branchId}/employees`);
    return response.data;
  },
};

export const holidayService = {
  async getHolidays(params?: {
    branchId?: string;
    year?: number;
  }): Promise<ApiResponse<HolidayItem[]>> {
    const response = await api.get<ApiResponse<HolidayItem[]>>('/holidays', { params });
    return response.data;
  },

  async createHoliday(payload: {
    name: string;
    date: string;
    type?: string;
    description?: string;
    branchId?: string | null;
    branchName?: string;
    year?: number;
  }): Promise<ApiResponse<HolidayItem>> {
    const response = await api.post<ApiResponse<HolidayItem>>('/holidays', payload);
    return response.data;
  },

  async deleteHoliday(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/holidays/${id}`);
    return response.data;
  },

  async bulkImportHolidays(
    rows: Array<{ date: string; name: string; type?: string; description?: string; branch?: string }>,
    branchId?: string
  ): Promise<ApiResponse<{ createdCount: number }>> {
    const response = await api.post<ApiResponse<{ createdCount: number }>>('/holidays/bulk', {
      rows,
      branchId,
    });
    return response.data;
  },

  async scanBulk(file: File, fallbackBranchId?: string): Promise<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    if (fallbackBranchId) {
      formData.append('fallbackBranchId', fallbackBranchId);
    }
    const response = await api.post<ApiResponse<any>>('/holidays/bulk-upload/scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async applyBulk(token: string, mode: 'merge' | 'replace' = 'merge'): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/holidays/bulk-upload/apply', { token, mode });
    return response.data;
  },

  async downloadTemplate(): Promise<Blob> {
    const response = await api.get('/holidays/bulk-upload/template', {
      responseType: 'blob',
    });
    return response.data;
  },
};

export const attendanceService = {
  async getAttendance(filters?: {
    startDate?: string;
    endDate?: string;
    month?: string | number;
    year?: number;
    take?: number;
    page?: number;
    limit?: number;
    paginated?: boolean;
    employeeId?: string;
    department?: string;
    status?: string;
    search?: string;
    source?: string;
    regularizationStatus?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/attendance', { params: filters });
    return response.data;
  },

  async getMonthlySummary(filters?: {
    month?: string | number;
    year?: number;
    department?: string;
    employeeId?: string;
    search?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/attendance/monthly-summary', { params: filters });
    return response.data;
  },

  async punch(type: 'in' | 'out', location?: string, employeeId?: string, source: string = 'web'): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/punch', { type, location, employeeId, source });
    return response.data;
  },

  async regularize(payload: { date: string; punchIn: string; punchOut: string; reason: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/regularize', payload);
    return response.data;
  },

  async updateRegularization(id: string, status: 'approved' | 'rejected'): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/attendance/regularize/${id}`, { status });
    return response.data;
  },

  async modifyAttendance(payload: {
    attendanceId?: string;
    employeeId?: string;
    date: string;
    status: string;
    punchIn?: string | null;
    punchOut?: string | null;
    workingHours?: string | null;
    remarks: string;
    location?: string;
    leaveType?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/modify', payload);
    return response.data;
  },

  async modifyAttendanceBatch(payload: {
    employeeId: string;
    dates: string[];
    status: string;
    punchIn?: string | null;
    punchOut?: string | null;
    workingHours?: string | null;
    remarks: string;
    location?: string;
    leaveType?: string;
  }): Promise<ApiResponse<any[]>> {
    const response = await api.post<ApiResponse<any[]>>('/attendance/modify-batch', payload);
    return response.data;
  },

  async getToday(employeeId?: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/attendance/today', {
      params: employeeId ? { employeeId } : undefined,
    });
    return response.data;
  },

  async getStats(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/attendance/stats');
    return response.data;
  },

  async autoCloseDay(date?: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/auto-close-day', { date });
    return response.data;
  },

  async getMyStats(
    params?: string | { employeeId?: string; month?: number; year?: number }
  ): Promise<ApiResponse<any>> {
    const queryParams = typeof params === 'string' ? { employeeId: params } : params;
    const response = await api.get<ApiResponse<any>>('/attendance/my-stats', {
      params: queryParams,
    });
    return response.data;
  },

  async getMissedPunchOuts(filters?: {
    startDate?: string;
    endDate?: string;
    department?: string;
    employeeId?: string;
  }): Promise<ApiResponse<MissedPunchOutRecord[]>> {
    const response = await api.get<ApiResponse<MissedPunchOutRecord[]>>('/attendance/missed-punch-outs', {
      params: filters,
    });
    return response.data;
  },
};

export const leaveService = {
  async getBalances(params?: { employeeId?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/leaves/balances', { params });
    return response.data;
  },

  async getCandidates(params: {
    startDate: string;
    endDate: string;
    session?: string;
    employeeId?: string;
  }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/leaves/substitute-candidates', { params });
    return response.data;
  },

  async getPendingApprovals(): Promise<
    ApiResponse<{
      cover_requests: any[];
      manager: any[];
      hr: any[];
      counts: { cover_requests: number; manager: number; hr: number; total: number };
    }>
  > {
    const response = await api.get<ApiResponse<any>>('/leaves/approvals/pending');
    return response.data;
  },

  async getTimeline(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/leaves/requests/${id}/timeline`);
    return response.data;
  },

  async reassignSubstitute(
    id: string,
    payload: { substituteEmployeeId: string; handoverNotes?: string; remarks?: string }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/leaves/requests/${id}/substitute`, payload);
    return response.data;
  },

  async getRequests(params?: {
    employeeId?: string;
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    role?: 'applicant' | 'substitute' | 'approver';
    page?: number;
    limit?: number;
    paginated?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/leaves/requests', { params });
    return response.data;
  },

  async apply(payload: {
    type: string;
    startDate: string;
    endDate: string;
    days?: number;
    session?: string;
    startSession?: string;
    endSession?: string;
    reason: string;
    substituteEmployeeId?: string | null;
    handoverNotes?: string | null;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/leaves/apply', payload);
    return response.data;
  },

  async validate(payload: {
    type: string;
    startDate: string;
    endDate: string;
    session?: string;
    startSession?: string;
    endSession?: string;
    reason?: string;
    substituteEmployeeId?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/leaves/validate', payload);
    return response.data;
  },

  async downloadTemplate(): Promise<Blob> {
    const response = await api.get('/leaves/bulk-upload/template', {
      responseType: 'blob',
    });
    return response.data;
  },

  async scanBulkUpload(formData: FormData): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/leaves/bulk-upload/scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async applyBulkUpload(token: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/leaves/bulk-upload/apply', { token });
    return response.data;
  },

  async adjustSingle(payload: {
    employeeId: string;
    mode?: 'set_balance' | 'adjust';
    newAllocated?: number;
    newUsed?: number;
    newRemaining?: number;
    delta?: number;
    reason: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/leaves/adjust', payload);
    return response.data;
  },

  async getAdjustments(params?: { employeeId?: string; type?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/leaves/adjustments', { params });
    return response.data;
  },

  async updateStatus(
    id: string,
    status?: string,
    rejectionReason?: string,
    action?: string,
    remarks?: string,
    substituteEmployeeId?: string
  ): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/leaves/requests/${id}/status`, {
      status,
      rejectionReason,
      action,
      remarks,
      substituteEmployeeId,
    });
    return response.data;
  },
};

export const payrollService = {
  async getPayslips(params?: {
    employeeId?: string;
    month?: string;
    year?: number;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/payroll/payslips', { params });
    return response.data;
  },

  async getPayslipById(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/payroll/payslips/${id}`);
    return response.data;
  },

  async generate(payload: {
    month?: string;
    year?: number;
    period?: string;
    scope?: 'all' | 'monthly' | 'daily_wage';
    employeeIds?: string[];
    confirmInProgress?: boolean;
    diwaliBonusPercent?: number;
    diwaliBonusFixedCut?: number;
    disburseNow?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/generate', payload);
    return response.data;
  },

  async disburse(payslipIds?: string[]): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/disburse', { payslipIds });
    return response.data;
  },

  async getSummary(params?: { month?: string; year?: number }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/payroll/summary', { params });
    return response.data;
  },

  async getDiwaliBonus(year?: number): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/payroll/diwali-bonus', { params: { year } });
    return response.data;
  },

  async getSalaryStructure(employeeId: string, period?: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/payroll/structure/${employeeId}`, {
      params: period ? { period } : undefined,
    });
    return response.data;
  },

  async updateSalaryStructure(employeeId: string, data: any): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>(`/payroll/structure/${employeeId}`, data);
    return response.data;
  },

  async previewStructure(payload: {
    employeeId?: string;
    monthlyCtc: number;
    basicDa?: number;
    bonusAnnual?: number;
    ctcBasicPercent?: number;
    esicApplicable?: boolean;
    esicType?: 'percentage' | 'amount';
    esicValue?: number;
    employerEsicApplicable?: boolean;
    employerEsicType?: 'percentage' | 'amount';
    employerEsicValue?: number;
    advanceBonusApplicable?: boolean;
    advanceBonusAmount?: number;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/structure/preview', payload);
    return response.data;
  },

  async setMonthlyOverride(payload: {
    employeeId: string;
    periodKey: string;
    monthlyCtc: number;
    basicDa?: number;
    bonusAnnual?: number;
    reason: string;
    scope?: 'this_month' | 'from_this_month';
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/structure/monthly-override', payload);
    return response.data;
  },

  async recalculateStructures(payload: {
    effectiveMonth: string;
    apply?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/structures/recalculate', payload);
    return response.data;
  },

  async previewSpineReconciliation(formData: FormData): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/reconcile/preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async applySpineReconciliation(payload: {
    periodKey: string;
    rows: any[];
    sourceFilename?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/reconcile/apply', payload);
    return response.data;
  },

  async getReconciliationOverrides(periodKey: string): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/payroll/reconcile/overrides', {
      params: { periodKey },
    });
    return response.data;
  },

  async getEligibilitySummary(params: { period?: string; month?: string; year?: number }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/payroll/eligibility-summary', { params });
    return response.data;
  },
};

export const dailyWageService = {
  async getPolicy(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/payroll/workers/policy');
    return response.data;
  },

  async updatePolicy(patch: Record<string, any>): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>('/payroll/workers/policy', patch);
    return response.data;
  },

  async syncPayType(payload: { apply?: boolean; effectiveMonth?: string; confirm?: boolean }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/workers/sync-pay-type', payload);
    return response.data;
  },

  async preview(payload: {
    period: string;
    department?: string;
    search?: string;
    missingWageOnly?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/daily-wage/preview', payload);
    return response.data;
  },

  async setRate(payload: {
    employeeId: string;
    periodKey: string;
    ratePerDay: number;
    reason?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>('/payroll/daily-wage/rate', payload);
    return response.data;
  },

  async bulkSetRate(payload: {
    periodKey: string;
    employeeIds: string[];
    ratePerDay: number;
    reason?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/daily-wage/rate/bulk', payload);
    return response.data;
  },

  async copyPrevious(payload: {
    periodKey: string;
    employeeIds?: string[];
    overwriteExisting?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/daily-wage/copy-previous', payload);
    return response.data;
  },

  async updateOptions(payload: {
    employeeId: string;
    periodKey: string;
    applyPf?: boolean | null;
    applyEsic?: boolean | null;
    applyPt?: boolean | null;
    recoverLoanEmi?: boolean;
    lateHandling?: 'present' | 'half_day' | 'every_n_lates' | 'company_default' | null;
    notes?: string | null;
  }): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>('/payroll/daily-wage/options', payload);
    return response.data;
  },

  async bulkUpdateOptions(payload: {
    employeeIds: string[];
    periodKey: string;
    applyPf?: boolean | null;
    applyEsic?: boolean | null;
    applyPt?: boolean | null;
    recoverLoanEmi?: boolean;
    lateHandling?: 'present' | 'half_day' | 'every_n_lates' | 'company_default' | null;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/daily-wage/options/bulk', payload);
    return response.data;
  },

  async downloadBulkTemplate(periodKey: string): Promise<void> {
    const response = await api.get('/payroll/daily-wage/bulk-upload/template', {
      params: { period: periodKey },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Daily_Wages_Template_${periodKey}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async scanBulkUpload(file: File, periodKey: string): Promise<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('periodKey', periodKey);
    const response = await api.post<ApiResponse<any>>('/payroll/daily-wage/bulk-upload/scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async applyBulkUpload(token: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/daily-wage/bulk-upload/apply', { token });
    return response.data;
  },
};

export const bulkCtcService = {
  async scan(file: File, mode: string = 'next_month'): Promise<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mode', mode);

    const response = await api.post<ApiResponse<any>>('/ctc/bulk-upload/scan', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async apply(token: string, mode?: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/ctc/bulk-upload/apply', { token, mode });
    return response.data;
  },

  async downloadTemplate(): Promise<Blob> {
    const response = await api.get('/ctc/bulk-upload/template', {
      responseType: 'blob',
    });
    return response.data;
  },
};

export const bulkAttendanceService = {
  async scan(file: File, policy: 'protect_manual' | 'review_manual' = 'protect_manual'): Promise<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('policy', policy);

    const response = await api.post<ApiResponse<any>>('/attendance/bulk-upload/scan', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async apply(
    token: string,
    decisions: Record<string, 'keep_manual' | 'apply_uploaded'> = {},
    remarks?: string
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/bulk-upload/apply', {
      token,
      decisions,
      remarks,
    });
    return response.data;
  },

  async downloadTemplate(): Promise<Blob> {
    const response = await api.get('/attendance/bulk-upload/template', {
      responseType: 'blob',
    });
    return response.data;
  },

  async downloadReport(token: string, format: 'xlsx' | 'csv' = 'xlsx'): Promise<Blob> {
    const response = await api.get(`/attendance/bulk-upload/report/${token}`, {
      params: { format },
      responseType: 'blob',
    });
    return response.data;
  },
};

export const bonusUploadService = {
  async scan(file: File, year: number = 2026): Promise<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('year', String(year));

    const response = await api.post<ApiResponse<any>>('/payroll/bonus/scan', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async apply(token: string, mode: 'add' | 'replace' = 'add'): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/payroll/bonus/apply', { token, mode });
    return response.data;
  },

  async downloadTemplate(year: number = 2026): Promise<Blob> {
    const response = await api.get('/payroll/bonus/template', {
      params: { year },
      responseType: 'blob',
    });
    return response.data;
  },

  async getBonusList(year: number = 2026): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/payroll/bonus/list', {
      params: { year },
    });
    return response.data;
  },
};

function serializeReportParams(params: Record<string, any> = {}): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(params)) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      const cleaned = val.map((v) => String(v).trim()).filter((v) => v && v.toLowerCase() !== 'all');
      if (cleaned.length > 0) {
        out[key] = cleaned.join(',');
      }
    } else if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed && trimmed.toLowerCase() !== 'all') {
        out[key] = trimmed;
      }
    } else {
      out[key] = val;
    }
  }
  return out;
}

export const reportsService = {
  async getCatalog(): Promise<ApiResponse<{ totalReports: number; categories: any[]; reports: any[]; departments?: string[]; branches?: string[]; designations?: string[] }>> {
    const response = await api.get<ApiResponse<any>>('/reports/catalog');
    return response.data;
  },

  async getReportData(reportKey: string, params: Record<string, any> = {}): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/reports/data/${reportKey}`, {
      params: serializeReportParams(params),
    });
    return response.data;
  },

  async exportReport(reportKey: string, params: Record<string, any> = {}, format: 'xlsx' | 'csv' = 'xlsx'): Promise<Blob> {
    const response = await api.get(`/reports/export/${reportKey}`, {
      params: { ...serializeReportParams(params), format },
      responseType: 'blob',
    });
    return response.data;
  },
};

export const loanService = {
  async getLoans(params?: { employeeId?: string; status?: string; search?: string; loanType?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/loans', { params });
    return response.data;
  },

  async getLoanById(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/loans/${id}`);
    return response.data;
  },

  async getInstallments(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/loans/${id}/installments`);
    return response.data;
  },

  async apply(payload: {
    loanType?: string;
    amount: number;
    tenureMonths: number;
    monthlyEmi?: number;
    status?: string;
    reason?: string;
    employeeId?: string;
    disbursedDate?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/loans/apply', payload);
    return response.data;
  },

  async updateEmi(id: string, monthlyEmi: number): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/loans/${id}/emi`, { monthlyEmi });
    return response.data;
  },

  async updateStatus(id: string, status: 'active' | 'rejected' | 'completed' | 'pending'): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/loans/${id}/status`, { status });
    return response.data;
  },

  async repay(
    id: string,
    amountOrPayload: number | { amount: number; note?: string; notes?: string },
    maybeNote?: string
  ): Promise<ApiResponse<any>> {
    const payload =
      typeof amountOrPayload === 'number'
        ? { amount: amountOrPayload, note: maybeNote }
        : { amount: amountOrPayload.amount, note: amountOrPayload.note || amountOrPayload.notes };
    const response = await api.post<ApiResponse<any>>(`/loans/${id}/repay`, payload);
    return response.data;
  },

  async deleteLoan(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/loans/${id}`);
    return response.data;
  },

  async getSummary(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/loans/summary');
    return response.data;
  },
};

export const assetService = {
  async getAssets(params?: { employeeId?: string; category?: string; status?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/assets', { params });
    return response.data;
  },

  async create(payload: {
    name: string;
    category: string;
    serialNumber: string;
    assetCode?: string;
    employeeId?: string;
    warrantyExpiry?: string;
    status?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/assets', payload);
    return response.data;
  },

  async assign(assetId: string, employeeId: string | null): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/assets/${assetId}/assign`, { employeeId });
    return response.data;
  },

  async updateStatus(assetId: string, status: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/assets/${assetId}/status`, { status });
    return response.data;
  },

  async delete(assetId: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/assets/${assetId}`);
    return response.data;
  },
};

export const recruitmentService = {
  async getJobs(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/recruitment/jobs');
    return response.data;
  },

  async createJob(payload: any): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/recruitment/jobs', payload);
    return response.data;
  },

  async getCandidates(params?: any): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/recruitment/candidates', { params });
    return response.data;
  },

  async createCandidate(payload: any): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/recruitment/candidates', payload);
    return response.data;
  },

  async updateCandidate(id: string, payload: any): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/recruitment/candidates/${id}`, payload);
    return response.data;
  },

  async updateCandidateStatus(id: string, status: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/recruitment/candidates/${id}/status`, { status });
    return response.data;
  },

  async archiveCandidate(id: string, isArchived: boolean = true): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/recruitment/candidates/${id}/archive`, { isArchived });
    return response.data;
  },

  async bulkUploadResumes(formData: FormData, onProgress?: (percent: number) => void): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/recruitment/resumes/bulk-upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    });
    return response.data;
  },

  async getResumeBlobUrl(candidateId: string): Promise<{ url: string; revoke: () => void }> {
    const response = await api.get(`/recruitment/candidates/${candidateId}/resume`, {
      responseType: 'blob',
    });
    const contentType = typeof response.headers['content-type'] === 'string'
      ? response.headers['content-type']
      : 'application/pdf';
    const blob = new Blob([response.data], { type: contentType });
    const url = URL.createObjectURL(blob);
    return {
      url,
      revoke: () => URL.revokeObjectURL(url),
    };
  },

  async updateJob(id: string, payload: any): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/recruitment/jobs/${id}`, payload);
    return response.data;
  },

  async getJobMatches(jobId: string, params?: any): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/recruitment/jobs/${jobId}/matches`, { params });
    return response.data;
  },

  async shortlistCandidates(jobId: string, candidateIds: string[]): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/recruitment/jobs/${jobId}/shortlist`, { candidateIds });
    return response.data;
  },

  async getJobApplications(jobId: string, params?: { stage?: string; callStatus?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>(`/recruitment/jobs/${jobId}/applications`, { params });
    return response.data;
  },

  async updateApplicationCall(
    applicationId: string,
    data: { callStatus: string; calledAt?: string; notes?: string }
  ): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/recruitment/applications/${applicationId}/call`, data);
    return response.data;
  },

  async updateApplicationStage(
    applicationId: string,
    data: { stage: string; rejectionReason?: string; notes?: string }
  ): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/recruitment/applications/${applicationId}/stage`, data);
    return response.data;
  },

  async getCandidateActivities(candidateId: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/recruitment/candidates/${candidateId}/activities`);
    return response.data;
  },

  // ==================== Phase 3: Interviews & Decisions ====================

  async checkConflicts(data: {
    panelistEmployeeIds: string[];
    scheduledAt: string;
    durationMinutes?: number;
    excludeInterviewId?: string;
  }): Promise<ApiResponse<{ warnings: any[]; hasConflicts: boolean }>> {
    const response = await api.post<ApiResponse<{ warnings: any[]; hasConflicts: boolean }>>(
      '/recruitment/interviews/check-conflicts',
      data
    );
    return response.data;
  },

  async scheduleInterview(applicationId: string, payload: any): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/recruitment/applications/${applicationId}/interviews`,
      payload
    );
    return response.data;
  },

  async rescheduleInterview(interviewId: string, payload: any): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(
      `/recruitment/interviews/${interviewId}`,
      payload
    );
    return response.data;
  },

  async cancelInterview(interviewId: string, reason?: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/recruitment/interviews/${interviewId}/cancel`,
      { reason }
    );
    return response.data;
  },

  async getInterviews(params?: {
    startDate?: string;
    endDate?: string;
    status?: string;
    jobId?: string;
    interviewerId?: string;
  }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/recruitment/interviews', { params });
    return response.data;
  },

  async getMyInterviews(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/recruitment/interviews/mine');
    return response.data;
  },

  async getInterviewById(interviewId: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/recruitment/interviews/${interviewId}`);
    return response.data;
  },

  async submitInterviewFeedback(
    interviewId: string,
    payload: {
      rating: number;
      recommendation: string;
      strengths?: string;
      concerns?: string;
      comments?: string;
    }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/recruitment/interviews/${interviewId}/feedback`,
      payload
    );
    return response.data;
  },

  async submitApplicationDecision(
    applicationId: string,
    payload: {
      decision: 'selected' | 'rejected';
      remarks?: string;
    }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/recruitment/applications/${applicationId}/decision`,
      payload
    );
    return response.data;
  },

  async recordOfferDecision(
    applicationId: string,
    payload: {
      decision: 'offer_accepted' | 'offer_declined';
      reason?: string;
    }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/recruitment/applications/${applicationId}/offer-decision`,
      payload
    );
    return response.data;
  },

  async completeHiring(
    applicationId: string,
    payload: {
      joiningDate?: string;
      department?: string;
      designation?: string;
      branch?: string;
      workingSite?: string;
      shift?: string;
      reportingManagerId?: string;
      reportingManagerName?: string;
      employeeCode?: string;
      probationMonths?: number;
      ctc?: number;
      basicSalary?: number;
      grossSalary?: number;
      hra?: number;
      conveyance?: number;
      specialAllowance?: number;
      officialEmail?: string;
      password?: string;
      pfApplicable?: boolean;
      ptApplicable?: boolean;
    }
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/recruitment/applications/${applicationId}/complete-hiring`,
      payload
    );
    return response.data;
  },
};

export const letterService = {
  async getPrefill(params: {
    type: 'offer' | 'appointment' | 'confirmation' | 'termination';
    applicationId?: string;
    employeeId?: string;
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/letters/prefill', { params });
    return response.data;
  },

  async generateLetter(payload: {
    type: 'offer' | 'appointment' | 'confirmation' | 'termination';
    applicationId?: string;
    employeeId?: string;
    fields: Record<string, any>;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/letters/generate', payload);
    return response.data;
  },

  async getLetters(params?: {
    applicationId?: string;
    employeeId?: string;
    type?: string;
  }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/letters', { params });
    return response.data;
  },

  getDownloadUrl(letterId: string): string {
    const token = localStorage.getItem('hrms_auth_token') || '';
    return `${API_BASE_URL}/letters/${letterId}/download?token=${encodeURIComponent(token)}`;
  },

  async downloadLetterPdf(letterId: string): Promise<Blob> {
    const response = await api.get(`/letters/${letterId}/download`, {
      responseType: 'blob',
    });
    return response.data;
  },
};

export const expenseService = {
  async getClaims(params?: {
    employeeId?: string;
    status?: string;
    category?: string;
    search?: string;
    page?: number;
    limit?: number;
    paginated?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/expenses', { params });
    return response.data;
  },

  async submit(payload: { title: string; category: string; amount: number; date: string; receiptUrl?: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/expenses/claim', payload);
    return response.data;
  },

  async updateStatus(id: string, status: 'approved' | 'rejected' | 'paid'): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/expenses/${id}/status`, { status });
    return response.data;
  },
};

export const taskService = {
  async getTasks(params?: {
    status?: string;
    priority?: string;
    department?: string;
    assignedToMe?: boolean;
    search?: string;
    employeeId?: string;
  }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/tasks', { params });
    // Filter out locally deleted task IDs so stale cache/polling never resurrects deleted items
    try {
      const saved = localStorage.getItem('cmk_hrms_deleted_task_ids');
      if (saved && response.data?.data && Array.isArray(response.data.data)) {
        const deletedIds = new Set(JSON.parse(saved));
        response.data.data = response.data.data.filter((t: any) => !deletedIds.has(t.id));
      }
    } catch (e) {}
    return response.data;
  },

  async getTask(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/tasks/${id}`);
    return response.data;
  },

  async create(payload: {
    title: string;
    description?: string;
    priority?: string;
    deadline?: string;
    dueDate?: string;
    assignedTo?: string;
    assignedToId?: string;
    attachments?: string[];
    taskType?: string;
    subtasks?: string[];
    projectId?: string | null;
    memberIds?: string[];
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/tasks', payload);
    return response.data;
  },

  async update(id: string, payload: Partial<TaskItem>): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/tasks/${id}`, payload);
    return response.data;
  },

  async updateStatus(id: string, status: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/tasks/${id}/status`, { status });
    return response.data;
  },

  async addComment(id: string, message: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/tasks/${id}/comments`, { message });
    return response.data;
  },

  async uploadAttachments(id: string, formData: FormData): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/tasks/${id}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async toggle(id: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/tasks/${id}/toggle`);
    return response.data;
  },

  async updateReview(id: string, status: 'approved' | 'changes_requested'): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/tasks/${id}/review`, { status });
    return response.data;
  },

  async toggleSubtask(subtaskId: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/tasks/subtasks/${subtaskId}/toggle`);
    return response.data;
  },

  async delete(id: string): Promise<ApiResponse<any>> {
    try {
      const response = await api.delete<ApiResponse<any>>(`/tasks/${id}`);
      return response.data;
    } catch (err: any) {
      // If endpoint returns 404 because remote deployment is pending update, accept tombstone gracefully
      if (err.response?.status === 404) {
        return { success: true, data: { id, localTombstone: true }, message: 'Task deleted' };
      }
      throw err;
    }
  },

  async bulkDelete(ids: string[]): Promise<ApiResponse<any>> {
    if (!ids || ids.length === 0) return { success: true, data: { ids: [] }, message: 'No tasks to delete' };
    try {
      const response = await api.post<ApiResponse<any>>('/tasks/bulk-delete', { ids });
      return response.data;
    } catch (err: any) {
      // Fallback: try individual DELETE requests or handle remote 404 gracefully
      try {
        const results = await Promise.allSettled(ids.map((id) => api.delete(`/tasks/${id}`)));
        const allNotFound = results.every(
          (r) => r.status === 'rejected' && (r.reason as any)?.response?.status === 404
        );
        if (allNotFound || err.response?.status === 404) {
          return { success: true, data: { ids, localTombstone: true }, message: `${ids.length} tasks removed` };
        }
        return { success: true, data: { ids }, message: `${ids.length} tasks deleted` };
      } catch (innerErr) {
        if (err.response?.status === 404) {
          return { success: true, data: { ids, localTombstone: true }, message: `${ids.length} tasks removed` };
        }
        throw err;
      }
    }
  },
};

export const notificationService = {
  async list(params?: { unread?: boolean; limit?: number; page?: number; type?: string }): Promise<ApiResponse<{ notifications: any[]; total?: number; page?: number; limit?: number; totalPages?: number; unreadCount: number }>> {
    const response = await api.get<ApiResponse<{ notifications: any[]; total?: number; page?: number; limit?: number; totalPages?: number; unreadCount: number }>>('/notifications', { params });
    return response.data;
  },

  async unreadCount(): Promise<ApiResponse<{ count: number }>> {
    const response = await api.get<ApiResponse<{ count: number }>>('/notifications/unread-count');
    return response.data;
  },

  async markRead(id: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/notifications/${id}/read`);
    return response.data;
  },

  async markAllRead(): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>('/notifications/read-all');
    return response.data;
  },

  async delete(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/notifications/${id}`);
    return response.data;
  },

  async getPreferences(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/notifications/preferences');
    return response.data;
  },

  async updatePreferences(data: any): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>('/notifications/preferences', data);
    return response.data;
  },
};

export const projectService = {
  async getProjects(params?: { status?: string; search?: string; department?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/projects', { params });
    return response.data;
  },

  async getProject(id: string): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>(`/projects/${id}`);
    return response.data;
  },

  async create(payload: {
    name: string;
    description?: string;
    status?: string;
    color?: string;
    department?: string;
    ownerId?: string;
    deadline?: string;
    startDate?: string;
    memberIds?: string[];
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/projects', payload);
    return response.data;
  },

  async update(id: string, payload: Record<string, any>): Promise<ApiResponse<any>> {
    const response = await api.put<ApiResponse<any>>(`/projects/${id}`, payload);
    return response.data;
  },

  async delete(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/projects/${id}`);
    return response.data;
  },

  async addMembers(id: string, memberIds: string[]): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/projects/${id}/members`, { memberIds });
    return response.data;
  },

  async removeMember(id: string, employeeId: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/projects/${id}/members/${employeeId}`);
    return response.data;
  },
};

export const documentService = {
  async upload(formData: FormData): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async uploadDocument(formData: FormData): Promise<ApiResponse<any>> {
    return this.upload(formData);
  },

  async getDocuments(params?: { category?: string; employeeId?: string }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/documents', { params });
    return response.data;
  },

  async generateLetter(payload: {
    templateType: 'offer' | 'appointment' | 'relieving' | 'experience';
    employeeName: string;
    designation: string;
    department?: string;
    joiningDate?: string;
    relievingDate?: string;
    ctcAmount?: string;
  }): Promise<string> {
    const response = await api.post('/documents/generate-letter', payload, {
      responseType: 'text',
    });
    return response.data;
  },

  async verifyDocument(id: string, status: 'verified' | 'rejected' | 'pending'): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/documents/${id}/verify`, { status });
    return response.data;
  },

  async deleteDocument(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/documents/${id}`);
    return response.data;
  },

  getDownloadUrl(id: string): string {
    const token = typeof window !== 'undefined' ? localStorage.getItem('hrms_auth_token') : '';
    return `${API_BASE_URL}/documents/${id}/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },

  getViewUrl(id: string): string {
    const token = typeof window !== 'undefined' ? localStorage.getItem('hrms_auth_token') : '';
    return `${API_BASE_URL}/documents/${id}/view${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  },
};

export { employeeDocumentService } from './employeeDocumentService';

export const exportService = {
  async downloadEmployeesCsv(): Promise<void> {
    const response = await api.get('/export/employees', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cmk_employees_master_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async downloadPayrollRegisterCsv(month?: string, year?: number): Promise<void> {
    const response = await api.get('/export/payroll/register', {
      params: { month, year },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cmk_salary_register_${month || 'current'}_${year || new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async downloadNeftBatch(month?: string, year?: number): Promise<void> {
    const response = await api.get('/export/payroll/neft', {
      params: { month, year },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cmk_neft_batch_${month || 'current'}_${year || new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async downloadAttendanceCsv(month?: string, year?: number): Promise<void> {
    const response = await api.get('/export/attendance', {
      params: { month, year },
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cmk_attendance_register_${month || 'current'}_${year || new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async downloadCtcStructureExcel(params: {
    employeeId?: string;
    employeeName?: string;
    period?: string;
    monthlyCtc?: number;
    basicDa?: number;
    bonusAnnual?: number;
  }): Promise<void> {
    const response = await api.post('/export/ctc-structure', params, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(
      new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
    );
    const link = document.createElement('a');
    link.href = url;
    const safeName = (params.employeeName || 'Employee').replace(/[^a-zA-Z0-9_-]/g, '_');
    link.setAttribute('download', `CTC_Structure_${safeName}.xlsx`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  downloadTallyXml(records: any[], month?: string, year?: number): void {
    const cycle = `${month || 'Current'}_${year || new Date().getFullYear()}`;
    const dateStr = getISTDateString();

    let totalGross = 0;
    let totalNet = 0;
    let totalPf = 0;
    let totalEsic = 0;
    let totalPt = 0;
    let totalTds = 0;

    (records || []).forEach((r) => {
      totalGross += Number(r.grossSalary) || 0;
      totalNet += Number(r.netSalary) || 0;
      totalPf += Number(r.pf) || 0;
      totalEsic += Number(r.esic) || 0;
      totalPt += Number(r.pt) || 0;
      totalTds += Number(r.tds) || 0;
    });

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Payroll" ACTION="Create">
            <DATE>${dateStr.replace(/-/g, '')}</DATE>
            <VOUCHERTYPENAME>Payroll</VOUCHERTYPENAME>
            <NARRATION>CMK HRMS Payroll Journal for ${cycle} (Workforce count: ${records.length})</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Salaries and Wages Expense</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${totalGross.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>HDFC Operating Bank Account</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${totalNet.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Provident Fund Payable</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${totalPf.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>ESIC Payable</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${totalEsic.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Professional Tax Payable</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${totalPt.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>TDS on Salaries Payable</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${totalTds.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;

    const blob = new Blob([xml], { type: 'application/xml' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cmk_tally_payroll_${cycle}.xml`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  downloadZohoBooksCsv(records: any[], month?: string, year?: number): void {
    const cycle = `${month || 'Current'}_${year || new Date().getFullYear()}`;
    const today = getISTDateString();
    
    let totalGross = 0;
    let totalNet = 0;
    let totalPf = 0;
    let totalEsic = 0;
    let totalPt = 0;
    let totalTds = 0;

    (records || []).forEach((r) => {
      totalGross += Number(r.grossSalary) || 0;
      totalNet += Number(r.netSalary) || 0;
      totalPf += Number(r.pf) || 0;
      totalEsic += Number(r.esic) || 0;
      totalPt += Number(r.pt) || 0;
      totalTds += Number(r.tds) || 0;
    });

    const csvRows = [
      ['Date', 'Journal Number', 'Reference Number', 'Notes', 'Account', 'Debit', 'Credit'],
      [today, `JRN-${cycle}`, `HRMS-${cycle}`, `CMK Payroll for ${cycle}`, 'Salaries & Wages Expense', totalGross.toFixed(2), '0.00'],
      [today, `JRN-${cycle}`, `HRMS-${cycle}`, 'Bank Disbursal', 'HDFC Operating Bank Account', '0.00', totalNet.toFixed(2)],
      [today, `JRN-${cycle}`, `HRMS-${cycle}`, 'Employee PF Contribution', 'Provident Fund Payable', '0.00', totalPf.toFixed(2)],
      [today, `JRN-${cycle}`, `HRMS-${cycle}`, 'Employee ESIC Contribution', 'ESIC Payable', '0.00', totalEsic.toFixed(2)],
      [today, `JRN-${cycle}`, `HRMS-${cycle}`, 'Professional Tax Deductions', 'Professional Tax Payable', '0.00', totalPt.toFixed(2)],
      [today, `JRN-${cycle}`, `HRMS-${cycle}`, 'TDS Deductions', 'TDS on Salary Payable', '0.00', totalTds.toFixed(2)],
    ];

    const csvContent = csvRows.map((row) => row.map((val) => `"${val}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `cmk_zoho_books_journal_${cycle}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const employeeMasterService = {
  async getMaster(idOrCode: string): Promise<ApiResponse<{ employee: BackendEmployee; master: EmployeeMasterData }>> {
    const response = await api.get<ApiResponse<{ employee: BackendEmployee; master: EmployeeMasterData }>>(
      `/employee-masters/${encodeURIComponent(idOrCode)}`
    );
    if (response.data?.data) {
      if (response.data.data.employee?.avatar) {
        response.data.data.employee.avatar = resolveAvatarUrl(response.data.data.employee.avatar);
      }
      if (response.data.data.master?.avatar) {
        response.data.data.master.avatar = resolveAvatarUrl(response.data.data.master.avatar);
      }
    }
    return response.data;
  },

  async updateMaster(idOrCode: string, payload: Partial<EmployeeMasterData>): Promise<ApiResponse<EmployeeMasterData>> {
    const response = await api.patch<ApiResponse<EmployeeMasterData>>(
      `/employee-masters/${encodeURIComponent(idOrCode)}`,
      payload
    );
    if (response.data?.data?.avatar) {
      response.data.data.avatar = resolveAvatarUrl(response.data.data.avatar);
    }
    return response.data;
  },

  async getPendingTracker(params?: {
    department?: string;
    status?: string;
    search?: string;
    missingSection?: string;
  }): Promise<ApiResponse<{ metrics: MasterTrackerMetrics; records: MasterTrackerRecord[] }>> {
    const response = await api.get<ApiResponse<{ metrics: MasterTrackerMetrics; records: MasterTrackerRecord[] }>>(
      '/employee-masters/pending-tracker',
      { params }
    );
    return response.data;
  },

  async verifyMaster(
    idOrCode: string,
    status: 'verified' | 'rejected' | 'in_review',
    notes?: string,
    rejectionReason?: string
  ): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/employee-masters/${encodeURIComponent(idOrCode)}/verify`,
      { status, notes, rejectionReason }
    );
    return response.data;
  },

  async sendReminder(idOrCode: string, note?: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(
      `/employee-masters/${encodeURIComponent(idOrCode)}/remind`,
      { note }
    );
    return response.data;
  },
};

export const darApi = {
  async submitDAR(payload: any): Promise<ApiResponse<DailyActivityReport>> {
    const response = await api.post<ApiResponse<DailyActivityReport>>('/dar/submit', payload);
    return response.data;
  },

  async getDARs(params?: {
    date?: string;
    startDate?: string;
    endDate?: string;
    department?: string;
    employeeId?: string;
    status?: string;
    scope?: 'mine' | 'team' | 'all';
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<DailyActivityReport[]>> {
    const response = await api.get<ApiResponse<DailyActivityReport[]>>('/dar', { params });
    return response.data;
  },

  async getMyDARs(params?: { date?: string; startDate?: string; endDate?: string; status?: string }): Promise<ApiResponse<DailyActivityReport[]>> {
    const response = await api.get<ApiResponse<DailyActivityReport[]>>('/dar/mine', { params });
    return response.data;
  },

  async getDARById(id: string): Promise<ApiResponse<DailyActivityReport>> {
    const response = await api.get<ApiResponse<DailyActivityReport>>(`/dar/${id}`);
    return response.data;
  },

  async getPendingDARs(date?: string, department?: string): Promise<ApiResponse<PendingDARRecord[]>> {
    const response = await api.get<ApiResponse<PendingDARRecord[]>>('/dar/pending', { params: { date, department } });
    return response.data;
  },

  async getDARSummary(date?: string): Promise<ApiResponse<DARSummaryMetrics>> {
    const response = await api.get<ApiResponse<DARSummaryMetrics>>('/dar/summary', { params: { date } });
    return response.data;
  },

  async reviewDAR(id: string, payload: { status?: string; remarks?: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/dar/${id}/review`, payload);
    return response.data;
  },

  async rejectDAR(id: string, payload: { rejectionReason: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/dar/${id}/reject`, payload);
    return response.data;
  },

  async getDARTrends(params?: { startDate?: string; endDate?: string; groupBy?: 'day' | 'department' }): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/dar/trends', { params });
    return response.data;
  },

  async sendReminder(employeeId: string, date?: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/dar/remind', { employeeId, date });
    return response.data;
  },
};

export const eventService = {
  async getEvents(params?: { eventType?: string; status?: string; search?: string }): Promise<ApiResponse<CompanyEvent[]>> {
    const response = await api.get<ApiResponse<CompanyEvent[]>>('/events', { params });
    return response.data;
  },

  async createEvent(payload: Partial<CompanyEvent>): Promise<ApiResponse<CompanyEvent>> {
    const response = await api.post<ApiResponse<CompanyEvent>>('/events', payload);
    return response.data;
  },

  async updateEvent(id: string, payload: Partial<CompanyEvent>): Promise<ApiResponse<CompanyEvent>> {
    const response = await api.put<ApiResponse<CompanyEvent>>(`/events/${id}`, payload);
    return response.data;
  },

  async deleteEvent(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/events/${id}`);
    return response.data;
  },

  async rsvpEvent(id: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>(`/events/${id}/rsvp`);
    return response.data;
  },

  async getCelebrationsSummary(params?: { days?: number; department?: string; branch?: string }): Promise<ApiResponse<CelebrationsSummary>> {
    const response = await api.get<ApiResponse<CelebrationsSummary>>('/events/celebrations/summary', { params });
    return response.data;
  },

  async getAchievements(params?: { employeeId?: string; category?: string }): Promise<ApiResponse<EmployeeAchievement[]>> {
    const response = await api.get<ApiResponse<EmployeeAchievement[]>>('/events/achievements', { params });
    return response.data;
  },

  async createAchievement(payload: Partial<EmployeeAchievement>): Promise<ApiResponse<EmployeeAchievement>> {
    const response = await api.post<ApiResponse<EmployeeAchievement>>('/events/achievements', payload);
    return response.data;
  },
};

export const personalTodoService = {
  async getTodos(params?: { status?: string; category?: string; priority?: string }): Promise<ApiResponse<PersonalTodoItem[]>> {
    const response = await api.get<ApiResponse<PersonalTodoItem[]>>('/personal-todos', { params });
    return response.data;
  },

  async createTodo(payload: {
    title: string;
    description?: string;
    category?: string;
    priority?: string;
    dueDate?: string;
    dueTime?: string;
  }): Promise<ApiResponse<PersonalTodoItem>> {
    const response = await api.post<ApiResponse<PersonalTodoItem>>('/personal-todos', payload);
    return response.data;
  },

  async updateTodo(id: string, payload: Partial<PersonalTodoItem>): Promise<ApiResponse<PersonalTodoItem>> {
    const response = await api.patch<ApiResponse<PersonalTodoItem>>(`/personal-todos/${id}`, payload);
    return response.data;
  },

  async toggleTodo(id: string): Promise<ApiResponse<PersonalTodoItem>> {
    const response = await api.patch<ApiResponse<PersonalTodoItem>>(`/personal-todos/${id}/toggle`);
    return response.data;
  },

  async deleteTodo(id: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/personal-todos/${id}`);
    return response.data;
  },

  async clearCompleted(): Promise<ApiResponse<{ deletedCount: number }>> {
    const response = await api.post<ApiResponse<{ deletedCount: number }>>('/personal-todos/clear-completed');
    return response.data;
  },

  async reorderTodos(items: { id: string; order: number }[]): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/personal-todos/reorder', { items });
    return response.data;
  },
};

export interface IntegrationDeviceItem {
  id: string;
  deviceId: string;
  deviceName: string;
  apiKeyPrefix: string;
  status: string;
  connectionState: 'online' | 'offline';
  agentVersion: string;
  hostname: string;
  osInfo: string;
  ipAddress: string;
  lastSeenAt: string | null;
  lastSuccessfulSyncAt: string | null;
  recordsSynced: number;
  pendingRecords: number;
  unresolvedErrors: number;
  totalRuns: number;
  syncRequested: boolean;
  createdAt: string;
}

export interface SyncLogItem {
  id: string;
  companyId: string;
  deviceId: string;
  integrationDeviceId?: string;
  requestId: string;
  startedAt: string;
  completedAt?: string | null;
  recordsReceived: number;
  recordsInserted: number;
  recordsDuplicate: number;
  recordsRejected: number;
  errorCount: number;
  status: string;
  errorMessage?: string | null;
  cursorBefore?: string | null;
  cursorAfter?: string | null;
}

export interface SyncErrorItem {
  id: string;
  companyId: string;
  deviceId: string;
  sourceRecordId?: string | null;
  employeeCode?: string | null;
  errorCode: string;
  errorMessage: string;
  rawData?: string | null;
  receivedAt: string;
  resolved: boolean;
  resolvedAt?: string | null;
  resolvedNotes?: string | null;
}

export const integrationService = {
  async getDevices(): Promise<ApiResponse<IntegrationDeviceItem[]>> {
    const response = await api.get<ApiResponse<IntegrationDeviceItem[]>>('/integrations/devices');
    return response.data;
  },

  async getDevice(id: string): Promise<ApiResponse<IntegrationDeviceItem & { syncLogs: SyncLogItem[]; syncErrors: SyncErrorItem[] }>> {
    const response = await api.get<ApiResponse<any>>(`/integrations/devices/${id}`);
    return response.data;
  },

  async registerDevice(data: { deviceId: string; deviceName: string }): Promise<ApiResponse<IntegrationDeviceItem & { apiKey: string }>> {
    const response = await api.post<ApiResponse<any>>('/integrations/devices', data);
    return response.data;
  },

  async updateDevice(id: string, data: { deviceName?: string; status?: string }): Promise<ApiResponse<IntegrationDeviceItem>> {
    const response = await api.patch<ApiResponse<IntegrationDeviceItem>>(`/integrations/devices/${id}`, data);
    return response.data;
  },

  async deleteDevice(id: string): Promise<ApiResponse<null>> {
    const response = await api.delete<ApiResponse<null>>(`/integrations/devices/${id}`);
    return response.data;
  },

  async regenerateKey(id: string): Promise<ApiResponse<{ deviceId: string; apiKey: string; apiKeyPrefix: string; message: string }>> {
    const response = await api.post<ApiResponse<any>>(`/integrations/devices/${id}/regenerate-key`);
    return response.data;
  },

  async requestSync(id: string): Promise<ApiResponse<{ deviceId: string; syncRequested: boolean }>> {
    const response = await api.post<ApiResponse<any>>(`/integrations/devices/${id}/sync-request`);
    return response.data;
  },

  async getSyncLogs(params?: { deviceId?: string; status?: string; take?: number; skip?: number }): Promise<ApiResponse<{ total: number; logs: SyncLogItem[] }>> {
    const response = await api.get<ApiResponse<{ total: number; logs: SyncLogItem[] }>>('/integrations/sync-logs', { params });
    return response.data;
  },

  async getSyncErrors(params?: { deviceId?: string; resolved?: boolean; take?: number; skip?: number }): Promise<ApiResponse<{ total: number; errors: SyncErrorItem[] }>> {
    const response = await api.get<ApiResponse<{ total: number; errors: SyncErrorItem[] }>>('/integrations/sync-errors', { params });
    return response.data;
  },

  async resolveSyncError(id: string, notes?: string): Promise<ApiResponse<SyncErrorItem>> {
    const response = await api.post<ApiResponse<SyncErrorItem>>(`/integrations/sync-errors/${id}/resolve`, { notes });
    return response.data;
  },
};

export const faceService = {
  async getSummary(): Promise<ApiResponse<FaceKioskSummary>> {
    const response = await api.get<ApiResponse<FaceKioskSummary>>('/face/summary');
    return response.data;
  },

  async getEmployees(params?: { search?: string; take?: number }): Promise<ApiResponse<FaceEmployeeItem[]>> {
    const response = await api.get<ApiResponse<FaceEmployeeItem[]>>('/face/employees', { params });
    if (response.data?.data && Array.isArray(response.data.data)) {
      response.data.data = response.data.data.map((emp) => ({
        ...emp,
        avatar: resolveAvatarUrl(emp.avatar),
        profileImage: resolveAvatarUrl(emp.profileImage || emp.avatar),
        facePhotoUrl: emp.facePhotoUrl ? resolveAvatarUrl(emp.facePhotoUrl) : null,
      }));
    }
    return response.data;
  },

  async getEnrolled(): Promise<ApiResponse<FaceEmployeeItem[]>> {
    const response = await api.get<ApiResponse<FaceEmployeeItem[]>>('/face/enrolled');
    if (response.data?.data && Array.isArray(response.data.data)) {
      response.data.data = response.data.data.map((emp) => ({
        ...emp,
        avatar: resolveAvatarUrl(emp.avatar),
        profileImage: resolveAvatarUrl(emp.profileImage || emp.avatar),
        facePhotoUrl: emp.facePhotoUrl ? resolveAvatarUrl(emp.facePhotoUrl) : null,
      }));
    }
    return response.data;
  },

  async enrollFace(formData: FormData): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/face/enroll', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async unenrollFace(employeeId: string): Promise<ApiResponse<any>> {
    const response = await api.delete<ApiResponse<any>>(`/face/enroll/${employeeId}`);
    return response.data;
  },

  async getBiometricAudit(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/face/audit-biometrics');
    return response.data;
  },

  async cleanupDuplicateEnrollments(payload: { employeeIds?: string[]; resetAllDuplicates?: boolean }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/face/cleanup-duplicate-enrollments', payload);
    return response.data;
  },

  async getPunchReview(params?: { limit?: number }): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/face/punch-review', { params });
    return response.data;
  },

  async reassignPunch(payload: {
    punchLogId: string;
    targetEmployeeId?: string;
    reason: string;
    deleteOnly?: boolean;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/face/reassign-punch', payload);
    return response.data;
  },
};

export interface FingerprintEnrolledItem {
  employeeId: string;
  employeeCode: string;
  name: string;
  email?: string;
  avatar?: string;
  department?: string;
  designation?: string;
  totalPunches: number;
  lastPunchAt?: string | null;
  enrolledFingers: {
    index: number;
    name: string;
    quality: number;
    enrolledAt: string;
  }[];
}

export const fingerprintService = {
  async getEnrolled(): Promise<ApiResponse<FingerprintEnrolledItem[]>> {
    const response = await api.get<ApiResponse<FingerprintEnrolledItem[]>>('/fingerprint/enrolled');
    if (response.data?.data && Array.isArray(response.data.data)) {
      response.data.data = response.data.data.map((emp) => ({
        ...emp,
        avatar: resolveAvatarUrl(emp.avatar),
      }));
    }
    return response.data;
  },

  async getSummary(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/fingerprint/summary');
    return response.data;
  },

  async unenroll(employeeId: string, fingerIndex?: number): Promise<ApiResponse<any>> {
    const url = fingerIndex !== undefined
      ? `/fingerprint/enroll/${employeeId}?fingerIndex=${fingerIndex}`
      : `/fingerprint/enroll/${employeeId}`;
    const response = await api.delete<ApiResponse<any>>(url);
    return response.data;
  },
};

// ==================== DASHBOARD AGGREGATION ====================
export interface AttendanceTrendPoint {
  date: string;
  label: string;
  present: number;
  late: number;
  absent: number;
  onLeave: number;
  onTimePct: number;
}

export interface DashboardWorkforceStats {
  totalEmployees: number;
  presentCount: number;
  lateCount: number;
  halfDayCount: number;
  absentCount: number;
  onLeaveCount: number;
  workingEmployeesCount: number;
  dailyWorkingPayroll: number;
  dailyWorkingPayrollFormatted: string;
  totalDailyPayrollBudget: number;
  totalDailyPayrollBudgetFormatted: string;
  pendingRegularizations: number;
}

export interface CompanyDashboardOverview {
  generatedAt: string;
  scope: 'company';
  workforce: DashboardWorkforceStats;
  headcount: { total: number; active: number; onLeave: number; probation: number; byStatus: Record<string, number> };
  departments: {
    total: number;
    list: Array<{ id: string; name: string; code: string; hod: string; hodDesignation: string; membersCount: number; pct: number; status: string }>;
  };
  branches: {
    count: number;
    online: number;
    list: Array<{ id: string; name: string; code: string; city: string | null; status: string; employeeCount: number }>;
  };
  newJoiners: {
    thisMonth: number;
    list: Array<{ id: string; employeeCode: string; name: string; avatar: string | null; department: string; designation: string; branch: string; joiningDate: string }>;
  };
  leaves: {
    pending: number;
    approved?: number;
    rejected?: number;
    total?: number;
  };
  payroll: {
    month: string | null;
    year: number | null;
    period: string;
    headcount: number;
    totalGross: number;
    totalNet: number;
    totalGrossFormatted: string;
    totalNetFormatted: string;
    status: string;
    source: 'payslips' | 'projected';
    totalCtc?: number;
    totalCtcFormatted?: string;
    totalDeductions?: number;
    totalDeductionsFormatted?: string;
    deductions?: {
      employerPf: number;
      employerPfFormatted?: string;
      employeePf: number;
      employeePfFormatted?: string;
      diwaliBonus: number;
      diwaliBonusFormatted?: string;
      pt: number;
      ptFormatted?: string;
      otherDeductions: number;
      otherDeductionsFormatted?: string;
      total: number;
      totalFormatted?: string;
    };
  };
  attendanceTrend: AttendanceTrendPoint[];
  recruitment: { openings: number; totalCandidates: number; funnel: Array<{ stage: string; count: number }> };
  assets: { total: number; inUse: number; available: number; underRepair: number };
  expenses: { pending: number; pendingAmount: number; pendingAmountFormatted: string };
  tasks: { total: number; todo: number; inProgress: number; underReview: number; completed: number };
  dar: {
    pendingReview: number;
    submittedToday?: number;
    expectedToday?: number;
    notSubmitted?: number;
    late?: number;
    rejected?: number;
    reviewed?: number;
    complianceRate?: number;
    latestSubmissions?: Array<any>;
    trend?: Array<any>;
  };
  attendanceOps: { pendingRegularizations: number };
  events: { upcoming: Array<{ id: string; title: string; type: string; date: string; venue: string | null }> };
  audit: { recent: Array<{ id: string; event: string; at: string; by: string }> };
}

export interface ManagerDashboardOverview {
  generatedAt: string;
  scope: 'team';
  department: string | null;
  workforce?: any;
  team: {
    size: number;
    present: number;
    late: number;
    onLeave: number;
    absent: number;
    members: Array<{ id: string; employeeCode: string; name: string; avatar: string | null; designation: string; department: string; status: string; punchIn: string | null }>;
  };
  approvals: { pendingLeaves: number; pendingDar: number; pendingExpenses: number; pendingExpensesAmount: number };
  tasks: { pending: number };
  attendanceTrend: AttendanceTrendPoint[];
}

export interface EmployeeDashboardOverview {
  generatedAt: string;
  scope: 'self';
  attendance: any;
  leaveBalances: Array<{ type: string; name: string; allocated: number; used: number; remaining: number; pending: number }>;
  leaves: { pending: number };
  payslip: { month: string; year: number; netSalary: number; netSalaryFormatted: string; grossSalary: number; status: string } | null;
  tasks: { total: number; todo: number; inProgress: number; underReview: number; completed: number };
  attendanceTrend: AttendanceTrendPoint[];
  expenses: { total: number; totalAmount: number };
  assets: { assigned: number };
}

export const dashboardService = {
  async getOverview(): Promise<ApiResponse<CompanyDashboardOverview>> {
    const response = await api.get<ApiResponse<CompanyDashboardOverview>>('/dashboard/overview');
    return response.data;
  },

  /** Critical KPI stats (<20ms) for instant first paint */
  async getOverviewStats(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/dashboard/overview/stats');
    return response.data;
  },

  /** Overview charts (attendance trend + recruitment funnel) */
  async getOverviewCharts(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/dashboard/overview/charts');
    return response.data;
  },

  /** Department & branch breakdown */
  async getOverviewDepartments(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/dashboard/overview/departments');
    return response.data;
  },

  /** Recent activity, new joiners, upcoming events */
  async getOverviewActivity(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/dashboard/overview/activity');
    return response.data;
  },

  async getManagerOverview(department?: string): Promise<ApiResponse<ManagerDashboardOverview>> {
    const response = await api.get<ApiResponse<ManagerDashboardOverview>>('/dashboard/manager', {
      params: department ? { department } : undefined,
    });
    return response.data;
  },

  async getMyOverview(): Promise<ApiResponse<EmployeeDashboardOverview>> {
    const response = await api.get<ApiResponse<EmployeeDashboardOverview>>('/dashboard/me');
    return response.data;
  },
};

export const attendancePermissionService = {
  async getMyBalance(month?: number, year?: number): Promise<PermissionBalanceResponse> {
    const response = await api.get<ApiResponse<PermissionBalanceResponse>>('/attendance-permissions/my-balance', {
      params: { month, year },
    });
    return response.data.data;
  },

  async apply(data: {
    type: 'late_coming' | 'early_going';
    date: string;
    durationMinutes?: number;
    expectedTime?: string;
    reason: string;
  }): Promise<AttendancePermissionItem> {
    const response = await api.post<ApiResponse<AttendancePermissionItem>>('/attendance-permissions/apply', data);
    return response.data.data;
  },

  async list(params?: {
    employeeId?: string;
    month?: number;
    year?: number;
    status?: string;
    type?: string;
    scope?: string;
    subordinates?: boolean;
  }): Promise<AttendancePermissionItem[]> {
    const response = await api.get<ApiResponse<AttendancePermissionItem[]>>('/attendance-permissions', { params });
    return response.data.data;
  },

  async updateStatus(
    id: string,
    status: 'approved' | 'rejected' | 'pending_hr' | string,
    rejectionReason?: string,
    action?: string,
    remarks?: string
  ): Promise<AttendancePermissionItem> {
    const response = await api.patch<ApiResponse<AttendancePermissionItem>>(`/attendance-permissions/${id}/status`, {
      status,
      rejectionReason,
      action,
      remarks,
    });
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/attendance-permissions/${id}`);
  },
};

export const auditService = {
  getAuditLogs: adminService.getAuditLogs,
  getAuditLogById: adminService.getAuditLogById,
  getAuditStats: adminService.getAuditStats,
  exportAuditLogs: adminService.exportAuditLogs,
};

export interface ReportScheduleItem {
  id: string;
  companyId: string;
  reportType: string;
  enabled: boolean;
  sendTime: string;
  timezone: string;
  toEmails: string[];
  ccEmails: string[];
  mode: string;
  sendOnHolidays: boolean;
  updatedById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportRunLogItem {
  id: string;
  companyId: string;
  reportType: string;
  reportDate: string;
  scheduledFor: string;
  status: 'sending' | 'sent' | 'failed' | 'skipped';
  attempts: number;
  recipients: string[];
  messageId?: string | null;
  attachmentName?: string | null;
  summaryJson?: any;
  error?: string | null;
  startedAt: string;
  sentAt?: string | null;
  triggeredBy: 'cron_http' | 'timer' | 'manual' | 'test' | 'retry';
  createdAt: string;
  updatedAt: string;
}

export interface ReportDiagnosticsItem {
  mailEnabled: boolean;
  mailDryRun: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUserConfigured: boolean;
  smtpUserMasked: string | null;
  smtpPassConfigured: boolean;
  cronSecretConfigured: boolean;
  mailFrom: string;
  mailReplyTo: string;
  recentErrors: ReportRunLogItem[];
  lastTestAudit?: {
    event: string;
    result: string;
    summary: string;
    createdAt: string;
    metadata?: any;
  } | null;
}

export const reportScheduleService = {
  async getDailyAttendanceSchedule(): Promise<ApiResponse<ReportScheduleItem>> {
    const response = await api.get<ApiResponse<ReportScheduleItem>>('/admin/report-schedules/daily-attendance');
    return response.data;
  },

  async updateDailyAttendanceSchedule(payload: {
    enabled?: boolean;
    sendTime?: string;
    toEmails?: string[];
    ccEmails?: string[];
    mode?: string;
    sendOnHolidays?: boolean;
  }): Promise<ApiResponse<ReportScheduleItem>> {
    const response = await api.put<ApiResponse<ReportScheduleItem>>('/admin/report-schedules/daily-attendance', payload);
    return response.data;
  },

  async sendDailyAttendanceTest(): Promise<ApiResponse<{ status: string; messageId?: string; recipient: string }>> {
    const response = await api.post<ApiResponse<any>>('/admin/report-schedules/daily-attendance/test');
    return response.data;
  },

  async runDailyAttendanceManual(payload: { confirm: boolean; force?: boolean }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/admin/report-schedules/daily-attendance/run', payload);
    return response.data;
  },

  async getDailyAttendanceHistory(): Promise<ApiResponse<ReportRunLogItem[]>> {
    const response = await api.get<ApiResponse<ReportRunLogItem[]>>('/admin/report-schedules/daily-attendance/history');
    return response.data;
  },

  async getDailyAttendanceDiagnostics(): Promise<ApiResponse<ReportDiagnosticsItem>> {
    const response = await api.get<ApiResponse<ReportDiagnosticsItem>>('/admin/report-schedules/daily-attendance/diagnostics');
    return response.data;
  },

  async verifyDailyAttendanceSmtp(): Promise<ApiResponse<{ verified: boolean; message?: string; fault?: string; code?: string; details?: any }>> {
    const response = await api.post<ApiResponse<any>>('/admin/report-schedules/daily-attendance/verify-smtp');
    return response.data;
  },
};

export * from './appVersionService';

export default api;