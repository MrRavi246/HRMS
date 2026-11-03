import React from 'react';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  CreditCard,
  Users,
  Receipt,
  Laptop,
  CheckSquare,
  Building2,
  UserCheck,
  GitFork,
  ShieldCheck,
  Timer,
  ClipboardCheck,
  IdCard,
  FileText,
  PartyPopper,
  Radio,
  Settings,
  HelpCircle,
  ScanFace,
  BarChart3,
  ScrollText,
  Coins,
  FileCheck,
} from 'lucide-react';
import { Role } from '../../types/hrms';

export interface MenuItemConfig {
  id: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  roles: Role[];
  badgeType?: 'dar' | 'leaves' | 'events';
}

export interface MenuGroupConfig {
  id: string;
  title: string;
  defaultExpanded: boolean;
  items: MenuItemConfig[];
}

export const SIDEBAR_GROUPS: MenuGroupConfig[] = [
  {
    id: 'home',
    title: 'HOME',
    defaultExpanded: true,
    items: [
      {
        id: 'overview',
        label: 'Executive Command',
        shortLabel: 'Overview',
        icon: LayoutDashboard,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'tasks',
        label: 'Task Management',
        shortLabel: 'Tasks',
        icon: CheckSquare,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
    ],
  },
  {
    id: 'people',
    title: 'PEOPLE',
    defaultExpanded: true,
    items: [
      {
        id: 'employees',
        label: 'Staff Directory',
        shortLabel: 'Staff Directory',
        icon: Users,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'hierarchy',
        label: 'Company Hierarchy',
        shortLabel: 'Hierarchy',
        icon: GitFork,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'documents',
        label: 'Documents Vault',
        shortLabel: 'Documents',
        icon: FileCheck,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'branches',
        label: 'Branches & Holidays',
        shortLabel: 'Branches & Holidays',
        icon: Building2,
        roles: ['super_admin', 'hr_manager'],
      },
      {
        id: 'upcoming_events',
        label: 'Upcoming Events & Hub',
        shortLabel: 'Upcoming Events',
        icon: PartyPopper,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
        badgeType: 'events',
      },
    ],
  },
  {
    id: 'time_attendance',
    title: 'TIME & ATTENDANCE',
    defaultExpanded: true,
    items: [
      {
        id: 'attendance',
        label: 'Biometric Attendance',
        shortLabel: 'Attendance',
        icon: Clock,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'shifts',
        label: 'Shift Timings',
        shortLabel: 'Shift Timings',
        icon: Timer,
        roles: ['super_admin', 'hr_manager'],
      },
      {
        id: 'leaves',
        label: 'Leave Approval Queue',
        shortLabel: 'Leave Approvals',
        icon: CalendarCheck,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
        badgeType: 'leaves',
      },
      {
        id: 'dar',
        label: 'Daily Activity Reports (DAR)',
        shortLabel: 'Daily Activity Reports',
        icon: FileText,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
        badgeType: 'dar',
      },
      {
        id: 'face_auth',
        label: 'Face-Kiosk Biometrics',
        shortLabel: 'Face Biometrics',
        icon: ScanFace,
        roles: ['super_admin', 'hr_manager'],
      },
    ],
  },
  {
    id: 'hiring',
    title: 'HIRING',
    defaultExpanded: true,
    items: [
      {
        id: 'recruitment',
        label: 'ATS & Recruitment',
        shortLabel: 'Recruitment',
        icon: UserCheck,
        roles: ['super_admin', 'hr_manager'],
      },
    ],
  },
  {
    id: 'payroll_finance',
    title: 'PAYROLL & FINANCE',
    defaultExpanded: true,
    items: [
      {
        id: 'payroll',
        label: 'Salary Processing',
        shortLabel: 'Salary Processing',
        icon: CreditCard,
        roles: ['super_admin', 'hr_manager', 'employee'],
      },
      {
        id: 'loans',
        label: 'Loans & Advances',
        shortLabel: 'Loans & Advances',
        icon: Coins,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'employer_pf',
        label: 'Employer Side PF',
        shortLabel: 'Employer PF',
        icon: ShieldCheck,
        roles: ['super_admin', 'hr_manager'],
      },
      {
        id: 'expenses',
        label: 'Expense Claims',
        shortLabel: 'Expense Claims',
        icon: Receipt,
        roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
      },
      {
        id: 'assets',
        label: 'Asset Custody',
        shortLabel: 'Asset Custody',
        icon: Laptop,
        roles: ['super_admin', 'hr_manager'],
      },
      {
        id: 'reports',
        label: 'Reports & Analytics',
        shortLabel: 'Reports Hub',
        icon: BarChart3,
        roles: ['super_admin', 'hr_manager', 'department_manager'],
      },
    ],
  },
  {
    id: 'admin',
    title: 'ADMIN',
    defaultExpanded: false,
    items: [
      {
        id: 'integrations',
        label: 'Biometric DB Sync',
        shortLabel: 'Biometric DB Sync',
        icon: Radio,
        roles: ['super_admin', 'hr_manager'],
      },
      {
        id: 'admin_suite',
        label: 'User Roles & Permissions',
        shortLabel: 'Roles & Permissions',
        icon: ShieldCheck,
        roles: ['super_admin', 'hr_manager'],
      },
      {
        id: 'employee_master',
        label: 'Pending Master Tracker',
        shortLabel: 'Master Dossiers',
        icon: ClipboardCheck,
        roles: ['super_admin', 'hr_manager', 'department_manager'],
      },
      {
        id: 'audit_logs',
        label: 'System & HRMS Audit Logs',
        shortLabel: 'Activity Logs',
        icon: ScrollText,
        roles: ['super_admin', 'hr_manager'],
      },
    ],
  },
];

// Helper to look up an item configuration by ID
export const ALL_MENU_ITEMS: Record<string, MenuItemConfig> = {};
SIDEBAR_GROUPS.forEach((group) => {
  group.items.forEach((item) => {
    ALL_MENU_ITEMS[item.id] = item;
  });
});

// Preserve my_master_profile and settings in ALL_MENU_ITEMS for existing pinned items or direct lookups
ALL_MENU_ITEMS['my_master_profile'] = {
  id: 'my_master_profile',
  label: 'My Master Profile',
  shortLabel: 'My Profile',
  icon: IdCard,
  roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
};
ALL_MENU_ITEMS['settings'] = {
  id: 'settings',
  label: 'Workspace Settings',
  shortLabel: 'Settings',
  icon: Settings,
  roles: ['super_admin', 'hr_manager', 'department_manager', 'employee'],
};

// Additional items in sticky footer
export const FOOTER_MENU_ITEMS = [
  { id: 'settings', label: 'System Settings', icon: Settings },
  { id: 'help', label: 'Help & Docs', icon: HelpCircle },
];

/* -------------------------------------------------------------
 * Persistence helpers (localStorage keyed by userId)
 * -----------------------------------------------------------*/
const PINS_STORAGE_PREFIX = 'cmk_hrms_sidebar_pins_';
const GROUPS_STORAGE_PREFIX = 'cmk_hrms_sidebar_groups_';
const COLLAPSED_STORAGE_KEY = 'cmk_hrms_sidebar_collapsed';

export function getPins(userId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${PINS_STORAGE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setPins(userId: string, pins: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${PINS_STORAGE_PREFIX}${userId}`, JSON.stringify(pins));
  } catch (err) {
    console.warn('Failed to save pins to localStorage', err);
  }
}

export function getGroupState(userId: string): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(`${GROUPS_STORAGE_PREFIX}${userId}`);
    if (!raw) return {};
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export function setGroupState(userId: string, state: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${GROUPS_STORAGE_PREFIX}${userId}`, JSON.stringify(state));
  } catch (err) {
    console.warn('Failed to save group state to localStorage', err);
  }
}

export function getSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch (err) {
    console.warn('Failed to save sidebar collapsed state', err);
  }
}
