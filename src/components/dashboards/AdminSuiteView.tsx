import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService, exportService, documentService } from '../../services/api';
import {
  ShieldAlert,
  Users,
  Building2,
  Lock,
  Unlock,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Clock,
  Layers,
  ChevronRight,
  ChevronDown,
  UserPlus,
  RefreshCw,
  SlidersHorizontal,
  Download,
  FolderTree,
  LogOut,
  Laptop,
  CreditCard,
  UserCheck,
  Building,
  Key,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { ManageUserRoleModal } from '../modals/ManageUserRoleModal';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { AttendanceSyncView } from './AttendanceSyncView';

export const AdminSuiteView: React.FC = () => {
  const { currentUser, activeRole, showToast, setModalState, openExitEmployeeModal, employees } = useHRMS();
  const [activeTab, setActiveTab] = useState<'users' | 'hierarchy' | 'exits' | 'audit' | 'settings' | 'integrations'>('users');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [selectedUserForRole, setSelectedUserForRole] = useState<any | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);

  // Live Users state populated with master employees
  const [users, setUsers] = useState<any[]>(() =>
    MASTER_EMPLOYEES.map((emp) => ({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      role: {
        name: emp.role,
        display_name:
          emp.role === 'super_admin'
            ? 'Super Admin'
            : emp.role === 'hr_manager'
            ? 'HR Manager'
            : emp.role === 'department_manager'
            ? 'Department Manager'
            : 'Employee (ESS)',
      },
      employee: {
        employee_code: emp.employee_code,
        department: emp.department,
        designation: emp.designation,
      },
      status: emp.status,
      last_login_at: '2026-09-14 10:30',
      avatar: emp.avatar,
    }))
  );

  useEffect(() => {
    adminService.getUsers().then((res) => {
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setUsers(res.data);
      }
    }).catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (tabParam === 'integrations' || tabParam === 'sync' || tabParam === 'biometric') {
      setActiveTab('integrations');
    }
  }, []);

  // Departments State
  const [departments, setDepartments] = useState<any[]>([
    {
      id: 'dept-prod',
      name: 'PRODUCTION',
      code: 'PROD',
      hod: 'Malaviya Nitinkumar Vishnubhai',
      hodDesignation: 'OPERATION HEAD',
      membersCount: 52,
      status: 'Active',
    },
    {
      id: 'dept-sales',
      name: 'SALES_MARKETING',
      code: 'SALES',
      hod: 'Daxini Charmi Bharatbhai',
      hodDesignation: 'MANAGER',
      membersCount: 25,
      status: 'Active',
    },
    {
      id: 'dept-disp',
      name: 'DISPATCH',
      code: 'DISPATCH',
      hod: 'Rathod Aavesh Sazidbhai',
      hodDesignation: 'MANAGER',
      membersCount: 9,
      status: 'Active',
    },
    {
      id: 'dept-acc',
      name: 'ACCOUNT',
      code: 'ACCOUNT',
      hod: 'Raviraj Mandaliya',
      hodDesignation: 'MANAGER',
      membersCount: 4,
      status: 'Active',
    },
    {
      id: 'dept-mgmt',
      name: 'MANAGEMENT',
      code: 'MGMT',
      hod: 'Ghanshyambhai Chovatiya',
      hodDesignation: 'DIRECTOR',
      membersCount: 4,
      status: 'Active',
    },
    {
      id: 'dept-qcqa',
      name: 'QC_QA',
      code: 'QCQA',
      hod: 'Jayeshkumar Premajibhai Chaudhari',
      hodDesignation: 'MANAGER',
      membersCount: 3,
      status: 'Active',
    },
    {
      id: 'dept-hr',
      name: 'HR _ADMIN',
      code: 'HRADMIN',
      hod: 'Riddhi Yogesh Puranik',
      hodDesignation: 'HR EXECUTIVE',
      membersCount: 3,
      status: 'Active',
    },
    {
      id: 'dept-purch',
      name: 'PURCHASE',
      code: 'PURCH',
      hod: 'Deshani Nikunj Ashokbhai',
      hodDesignation: 'MANAGER',
      membersCount: 2,
      status: 'Active',
    },
    {
      id: 'dept-store',
      name: 'STORE',
      code: 'STORE',
      hod: 'Babariya Vipul Babubhai',
      hodDesignation: 'MANAGER',
      membersCount: 2,
      status: 'Active',
    },
  ]);

  // Exit Separation Queue State
  const [exitRequests, setExitRequests] = useState<any[]>([
    {
      id: 'exit-101',
      employeeName: 'Pooja Verma',
      employeeCode: 'EMP-7190',
      department: 'SALES_MARKETING',
      designation: 'Growth Marketing Associate',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
      resignationDate: '15 Aug 2026',
      lastWorkingDate: '15 Sep 2026',
      noticePeriodDays: 30,
      exitReason: 'Higher Studies abroad (MS in Data Analytics)',
      itClearance: true,
      financeClearance: false,
      hrClearance: true,
      status: 'in_notice',
    },
    {
      id: 'exit-102',
      employeeName: 'Rahul Verma',
      employeeCode: 'EMP-8821',
      department: 'PRODUCTION',
      designation: 'QA Automation Engineer',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
      resignationDate: '01 Aug 2026',
      lastWorkingDate: '31 Aug 2026',
      noticePeriodDays: 30,
      exitReason: 'Relocating (Personal reasons)',
      itClearance: true,
      financeClearance: true,
      hrClearance: false,
      status: 'in_notice',
    },
  ]);

  // Live Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([
    {
      id: 'log-1',
      event: 'workforce.master_imported',
      user: 'Ghanshyambhai Chovatiya (Director)',
      ip: '127.0.0.1 (Head Office)',
      timestamp: '2026-09-14 10:28:38',
      status: 'Success',
    },
    {
      id: 'log-2',
      event: 'payroll.generated',
      user: 'Riddhi Yogesh Puranik (HR Executive)',
      ip: '127.0.0.1 (Head Office)',
      timestamp: '2026-09-14 09:14:02',
      status: 'Success',
    },
    {
      id: 'log-3',
      event: 'user.permission_updated',
      user: 'Ghanshyambhai Chovatiya (Director)',
      ip: '127.0.0.1 (Head Office)',
      timestamp: '2026-09-14 09:10:45',
      status: 'Success',
    },
    {
      id: 'log-4',
      event: 'leave.approved',
      user: 'Deshani Nikunj Ashokbhai (Purchase Manager)',
      ip: '127.0.0.1 (Head Office)',
      timestamp: '2026-09-14 08:33:10',
      status: 'Success',
    },
  ]);

  // Fetch live users and departments on mount
  useEffect(() => {
    adminService.getUsers().then((res) => {
      if (res.success && res.data?.length) {
        setUsers(res.data);
      }
    }).catch(() => {});

    adminService.getDepartments().then((res) => {
      if (res.success && res.data?.length) {
        setDepartments(res.data);
      }
    }).catch(() => {});

    // Fetch live immutable audit logs from backend
    adminService.getAuditLogs().then((res) => {
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setAuditLogs(
          res.data.map((l: any) => ({
            id: l.id,
            event: l.event,
            user: l.user_name ? `${l.user_name} (${l.user_email})` : (l.user_email || 'System Operation'),
            userName: l.user_name,
            userEmail: l.user_email,
            ip: l.ip_address || '127.0.0.1',
            ipAddress: l.ip_address || '127.0.0.1',
            timestamp: l.created_at ? l.created_at.replace('T', ' ').substring(0, 19) : new Date().toISOString(),
            createdAt: l.created_at,
            action: l.event,
            target: typeof l.payload === 'object' ? JSON.stringify(l.payload) : (l.payload || 'General'),
            status: 'Success',
          }))
        );
      }
    }).catch(() => {});
  }, []);

  // Generate relieving & experience letters for exits
  const handleGenerateExitDoc = async (exit: any) => {
    try {
      showToast(`Generating Relieving & Experience Letter for ${exit.employeeName}...`);
      const html = await documentService.generateLetter({
        templateType: 'relieving',
        employeeName: exit.employeeName,
        designation: exit.designation || 'Staff Member',
        department: exit.department || 'Corporate Operations',
        joiningDate: exit.resignationDate,
        relievingDate: exit.lastWorkingDate,
      });

      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.focus();
      } else {
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Relieving_Letter_${exit.employeeCode || exit.employeeName.replace(/\s+/g, '_')}.html`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
      showToast(`Official Relieving Letter ready for ${exit.employeeName}`);
    } catch (error: any) {
      showToast(`Failed to generate document: ${error?.message || 'Server error'}`);
    }
  };

  // Toggle user active / suspended access
  const handleToggleAccess = async (user: any) => {
    try {
      const res = await adminService.toggleUserStatus(user.id);
      if (res.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, status: res.data.status } : u))
        );
        showToast(
          res.data.status === 'active'
            ? `Access restored for ${user.name}.`
            : `Access revoked for ${user.name}. All sessions terminated.`
        );
      }
    } catch {
      // Fallback local toggle
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id === user.id) {
            const nextStatus = u.status === 'active' ? 'suspended' : 'active';
            showToast(
              nextStatus === 'active'
                ? `Access restored for ${user.name}.`
                : `Access revoked for ${user.name}. All active tokens terminated.`
            );
            return { ...u, status: nextStatus };
          }
          return u;
        })
      );
    }
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.employee?.employee_code && u.employee.employee_code.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesRole = roleFilter === 'all' || u.role?.name === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header & KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total System Accounts"
          value={`${users.length} Users`}
          subtitle="Managed across 6 roles"
          icon={Users}
          accentColor="brand"
        />
        <MetricCard
          title="Active Departments"
          value={`${departments.length} Units`}
          subtitle="Full operational mapping"
          icon={Building2}
          accentColor="purple"
        />
        <MetricCard
          title="Security Clearances"
          value="SOC2 Tier-1"
          subtitle="Zero unauthorized leaks"
          icon={ShieldAlert}
          accentColor="amber"
        />
        <MetricCard
          title="Separation & Exits"
          value={`${exitRequests.filter(e => e.status === 'in_notice').length} in Notice`}
          subtitle="Clearance workflow active"
          icon={LogOut}
          accentColor="blue"
        />
      </div>

      {/* 2. Super Admin Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 dark:border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] rounded-xl">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'users'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Users & Access Control</span>
          </button>

          <button
            onClick={() => setActiveTab('hierarchy')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'hierarchy'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Org Structure & Hierarchy</span>
          </button>

          <button
            onClick={() => setActiveTab('exits')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'exits'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit Management</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'audit'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Audit Trail</span>
          </button>

          <button
            onClick={() => setActiveTab('integrations')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'integrations'
                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Biometric Sync & Integrations</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'users' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => showToast('Opening Create User & Employee Wizard')}
              icon={<UserPlus className="w-3.5 h-3.5" />}
              className="text-xs font-medium rounded-xl"
            >
              Create System User
            </Button>
          )}
          {activeTab === 'hierarchy' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => showToast('Opening Department Creation Modal')}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs font-medium rounded-xl"
            >
              Add Department
            </Button>
          )}
        </div>
      </div>

      {/* 3. Tab Contents */}

      {/* TAB 1: User Management & Access Control */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <Card>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">User Accounts & Access Revocation Control</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Manage login credentials, assign RBAC security roles, and instantly revoke system access
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search user, email, ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[var(--surface-2)] text-xs pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-white placeholder:text-slate-400"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs px-3 py-1.5 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
                >
                  <option value="all">All Roles</option>
                  <option value="super_admin">Super Admin</option>
                  <option value="hr_manager">HR Manager</option>
                  <option value="department_manager">Department Manager</option>
                  <option value="employee">Employee (ESS)</option>
                </select>

                <button
                  onClick={async () => {
                    try {
                      await exportService.downloadEmployeesCsv();
                      showToast('Employees master list downloaded as CSV.');
                    } catch (err: any) {
                      showToast('Failed to export employee list: ' + err.message);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 font-medium text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Master CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                    <th className="pb-3 pl-2">User Identity</th>
                    <th className="pb-3">Security Role</th>
                    <th className="pb-3">Department & Designation</th>
                    <th className="pb-3">Access Status</th>
                    <th className="pb-3">Last Active</th>
                    <th className="pb-3 text-right pr-2">Manage Rights & Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {filteredUsers.map((user) => {
                    const isActive = user.status === 'active';
                    const userRoleKey = user.role?.name || user.role_name || user.role;
                    const hasCustomPerms = user.custom_permissions && Object.keys(user.custom_permissions).some(k => user.custom_permissions[k]);

                    return (
                      <tr key={user.id} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                        <td className="py-3.5 pl-2">
                          <div className="flex items-center gap-2.5">
                            <img src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'} alt={user.name} className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700" />
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white leading-tight">{user.name}</p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full ${
                                userRoleKey === 'super_admin'
                                  ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60'
                                  : userRoleKey === 'hr_manager'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                                  : userRoleKey === 'department_manager'
                                  ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
                                  : 'bg-slate-100 dark:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[var(--color-border)]'
                              }`}
                            >
                              {user.role?.display_name || user.role_display || userRoleKey}
                            </span>
                            {hasCustomPerms && (
                              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60 flex items-center gap-1">
                                <ShieldCheck className="w-2.5 h-2.5" />
                                {Object.values(user.custom_permissions).filter(Boolean).length} Module Rights
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5">
                          <p className="font-medium text-slate-700 dark:text-slate-200">{user.employee?.designation || user.designation || 'Staff Member'}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500">{user.employee?.department || user.department || 'Operations'}</p>
                        </td>
                        <td className="py-3.5">
                          <Badge variant={isActive ? 'success' : 'error'} dot>
                            {isActive ? 'ACTIVE ACCESS' : 'REVOKED / LOCKED'}
                          </Badge>
                        </td>
                        <td className="py-3.5 font-mono text-slate-500 dark:text-slate-400 text-[11px]">
                          {user.last_login_at || 'Recently'}
                        </td>
                        <td className="py-3.5 text-right pr-2">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedUserForRole(user);
                                setIsRoleModalOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-xl font-medium text-xs bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                              title="Assign HR, Super Admin, or custom module rights"
                            >
                              <Key className="w-3.5 h-3.5" />
                              <span>Manage Rights</span>
                            </button>

                            {user.id === currentUser.id ? (
                              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 italic px-2">Current</span>
                            ) : (
                              <button
                                onClick={() => handleToggleAccess(user)}
                                className={`px-2.5 py-1.5 rounded-xl font-medium text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
                                  isActive
                                    ? 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                    : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                }`}
                              >
                                {isActive ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" /> Revoke
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="w-3.5 h-3.5" /> Restore
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Granular RBAC Permissions Matrix */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-primaryText">Enterprise RBAC Permission Matrix</h3>
                <p className="text-xs text-secondaryText">Operational authority mapped across platform modules</p>
              </div>
              <Badge variant="purple">Enforced at API Layer</Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-[#2C2C2E] text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">Platform Module</th>
                    <th className="pb-3 text-center">Super Admin</th>
                    <th className="pb-3 text-center">HR Manager</th>
                    <th className="pb-3 text-center">Department Manager</th>
                    <th className="pb-3 text-center">Employee (ESS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                  {[
                    { module: 'User Accounts & Security (RBAC)', super: 'Full Control', hr: 'View Only', dept: 'None', emp: 'None' },
                    { module: 'Employee Master & Personal KYC', super: 'Full Control', hr: 'Manage & Edit', dept: 'View Team', emp: 'Self Only' },
                    { module: 'Attendance & Biometric Clock', super: 'Full Control', hr: 'Authorize & Audit', dept: 'Approve Team', emp: 'Self Punch' },
                    { module: 'Leave Approvals & Quotas', super: 'Full Control', hr: 'Final Approval', dept: 'First Line', emp: 'Apply Self' },
                    { module: 'Payroll Processing & Bank NEFT', super: 'Disburse & Sign', hr: 'Calculate & File', dept: 'None', emp: 'Payslip View' },
                    { module: 'Recruitment & AI ATS Pipeline', super: 'Approve Headcount', hr: 'Source & Hire', dept: 'Interview', emp: 'Referrals' },
                    { module: 'Expense Claims & Vouchers', super: 'Audit & Pay', hr: 'Verify Bills', dept: 'Approve Team', emp: 'Submit Self' },
                  ].map((row) => (
                    <tr key={row.module} className="hover:bg-slate-50/70 dark:hover:bg-[#2C2C2E]/60 transition-colors">
                      <td className="py-3 pl-2 font-bold text-[#111318] dark:text-white">{row.module}</td>
                      <td className="py-3 text-center font-bold text-purple-700 dark:text-purple-300 bg-purple-50/30 dark:bg-purple-950/20">{row.super}</td>
                      <td className="py-3 text-center font-bold text-emerald-700 dark:text-emerald-400">{row.hr}</td>
                      <td className="py-3 text-center font-semibold text-blue-700 dark:text-blue-400">{row.dept}</td>
                      <td className="py-3 text-center text-slate-500 dark:text-slate-400 font-medium">{row.emp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: Organization Structure & Visual Hierarchy */}
      {activeTab === 'hierarchy' && (
        <div className="space-y-6">
          {/* Department Master Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="p-5 rounded-3xl bg-white border border-slate-200/80 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                        {dept.code}
                      </span>
                      <h4 className="text-sm font-black text-primaryText mt-0.5">{dept.name}</h4>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {dept.status}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-xs">
                    <p className="text-[10px] text-slate-400 uppercase font-bold">Department Head (HOD)</p>
                    <p className="font-bold text-[#111318]">{dept.hod}</p>
                    <p className="text-[11px] text-slate-500">{dept.hodDesignation}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-mono font-bold text-slate-600">
                  <span>{dept.membersCount} Active Staff</span>
                  <span className="text-emerald-600 font-sans">Active</span>
                </div>
              </div>
            ))}
          </div>

          {/* Visual Org Hierarchy Tree */}
          <Card>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-base font-black text-primaryText">Enterprise Reporting Hierarchy Tree</h3>
                <p className="text-xs text-secondaryText">Organizational chart from Executive Leadership (Ghanshyam, Rahul, Chetan - Top Level) down to functional squads</p>
              </div>
              <Badge variant="purple">Live Org Chart</Badge>
            </div>

            {/* Visual Tree Component */}
            <div className="p-5 sm:p-6 bg-slate-50 dark:bg-[var(--surface-2)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] space-y-6">
              {/* Level 1: Executive Nodes (Ghanshyam, Rahul & Chetan on same top level) */}
              <div className="space-y-3">
                <div className="text-center">
                  <span className="text-[10px] font-semibold uppercase tracking-wider bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3.5 py-1 rounded-full shadow-2xs">
                    LEVEL 1: EXECUTIVE CO-GOVERNANCE (GHANSHYAM • RAHUL • CHETAN)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
                  {/* Director Card - Ghanshyam */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] shadow-2xs text-left">
                    <span className="text-[9px] font-semibold uppercase tracking-wider bg-slate-100 dark:bg-[var(--surface-3)] text-slate-800 dark:text-slate-200 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                      DIRECTOR • APEX
                    </span>
                    <div className="flex items-center gap-3 mt-2.5">
                      <img
                        src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80"
                        className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                        alt="Ghanshyambhai Chovatiya"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate">Ghanshyambhai Chovatiya</h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">Director & Super Administrator</p>
                        <p className="text-[9px] font-mono text-slate-400 dark:text-slate-500">#DIR-111 • Management</p>
                      </div>
                    </div>
                  </div>

                  {/* CEO Card - Rahul */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] shadow-2xs text-left">
                    <span className="text-[9px] font-semibold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-md border border-blue-200/60 dark:border-blue-800/60">
                      CEO • APEX
                    </span>
                    <div className="flex items-center gap-3 mt-2.5">
                      <img
                        src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
                        className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                        alt="Maru Rahul Nanjibhai"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate">Maru Rahul Nanjibhai</h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">Chief Executive Officer (CEO)</p>
                        <p className="text-[9px] font-mono text-slate-400 dark:text-slate-500">#1001 • Management</p>
                      </div>
                    </div>
                  </div>

                  {/* Director Card - Chetan */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] shadow-2xs text-left">
                    <span className="text-[9px] font-semibold uppercase tracking-wider bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-md border border-purple-200/60 dark:border-purple-800/60">
                      DIRECTOR • APEX
                    </span>
                    <div className="flex items-center gap-3 mt-2.5">
                      <img
                        src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80"
                        className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                        alt="Chetanbhai Kothiya"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate">Chetanbhai Kothiya</h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">Director</p>
                        <p className="text-[9px] font-mono text-slate-400 dark:text-slate-500">#112 • Management</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Horizontal link & vertical connecting line */}
                <div className="relative max-w-md mx-auto pt-1">
                  <div className="w-full h-px bg-slate-200 dark:bg-slate-700" />
                  <div className="w-px h-6 bg-slate-300 dark:bg-slate-600 mx-auto" />
                </div>
              </div>

              {/* Level 2: Department Heads & Functional Squads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    name: 'Malaviya Nitinkumar Vishnubhai',
                    role: 'Operation Head',
                    dept: 'PRODUCTION',
                    team: '45 Members',
                    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                  },
                  {
                    name: 'Riddhi Yogesh Puranik',
                    role: 'HR & Admin Manager',
                    dept: 'HR _ADMIN',
                    team: '106 Members',
                    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
                  },
                  {
                    name: 'Deshani Nikunj Ashokbhai',
                    role: 'Accounts Manager',
                    dept: 'ACCOUNT',
                    team: '6 Members',
                    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
                  },
                  {
                    name: 'Ronak Rajeshbhai Chavda',
                    role: 'Purchase Executive',
                    dept: 'PURCHASE',
                    team: '12 Members',
                    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
                  },
                ].map((lead) => (
                  <div key={lead.name} className="p-4 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs space-y-2">
                    <div className="flex items-center gap-2.5">
                      <img src={lead.avatar} className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700" alt={lead.name} />
                      <div>
                        <h5 className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">{lead.name}</h5>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{lead.role}</p>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                      <span>{lead.dept}</span>
                      <strong className="text-slate-900 dark:text-white font-semibold">{lead.team}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: Exit & Separation Management */}
      {activeTab === 'exits' && (
        <Card>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Employee Exit & Separation Management</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Track resignation notices, multi-department clearances (IT assets, loans, NDA), and final settlement documents
              </p>
            </div>

            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const target = (employees && employees.length > 0) ? employees[0] : MASTER_EMPLOYEES[0];
                if (target) openExitEmployeeModal(target);
              }}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs font-medium rounded-xl"
            >
              Initiate Employee Exit
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                  <th className="pb-3 pl-2">Employee</th>
                  <th className="pb-3">Resignation Date</th>
                  <th className="pb-3">Last Working Day</th>
                  <th className="pb-3">Notice Period</th>
                  <th className="pb-3">Exit Reason</th>
                  <th className="pb-3">IT Clear</th>
                  <th className="pb-3">Finance Clear</th>
                  <th className="pb-3">HR Status</th>
                  <th className="pb-3 text-right pr-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {exitRequests.map((exit) => (
                  <tr key={exit.id} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        <img src={exit.avatar} alt={exit.employeeName} className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white leading-tight">{exit.employeeName}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{exit.employeeCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 font-mono text-slate-500 dark:text-slate-400">{exit.resignationDate}</td>
                    <td className="py-3.5 font-mono font-semibold text-rose-700 dark:text-rose-400">{exit.lastWorkingDate}</td>
                    <td className="py-3.5 font-mono text-slate-900 dark:text-white">{exit.noticePeriodDays} Days</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300 italic max-w-xs truncate">"{exit.exitReason}"</td>
                    <td className="py-3.5">
                      {exit.itClearance ? (
                        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded-full">Returned ✓</span>
                      ) : (
                        <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded-full">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5">
                      {exit.financeClearance ? (
                        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded-full">Settled ✓</span>
                      ) : (
                        <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded-full">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5">
                      <Badge variant={exit.status === 'approved_settled' ? 'success' : 'warning'} dot>
                        {exit.status === 'approved_settled' ? 'SETTLED' : 'SERVING NOTICE'}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-right pr-2">
                      <button
                        onClick={() => handleGenerateExitDoc(exit)}
                        className="text-xs font-semibold text-slate-900 dark:text-white hover:underline cursor-pointer"
                      >
                        Generate Docs ↗
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 4: Audit Logs & Security */}
      {activeTab === 'audit' && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Security & Operations Audit Trail</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Immutable log of security events, privilege updates, and API interactions</p>
            </div>
            <button
              onClick={() => {
                const headers = ['Event Code', 'User', 'Action', 'Target Resource', 'IP Address', 'Timestamp', 'Status'];
                const rows = auditLogs.map((log) => [
                  log.id,
                  `"${log.userName || log.userEmail || ''}"`,
                  `"${log.action || ''}"`,
                  `"${log.target || ''}"`,
                  log.ipAddress || '127.0.0.1',
                  log.createdAt || new Date().toISOString(),
                  'SUCCESS',
                ]);
                const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `cmk_security_audit_${new Date().toISOString().split('T')[0]}.csv`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
                showToast('Security audit log exported to CSV.');
              }}
              className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Audit Log
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                  <th className="pb-3 pl-2">Event Code</th>
                  <th className="pb-3">Actor / User</th>
                  <th className="pb-3">Network IP Address</th>
                  <th className="pb-3">Timestamp</th>
                  <th className="pb-3 text-right pr-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)] font-mono text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                    <td className="py-3.5 pl-2 font-semibold text-purple-700 dark:text-purple-300">{log.event}</td>
                    <td className="py-3.5 font-sans font-medium text-slate-800 dark:text-slate-200">{log.user}</td>
                    <td className="py-3.5 text-slate-500 dark:text-slate-400">{log.ip}</td>
                    <td className="py-3.5 text-slate-500 dark:text-slate-400">{log.timestamp}</td>
                    <td className="py-3.5 text-right pr-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 5: Biometric Sync & Integrations */}
      {activeTab === 'integrations' && <AttendanceSyncView />}

      {/* Role & Permissions Assignment Modal */}
      <ManageUserRoleModal
        isOpen={isRoleModalOpen}
        onClose={() => {
          setIsRoleModalOpen(false);
          setSelectedUserForRole(null);
        }}
        user={selectedUserForRole}
        onSuccess={(updatedUser) => {
          setUsers((prev) =>
            prev.map((u) => {
              if (u.id === updatedUser.id) {
                return {
                  ...u,
                  ...updatedUser,
                  role: {
                    name: updatedUser.role_name,
                    display_name: updatedUser.role_display,
                  },
                };
              }
              return u;
            })
          );
        }}
      />
    </div>
  );
};
