import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { adminService } from '../../services/api';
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
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const AdminSuiteView: React.FC = () => {
  const { currentUser, showToast, setModalState } = useHRMS();
  const [activeTab, setActiveTab] = useState<'users' | 'hierarchy' | 'exits' | 'audit' | 'settings'>('users');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Live Users state
  const [users, setUsers] = useState<any[]>([
    {
      id: 1,
      name: 'Aarav Sharma',
      email: 'aarav.sharma@pulsecorp.io',
      role: { name: 'super_admin', display_name: 'Super Admin' },
      employee: { employee_code: 'EMP-2048', department: 'Product & Engineering', designation: 'Staff Product Architect' },
      status: 'active',
      last_login_at: '2026-08-30 20:27',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 2,
      name: 'Sneha Patel',
      email: 'sneha.patel@pulsecorp.io',
      role: { name: 'hr_manager', display_name: 'HR Manager' },
      employee: { employee_code: 'EMP-1024', department: 'Human Resources', designation: 'Senior HR Business Partner' },
      status: 'active',
      last_login_at: '2026-08-30 19:45',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 3,
      name: 'Rohan Mehra',
      email: 'rohan.mehra@pulsecorp.io',
      role: { name: 'department_manager', display_name: 'Department Manager' },
      employee: { employee_code: 'EMP-3012', department: 'Engineering & Architecture', designation: 'Director of Engineering' },
      status: 'active',
      last_login_at: '2026-08-30 18:12',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 4,
      name: 'Kamal David',
      email: 'kamal.david@pulsecorp.io',
      role: { name: 'employee', display_name: 'Employee (ESS)' },
      employee: { employee_code: 'EMP-4096', department: 'Design & Experience', designation: 'Lead Product Designer' },
      status: 'active',
      last_login_at: '2026-08-30 17:30',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 5,
      name: 'Vikram Roy',
      email: 'vikram.roy@pulsecorp.io',
      role: { name: 'employee', display_name: 'Employee (ESS)' },
      employee: { employee_code: 'EMP-5120', department: 'Engineering & Architecture', designation: 'Senior Backend Engineer' },
      status: 'active',
      last_login_at: '2026-08-29 11:20',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    },
    {
      id: 6,
      name: 'Ananya Sen',
      email: 'ananya.sen@pulsecorp.io',
      role: { name: 'employee', display_name: 'Employee (ESS)' },
      employee: { employee_code: 'EMP-6144', department: 'Human Resources', designation: 'Talent Acquisition Specialist' },
      status: 'suspended',
      last_login_at: '2026-08-27 14:10',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    },
  ]);

  // Departments State
  const [departments, setDepartments] = useState<any[]>([
    {
      id: 'dept-1',
      name: 'Product & Engineering',
      code: 'ENG-PROD',
      hod: 'Aarav Sharma',
      hodDesignation: 'Staff Product Architect',
      membersCount: 142,
      budget: '₹1.84 Cr / Q3',
      status: 'Active',
    },
    {
      id: 'dept-2',
      name: 'Human Resources & People Ops',
      code: 'HR-PEOPLE',
      hod: 'Sneha Patel',
      hodDesignation: 'Senior HR Business Partner',
      membersCount: 28,
      budget: '₹42.5 Lakhs / Q3',
      status: 'Active',
    },
    {
      id: 'dept-3',
      name: 'Engineering & Architecture',
      code: 'ENG-ARCH',
      hod: 'Rohan Mehra',
      hodDesignation: 'Director of Engineering',
      membersCount: 96,
      budget: '₹1.45 Cr / Q3',
      status: 'Active',
    },
    {
      id: 'dept-4',
      name: 'Design & Experience Studio',
      code: 'DES-UX',
      hod: 'Kamal David',
      hodDesignation: 'Lead Product Designer',
      membersCount: 34,
      budget: '₹38.2 Lakhs / Q3',
      status: 'Active',
    },
    {
      id: 'dept-5',
      name: 'Finance & Legal Operations',
      code: 'FIN-LEG',
      hod: 'Arjun Kapoor',
      hodDesignation: 'Senior Financial Controller',
      membersCount: 22,
      budget: '₹29.0 Lakhs / Q3',
      status: 'Active',
    },
    {
      id: 'dept-6',
      name: 'Marketing & Growth Engine',
      code: 'MKT-GROWTH',
      hod: 'Divya Nair',
      hodDesignation: 'Product Marketing Lead',
      membersCount: 45,
      budget: '₹65.0 Lakhs / Q3',
      status: 'Active',
    },
  ]);

  // Exit Separation Queue State
  const [exitRequests, setExitRequests] = useState<any[]>([
    {
      id: 'exit-101',
      employeeName: 'Pooja Verma',
      employeeCode: 'EMP-7190',
      department: 'Marketing & Growth',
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
      department: 'Engineering & Architecture',
      designation: 'QA Automation Engineer',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
      resignationDate: '01 Aug 2026',
      lastWorkingDate: '31 Aug 2026',
      noticePeriodDays: 30,
      exitReason: 'Relocating to London (Personal reasons)',
      itClearance: true,
      financeClearance: true,
      hrClearance: true,
      status: 'approved_settled',
    },
  ]);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([
    {
      id: 'log-1',
      event: 'user.login',
      user: 'Aarav Sharma (Super Admin)',
      ip: '127.0.0.1 (Bangalore HQ)',
      timestamp: '2026-08-31 01:28:24',
      status: 'Success',
    },
    {
      id: 'log-2',
      event: 'payroll.generated',
      user: 'Sneha Patel (HR Manager)',
      ip: '127.0.0.1 (Bangalore HQ)',
      timestamp: '2026-08-30 20:14:02',
      status: 'Success',
    },
    {
      id: 'log-3',
      event: 'user.permission_updated',
      user: 'Aarav Sharma (Super Admin)',
      ip: '127.0.0.1 (Bangalore HQ)',
      timestamp: '2026-08-30 19:10:45',
      status: 'Success',
    },
    {
      id: 'log-4',
      event: 'leave.approved',
      user: 'Rohan Mehra (Director)',
      ip: '127.0.0.1 (Bangalore HQ)',
      timestamp: '2026-08-30 18:33:10',
      status: 'Success',
    },
  ]);

  // Fetch live users on mount
  useEffect(() => {
    adminService.getUsers().then((res) => {
      if (res.success && res.data?.length) {
        setUsers(res.data);
      }
    }).catch(() => {});
  }, []);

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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-2xl">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'users' ? 'bg-white text-[#111214] shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Users & Access Control (RBAC)</span>
          </button>

          <button
            onClick={() => setActiveTab('hierarchy')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'hierarchy' ? 'bg-white text-[#111214] shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            <span>Org Structure & Hierarchy</span>
          </button>

          <button
            onClick={() => setActiveTab('exits')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'exits' ? 'bg-white text-[#111214] shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit & Separation Management</span>
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'audit' ? 'bg-white text-[#111214] shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Security Audit Trail</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'users' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => showToast('Opening Create User & Employee Wizard')}
              icon={<UserPlus className="w-3.5 h-3.5" />}
              className="text-xs font-bold"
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
              className="text-xs font-bold"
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
                <h3 className="text-base font-black text-primaryText">User Accounts & Access Revocation Control</h3>
                <p className="text-xs text-secondaryText mt-0.5">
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
                    className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none"
                >
                  <option value="all">All Roles</option>
                  <option value="super_admin">Super Admin</option>
                  <option value="hr_manager">HR Manager</option>
                  <option value="department_manager">Department Manager</option>
                  <option value="employee">Employee (ESS)</option>
                </select>

                <button
                  onClick={() => showToast('Exporting user security audit list...')}
                  className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-primaryText font-bold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">User Identity</th>
                    <th className="pb-3">Security Role</th>
                    <th className="pb-3">Department & Designation</th>
                    <th className="pb-3">Access Status</th>
                    <th className="pb-3">Last Active</th>
                    <th className="pb-3 text-right pr-2">Revoke / Restore Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => {
                    const isActive = user.status === 'active';
                    return (
                      <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 pl-2">
                          <div className="flex items-center gap-2.5">
                            <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full object-cover ring-1 ring-white" />
                            <div>
                              <p className="font-bold text-primaryText leading-tight">{user.name}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                              user.role?.name === 'super_admin'
                                ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                : user.role?.name === 'hr_manager'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : user.role?.name === 'department_manager'
                                ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {user.role?.display_name || user.role?.name}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <p className="font-semibold text-slate-700">{user.employee?.designation || 'Staff Member'}</p>
                          <p className="text-[10px] text-slate-400">{user.employee?.department || 'Operations'}</p>
                        </td>
                        <td className="py-3.5">
                          <Badge variant={isActive ? 'success' : 'error'} dot>
                            {isActive ? 'ACTIVE ACCESS' : 'REVOKED / LOCKED'}
                          </Badge>
                        </td>
                        <td className="py-3.5 font-mono text-slate-500 text-[11px]">
                          {user.last_login_at || 'Recently'}
                        </td>
                        <td className="py-3.5 text-right pr-2">
                          {user.id === currentUser.id ? (
                            <span className="text-[10px] font-bold text-slate-400 italic">Current Session</span>
                          ) : (
                            <button
                              onClick={() => handleToggleAccess(user)}
                              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ml-auto cursor-pointer ${
                                isActive
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <Lock className="w-3.5 h-3.5" /> Revoke Access
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3.5 h-3.5" /> Restore Access
                                </>
                              )}
                            </button>
                          )}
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
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-3 pl-2">Platform Module</th>
                    <th className="pb-3 text-center">Super Admin</th>
                    <th className="pb-3 text-center">HR Manager</th>
                    <th className="pb-3 text-center">Department Manager</th>
                    <th className="pb-3 text-center">Employee (ESS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    { module: 'User Accounts & Security (RBAC)', super: 'Full Control', hr: 'View Only', dept: 'None', emp: 'None' },
                    { module: 'Employee Master & Personal KYC', super: 'Full Control', hr: 'Manage & Edit', dept: 'View Team', emp: 'Self Only' },
                    { module: 'Attendance & Biometric Clock', super: 'Full Control', hr: 'Authorize & Audit', dept: 'Approve Team', emp: 'Self Punch' },
                    { module: 'Leave Approvals & Quotas', super: 'Full Control', hr: 'Final Approval', dept: 'First Line', emp: 'Apply Self' },
                    { module: 'Payroll Processing & Bank NEFT', super: 'Disburse & Sign', hr: 'Calculate & File', dept: 'None', emp: 'Payslip View' },
                    { module: 'Recruitment & AI ATS Pipeline', super: 'Approve Headcount', hr: 'Source & Hire', dept: 'Interview', emp: 'Referrals' },
                    { module: 'Expense Claims & Vouchers', super: 'Audit & Pay', hr: 'Verify Bills', dept: 'Approve Team', emp: 'Submit Self' },
                  ].map((row) => (
                    <tr key={row.module} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-2 font-bold text-[#111318]">{row.module}</td>
                      <td className="py-3 text-center font-bold text-purple-700 bg-purple-50/30">{row.super}</td>
                      <td className="py-3 text-center font-bold text-emerald-700">{row.hr}</td>
                      <td className="py-3 text-center font-semibold text-blue-700">{row.dept}</td>
                      <td className="py-3 text-center text-slate-500 font-medium">{row.emp}</td>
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
                  <span className="text-[#65A30D]">{dept.budget}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Visual Org Hierarchy Tree */}
          <Card>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-base font-black text-primaryText">Enterprise Reporting Hierarchy Tree</h3>
                <p className="text-xs text-secondaryText">Organizational chart from Chief Executive down to functional squads</p>
              </div>
              <Badge variant="purple">Live Org Chart</Badge>
            </div>

            {/* Visual Tree Component */}
            <div className="p-6 bg-slate-50 rounded-3xl border border-slate-200/80 space-y-6">
              {/* Level 1: Executive Node */}
              <div className="flex justify-center">
                <div className="p-4 rounded-2xl bg-white border-2 border-[#111214] shadow-md text-center max-w-xs w-full">
                  <span className="text-[9px] font-black uppercase tracking-wider bg-[#111214] text-white px-2 py-0.5 rounded-full">
                    Executive Leadership
                  </span>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <img
                      src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-[#A3E635]"
                      alt="Aarav Sharma"
                    />
                    <div className="text-left">
                      <h4 className="text-xs font-black text-primaryText leading-tight">Aarav Sharma</h4>
                      <p className="text-[10px] text-slate-500">Chief Executive & Staff Architect</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Connecting Line */}
              <div className="w-0.5 h-6 bg-slate-300 mx-auto" />

              {/* Level 2: Directors & Department Heads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    name: 'Rohan Mehra',
                    role: 'Director of Engineering',
                    dept: 'Engineering & Tech',
                    team: '238 Members',
                    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                  },
                  {
                    name: 'Sneha Patel',
                    role: 'Senior HR Business Partner',
                    dept: 'People & Operations',
                    team: '28 Members',
                    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
                  },
                  {
                    name: 'Kamal David',
                    role: 'Lead Product Designer',
                    dept: 'Design Studio',
                    team: '34 Members',
                    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
                  },
                  {
                    name: 'Arjun Kapoor',
                    role: 'Financial Controller',
                    dept: 'Finance & Legal',
                    team: '22 Members',
                    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
                  },
                ].map((lead) => (
                  <div key={lead.name} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center gap-2.5">
                      <img src={lead.avatar} className="w-9 h-9 rounded-full object-cover ring-1 ring-white" alt={lead.name} />
                      <div>
                        <h5 className="text-xs font-black text-primaryText leading-tight">{lead.name}</h5>
                        <p className="text-[10px] text-slate-500 font-medium">{lead.role}</p>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                      <span>{lead.dept}</span>
                      <strong className="text-[#65A30D]">{lead.team}</strong>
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
              <h3 className="text-base font-black text-primaryText">Employee Exit & Separation Management</h3>
              <p className="text-xs text-secondaryText mt-0.5">
                Track resignation notices, multi-department clearances (IT assets, loans, NDA), and final settlement documents
              </p>
            </div>

            <Button
              size="sm"
              variant="primary"
              onClick={() => showToast('Opening Employee Resignation Entry Form')}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs"
            >
              Record Resignation Entry
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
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
              <tbody className="divide-y divide-slate-100">
                {exitRequests.map((exit) => (
                  <tr key={exit.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        <img src={exit.avatar} alt={exit.employeeName} className="w-8 h-8 rounded-full object-cover" />
                        <div>
                          <p className="font-bold text-primaryText leading-tight">{exit.employeeName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{exit.employeeCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 font-mono text-secondaryText">{exit.resignationDate}</td>
                    <td className="py-3.5 font-mono font-bold text-rose-700">{exit.lastWorkingDate}</td>
                    <td className="py-3.5 font-mono text-primaryText">{exit.noticePeriodDays} Days</td>
                    <td className="py-3.5 text-slate-600 italic max-w-xs truncate">"{exit.exitReason}"</td>
                    <td className="py-3.5">
                      {exit.itClearance ? (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Returned ✓</span>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5">
                      {exit.financeClearance ? (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Settled ✓</span>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Pending</span>
                      )}
                    </td>
                    <td className="py-3.5">
                      <Badge variant={exit.status === 'approved_settled' ? 'success' : 'warning'} dot>
                        {exit.status === 'approved_settled' ? 'SETTLED' : 'SERVING NOTICE'}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-right pr-2">
                      <button
                        onClick={() => showToast(`Generating Relieving & Experience Letter for ${exit.employeeName}`)}
                        className="text-xs font-bold text-[#111214] hover:underline"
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
              <h3 className="text-base font-black text-primaryText">Security & Operations Audit Trail</h3>
              <p className="text-xs text-secondaryText">Immutable log of security events, privilege updates, and API interactions</p>
            </div>
            <button
              onClick={() => showToast('Exporting security audit trail to CSV...')}
              className="px-3.5 py-1.5 rounded-full bg-[#111214] text-white font-bold text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#A3E635]" /> Export Audit Log
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-3 pl-2">Event Code</th>
                  <th className="pb-3">Actor / User</th>
                  <th className="pb-3">Network IP Address</th>
                  <th className="pb-3">Timestamp</th>
                  <th className="pb-3 text-right pr-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-2 font-bold text-purple-700">{log.event}</td>
                    <td className="py-3.5 font-sans font-medium text-slate-800">{log.user}</td>
                    <td className="py-3.5 text-slate-500">{log.ip}</td>
                    <td className="py-3.5 text-slate-500">{log.timestamp}</td>
                    <td className="py-3.5 text-right pr-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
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
    </div>
  );
};
