import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { authService, LoginPayload } from '../services/api';
import { Role, User } from '../types/hrms';

interface AuthState {
  user: User | null;
  token: string | null;
  activeRole: Role;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  login: (payload: LoginPayload) => Promise<{ success: boolean; message?: string }>;
  switchPersona: (role: Role) => void;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const defaultPersonas: Record<Role, User> = {
  super_admin: {
    id: 'usr-admin-master',
    name: 'Ghanshyambhai Chovatiya',
    email: 'admin@cmkindia.com',
    role: 'super_admin',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    employeeCode: 'DIR-111',
    department: 'MANAGEMENT',
    designation: 'Director & Super Administrator',
    branch: 'Head Office',
    reportingManager: 'Board of Directors',
    joiningDate: '2020-01-01',
    phone: '+91 98765 43210',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
  },
  hr_manager: {
    id: 'usr-hr-riddhi',
    name: 'Riddhi Yogesh Puranik',
    email: 'career@cmkindia.com',
    role: 'hr_manager',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    employeeCode: '1045',
    department: 'HR _ADMIN',
    designation: 'HR Executive',
    branch: 'Head Office',
    reportingManager: 'Ghanshyambhai Chovatiya',
    joiningDate: '2024-03-01',
    phone: '7016204847',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
  },
  department_manager: {
    id: 'usr-mgr-nikunj',
    name: 'Deshani Nikunj Ashokbhai',
    email: 'nikunjdesani24@gmail.com',
    role: 'department_manager',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    employeeCode: '8',
    department: 'PURCHASE',
    designation: 'MANAGER',
    branch: 'Head Office',
    reportingManager: 'Ghanshyambhai Chovatiya',
    joiningDate: '2021-12-01',
    phone: '8849340002',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
  },
  employee: {
    id: 'usr-emp-ronak',
    name: 'Ronak Rajeshbhai Chavda',
    email: 'chavadaronak51446@gmail.com',
    role: 'employee',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    employeeCode: '12',
    department: 'ACCOUNT',
    designation: 'SR EXECUTIVE',
    branch: 'Head Office',
    reportingManager: 'Raviraj Mandaliya',
    joiningDate: '2022-11-23',
    phone: '9328556598',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
  },
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: defaultPersonas.super_admin,
      token: localStorage.getItem('hrms_auth_token') || null,
      activeRole: 'super_admin',
      isAuthenticated: true,
      isLoading: false,
      error: null,

      login: async (payload: LoginPayload) => {
        set({ isLoading: true, error: null });
        try {
          const res = await authService.login(payload);
          if (res.success && res.data.token) {
            const backendUser = res.data.user;
            const mappedUser: User = {
              id: backendUser.id,
              name: backendUser.name,
              email: backendUser.email,
              role: (backendUser.role as Role) || 'employee',
              avatar: backendUser.avatar,
              employeeCode: backendUser.employeeCode || 'EMP-001',
              department: backendUser.department || 'General',
              designation: backendUser.designation || 'Staff',
              branch: backendUser.branch || 'Bengaluru HQ',
              reportingManager: backendUser.reportingManager || 'Executive Board',
              joiningDate: backendUser.joiningDate || '2024-01-01',
              phone: backendUser.phone || '+91 98765 43210',
              shift: backendUser.shift || 'General Shift',
            };

            set({
              user: mappedUser,
              token: res.data.token,
              activeRole: mappedUser.role,
              isAuthenticated: true,
              isLoading: false,
            });
            return { success: true };
          }
          set({ isLoading: false, error: res.message || 'Login failed' });
          return { success: false, message: res.message };
        } catch (err: any) {
          const msg = err.response?.data?.message || err.message || 'Invalid credentials';
          set({ isLoading: false, error: msg });
          return { success: false, message: msg };
        }
      },

      switchPersona: (role: Role) => {
        const persona = defaultPersonas[role];
        set({
          user: persona,
          activeRole: role,
          isAuthenticated: true,
        });
      },

      logout: async () => {
        try {
          await authService.logout();
        } catch (e) {
          // ignore
        } finally {
          localStorage.removeItem('hrms_auth_token');
          localStorage.removeItem('hrms_user_data');
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            activeRole: 'employee',
          });
        }
      },

      setUser: (user: User) => {
        set({ user, activeRole: user.role });
      },
    }),
    {
      name: 'hrms-auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        activeRole: state.activeRole,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
