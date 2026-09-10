import axios from 'axios';

// Centralized Axios instance configured for CMK HRMS Express + Prisma REST API
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api/v1',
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

// Response interceptor to handle common errors and token invalidation
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('hrms_auth_token');
      localStorage.removeItem('hrms_user_data');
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
  reporting_manager: string;
  joining_date: string;
  phone: string;
  shift: string;
  status: string;
  role: string;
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

    if (response.data.success && response.data.data.token) {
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
    return response.data;
  },
};

export const employeeService = {
  async getEmployees(params?: { department?: string; status?: string; search?: string }): Promise<ApiResponse<BackendEmployee[]>> {
    const response = await api.get<ApiResponse<BackendEmployee[]>>('/employees', { params });
    return response.data;
  },

  async getEmployeeById(id: string): Promise<ApiResponse<BackendEmployee>> {
    const response = await api.get<ApiResponse<BackendEmployee>>(`/employees/${id}`);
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
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/admin/users', payload);
    return response.data;
  },

  async createBulkUsers(employees: any[]): Promise<ApiResponse<{ createdCount: number; errors: any[]; total: number }>> {
    const response = await api.post<ApiResponse<any>>('/admin/users/bulk', { employees });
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
    budget?: string;
    membersCount?: number;
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/admin/departments', payload);
    return response.data;
  },

  async getOrgHierarchy(): Promise<ApiResponse<any>> {
    const response = await api.get<ApiResponse<any>>('/admin/org-hierarchy');
    return response.data;
  },

  async getAuditLogs(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/admin/audit-logs');
    return response.data;
  },
};

export const attendanceService = {
  async getAttendance(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/attendance');
    return response.data;
  },

  async punch(type: 'in' | 'out', location?: string): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/punch', { type, location });
    return response.data;
  },

  async regularize(payload: { date: string; punchIn: string; punchOut: string; reason: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/attendance/regularize', payload);
    return response.data;
  },
};

export const leaveService = {
  async getBalances(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/leaves/balances');
    return response.data;
  },

  async getRequests(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/leaves/requests');
    return response.data;
  },

  async apply(payload: { type: string; startDate: string; endDate: string; days: number; reason: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/leaves/apply', payload);
    return response.data;
  },

  async updateStatus(id: string, status: 'approved' | 'rejected', rejectionReason?: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/leaves/requests/${id}/status`, { status, rejectionReason });
    return response.data;
  },
};

export const payrollService = {
  async getPayslips(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/payroll/payslips');
    return response.data;
  },
};

export const expenseService = {
  async getClaims(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/expenses');
    return response.data;
  },

  async submit(payload: { title: string; category: string; amount: number; date: string; receiptUrl?: string }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/expenses/claim', payload);
    return response.data;
  },
};

export const taskService = {
  async getTasks(): Promise<ApiResponse<any[]>> {
    const response = await api.get<ApiResponse<any[]>>('/tasks');
    return response.data;
  },

  async create(payload: {
    title: string;
    description?: string;
    priority: string;
    dueDate?: string;
    assignedToId: string;
    taskType?: string;
    subtasks?: string[];
  }): Promise<ApiResponse<any>> {
    const response = await api.post<ApiResponse<any>>('/tasks', payload);
    return response.data;
  },

  async toggle(id: string): Promise<ApiResponse<any>> {
    const response = await api.patch<ApiResponse<any>>(`/tasks/${id}/toggle`);
    return response.data;
  },
};

export default api;
