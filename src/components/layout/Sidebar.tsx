import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  LayoutDashboard,
  Clock,
  CalendarCheck,
  CreditCard,
  Users,
  Receipt,
  Laptop,
  CheckSquare,
  Settings,
  HelpCircle,
  Building2,
  LogOut,
  UserCheck,
  Check,
  GitFork,
  X,
  Sparkles,
  Shield,
  ShieldCheck,
  Timer,
  ClipboardCheck,
  IdCard,
  User,
  FileText,
  PartyPopper,
  Radio,
} from 'lucide-react';
import { Role } from '../../types/hrms';

import { getEmployeesUnderManager, getColleaguesForEmployee } from '../../utils/employeeScoping';

interface MenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  badge?: string;
}

interface SidebarProps {
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpenMobile = false, onCloseMobile }) => {
  const { activeTab, setActiveTab, currentUser, activeRole, logout, employees, leaveRequests, showToast, dailyActivityReports, companyEvents } = useHRMS();

  const totalHeadcount = (employees?.length || 107).toString();
  const pendingHrLeavesCount = leaveRequests.filter(
    (r) => r.status === 'pending_hr' || r.status === 'pending'
  ).length;

  const squadEmployees = getEmployeesUnderManager(employees, currentUser);
  const colleagueEmployees = getColleaguesForEmployee(employees, currentUser, true);
  const pendingSquadLeavesCount = leaveRequests.filter((l) => {
    const isPending = l.status === 'pending_manager' || l.status === 'pending';
    if (!isPending) return false;
    return (
      squadEmployees.some((e) => e.employee_code === l.employeeId || e.name === l.employeeName) ||
      (currentUser.department && l.department?.toLowerCase() === currentUser.department.toLowerCase())
    );
  }).length;

  // DAR status computations for today
  const todayStr = new Date().toISOString().split('T')[0];
  const submittedEmployeeCodes = new Set(
    (dailyActivityReports || [])
      .filter((r) => (r.reportDate || r.date) === todayStr)
      .map((r) => r.employeeId)
  );

  const totalPendingDARs = (employees || []).filter(
    (emp) => !submittedEmployeeCodes.has(emp.employee_code) && !submittedEmployeeCodes.has(emp.id)
  ).length;

  const squadPendingDARs = squadEmployees.filter(
    (emp) => !submittedEmployeeCodes.has(emp.employee_code) && !submittedEmployeeCodes.has(emp.id)
  ).length;

  const currentEmpCode = currentUser.employeeCode || currentUser.id;
  const isMyDARSubmittedToday = (dailyActivityReports || []).some(
    (r) => (r.employeeId === currentEmpCode || r.employeeId === currentUser.employeeCode || r.employeeId === currentUser.id) && (r.reportDate || r.date) === todayStr
  );

  const upcomingEventsCount = (companyEvents || []).filter((e) => e.status !== 'cancelled').length;

  const superAdminMenu: MenuItem[] = [
    { id: 'overview', label: 'Executive Command', icon: LayoutDashboard },
    { id: 'admin_suite', label: 'Super Admin Center', icon: Building2, badge: 'RBAC' },
    { id: 'upcoming_events', label: 'Upcoming Events & Galas', icon: PartyPopper, badge: upcomingEventsCount > 0 ? `${upcomingEventsCount}` : undefined },
    { id: 'branches', label: 'Branch & Holiday Hub', icon: Building2, badge: 'Hub' },
    { id: 'employees', label: 'All Employees Directory', icon: Users, badge: totalHeadcount },
    { id: 'employee_master', label: 'Master Dossier Tracker', icon: ClipboardCheck, badge: '8 Sec' },
    { id: 'hierarchy', label: 'Org Hierarchy Tree', icon: GitFork },
    { id: 'attendance', label: 'Attendance & Logs', icon: Clock },
    { id: 'integrations', label: 'Biometric DB Sync', icon: Radio, badge: 'Agent' },
    { id: 'dar', label: 'Daily Activity Reports (DAR)', icon: FileText, badge: totalPendingDARs > 0 ? `${totalPendingDARs} Pending` : undefined },
    { id: 'shifts', label: 'Shift Timings', icon: Timer },
    { id: 'leaves', label: 'Leaves & Approvals', icon: CalendarCheck, badge: pendingHrLeavesCount > 0 ? `${pendingHrLeavesCount}` : undefined },
    { id: 'payroll', label: 'Payroll & Compensation', icon: CreditCard, badge: '₹58.8L' },
    { id: 'employer_pf', label: 'Employer Side PF', icon: ShieldCheck, badge: 'EPFO' },
    { id: 'recruitment', label: 'Recruitment & ATS', icon: UserCheck },
    { id: 'expenses', label: 'Expense Vouchers', icon: Receipt },
    { id: 'assets', label: 'Asset Inventory', icon: Laptop },
    { id: 'tasks', label: 'Task Management', icon: CheckSquare },
  ];

  const hrMenu: MenuItem[] = [
    { id: 'overview', label: 'HR Operations Hub', icon: LayoutDashboard },
    { id: 'upcoming_events', label: 'Upcoming Events & Hub', icon: PartyPopper, badge: upcomingEventsCount > 0 ? `${upcomingEventsCount}` : undefined },
    { id: 'branches', label: 'Branches & Holidays', icon: Building2, badge: 'Hub' },
    { id: 'employees', label: 'Staff Directory', icon: Users, badge: totalHeadcount },
    { id: 'employee_master', label: 'Pending Master Tracker', icon: ClipboardCheck, badge: 'Track & Add' },
    { id: 'hierarchy', label: 'Company Hierarchy', icon: GitFork },
    { id: 'shifts', label: 'Shift Timings', icon: Timer, badge: '7 Shifts' },
    { id: 'attendance', label: 'Biometric Attendance', icon: Clock, badge: 'Live' },
    { id: 'integrations', label: 'Biometric DB Sync', icon: Radio, badge: 'Agent' },
    { id: 'dar', label: 'Daily Activity Reports (DAR)', icon: FileText, badge: totalPendingDARs > 0 ? `${totalPendingDARs} Pending` : undefined },
    { id: 'leaves', label: 'Leave Approval Queue', icon: CalendarCheck, badge: pendingHrLeavesCount > 0 ? `${pendingHrLeavesCount}` : undefined },
    { id: 'recruitment', label: 'ATS & Recruitment', icon: UserCheck, badge: 'AI' },
    { id: 'payroll', label: 'Salary Processing', icon: CreditCard, badge: '₹58.8L' },
    { id: 'employer_pf', label: 'Employer Side PF', icon: ShieldCheck, badge: 'EPFO' },
    { id: 'admin_suite', label: 'User Roles & Permissions', icon: ShieldCheck, badge: 'RBAC' },
    { id: 'expenses', label: 'Expense Claims', icon: Receipt },
    { id: 'assets', label: 'Asset Custody', icon: Laptop },
    { id: 'tasks', label: 'HR Task Tracker', icon: CheckSquare },
  ];

  const deptManagerMenu: MenuItem[] = [
    { id: 'overview', label: 'Squad Dashboard', icon: LayoutDashboard },
    { id: 'upcoming_events', label: 'Upcoming Events & Celebrations', icon: PartyPopper, badge: upcomingEventsCount > 0 ? `${upcomingEventsCount}` : undefined },
    { id: 'attendance', label: 'Squad Attendance', icon: Clock, badge: 'Active' },
    { id: 'dar', label: 'Squad Activity Reports (DAR)', icon: FileText, badge: squadPendingDARs > 0 ? `${squadPendingDARs} Due` : undefined },
    { id: 'tasks', label: 'Sprint Deliverables', icon: CheckSquare, badge: 'Active' },
    { id: 'leaves', label: 'Squad Leave Sign-offs', icon: CalendarCheck, badge: pendingSquadLeavesCount > 0 ? `${pendingSquadLeavesCount}` : undefined },
    { id: 'expenses', label: 'Department Claims', icon: Receipt },
    { id: 'employees', label: 'Team Members Roster', icon: Users, badge: squadEmployees.length > 0 ? `${squadEmployees.length}` : undefined },
    { id: 'employee_master', label: 'Team Master Dossiers', icon: ClipboardCheck },
    { id: 'hierarchy', label: 'Department Hierarchy', icon: GitFork },
  ];

  const employeeMenu: MenuItem[] = [
    { id: 'overview', label: 'My ESS Dashboard', icon: LayoutDashboard },
    { id: 'upcoming_events', label: 'Upcoming Events & Celebrations', icon: PartyPopper, badge: upcomingEventsCount > 0 ? `${upcomingEventsCount}` : undefined },
    { id: 'my_master_profile', label: 'My Master Profile', icon: IdCard, badge: '8 Sec' },
    { id: 'dar', label: 'My Daily Work (DAR)', icon: FileText, badge: isMyDARSubmittedToday ? 'Submitted' : 'Due 11:59PM' },
    { id: 'attendance', label: 'My Attendance Logs', icon: Clock },
    { id: 'leaves', label: 'My Leave Balances', icon: CalendarCheck },
    { id: 'payroll', label: 'My Payslips & Tax', icon: CreditCard },
    { id: 'expenses', label: 'My Expense Claims', icon: Receipt },
    { id: 'tasks', label: 'My Assigned Tasks', icon: CheckSquare },
    { id: 'employees', label: 'Colleague Directory', icon: Users, badge: colleagueEmployees.length > 0 ? `${colleagueEmployees.length}` : undefined },
    { id: 'hierarchy', label: 'Team Hierarchy', icon: GitFork },
  ];

  const getCurrentMenu = (): MenuItem[] => {
    switch (activeRole) {
      case 'super_admin':
        return superAdminMenu;
      case 'hr_manager':
        return hrMenu;
      case 'department_manager':
        return deptManagerMenu;
      case 'employee':
        return employeeMenu;
      default:
        return superAdminMenu;
    }
  };

  const getRoleHeaderTag = () => {
    switch (activeRole) {
      case 'super_admin':
        return 'Super Admin';
      case 'hr_manager':
        return 'HR Manager';
      case 'department_manager':
        return 'Dept Manager';
      case 'employee':
        return 'Employee ESS';
      default:
        return 'Enterprise';
    }
  };

  const getSectionTitle = () => {
    switch (activeRole) {
      case 'super_admin':
        return 'Enterprise modules';
      case 'hr_manager':
        return 'HR operations';
      case 'department_manager':
        return 'Squad management';
      case 'employee':
        return 'Employee self-service';
      default:
        return 'Main menu';
    }
  };

  const currentMenu = getCurrentMenu();

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div>
        {/* Brand Logo Header */}
        <div className="flex items-center justify-between px-2 mb-5">
          <div
            className="flex items-center gap-3 cursor-pointer tap-spring group min-w-0"
            onClick={() => handleNavClick('overview')}
          >
            <div className="h-11 w-11 rounded-2xl bg-white dark:bg-white/95 border border-slate-200/90 dark:border-slate-300 shadow-xs flex items-center justify-center p-1.5 shrink-0 transition-transform group-hover:scale-105">
              <img
                src="/cmk-logo.png"
                alt="CMK Electro Power"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black tracking-tight text-[#111318] dark:text-[#F5F5F7] font-sans truncate">
                  CMK <span style={{ color: 'var(--accent)' }}>HRMS</span>
                </span>
              </div>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-[var(--color-text-muted)] truncate -mt-0.5">
                Electro Power Pvt. Ltd.
              </p>
              <div className="mt-0.5">
                <span className="inline-block text-[10px] font-bold bg-slate-100 dark:bg-[var(--surface-3)] text-[var(--color-text-secondary)] dark:text-[var(--color-text-muted)] px-1.5 py-0.5 rounded">
                  {getRoleHeaderTag()}
                </span>
              </div>
            </div>
          </div>

          {/* Close Mobile Drawer Button */}
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-[var(--color-text-muted)] hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Authenticated User Identity Card */}
        <div className="mb-4 p-2.5 rounded-2xl bg-white/90 dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-between gap-2.5 shadow-xs glass-card">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-9 h-9 rounded-full object-cover ring-2 ring-white dark:ring-[var(--surface-3)] shadow-xs shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#111318] dark:text-[#F5F5F7] truncate leading-tight" title={currentUser.name}>
                {currentUser.name}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-[var(--color-text-muted)] font-medium truncate capitalize mt-0.5">
                {activeRole === 'super_admin'
                  ? 'Super Admin'
                  : activeRole === 'hr_manager'
                  ? 'HR Manager'
                  : activeRole === 'department_manager'
                  ? 'Dept Manager'
                  : 'Employee (ESS)'}
              </p>
            </div>
          </div>
          <span
            className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
            style={{ backgroundColor: 'var(--surface-3, #F1F3F6)', color: 'var(--color-text-secondary, #64748B)' }}
          >
            {activeRole === 'super_admin' ? 'Root' : activeRole === 'hr_manager' ? 'HR' : activeRole === 'department_manager' ? 'Mgr' : 'Staff'}
          </span>
        </div>

        {/* MAIN MENU */}
        <div className="space-y-4">
          <div>
            <p className="px-3 type-caption font-semibold text-slate-400 dark:text-[var(--color-text-muted)] mb-2">
              {getSectionTitle()}
            </p>
            <nav className="space-y-1">
              {currentMenu.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    title={item.label}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer group sidebar-nav-btn overflow-hidden ${
                      isActive
                        ? 'is-active bg-[#111214] dark:bg-[var(--sidebar-active,#2C2C2E)] text-white shadow-xs'
                        : 'text-slate-600 dark:text-[#A1A1A6] hover:text-slate-900 dark:hover:text-[#F5F5F7] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2,#2C2C2E)] active:bg-slate-200/80 dark:active:bg-[var(--surface-3,#3A3A3C)]'
                    }`}
                    style={
                      isActive
                        ? {
                            boxShadow: '0 4px 16px -2px rgba(0, 0, 0, 0.25), inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 text-left">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors duration-120 ease-out ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-400 dark:text-[#8E8E93] group-hover:text-slate-900 dark:group-hover:text-[#F5F5F7]'
                        }`}
                      />
                      <span className="truncate leading-tight">
                        {item.label}
                      </span>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ml-2 transition-colors duration-120 ease-out ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-[var(--surface-3,#3A3A3C)] text-slate-600 dark:text-[#A1A1A6] group-hover:text-slate-900 dark:group-hover:text-[#F5F5F7]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* SYSTEM PREFERENCES */}
          <div>
            <p className="px-3 type-caption font-semibold text-slate-400 dark:text-[var(--color-text-muted)] mb-2">
              System
            </p>
            <nav className="space-y-1">
              <button
                onClick={() => handleNavClick('settings')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold cursor-pointer group sidebar-nav-btn overflow-hidden ${
                  activeTab === 'settings'
                    ? 'is-active bg-[#111214] dark:bg-[var(--sidebar-active,#2C2C2E)] text-white shadow-sm'
                    : 'text-slate-600 dark:text-[#A1A1A6] hover:text-slate-900 dark:hover:text-[#F5F5F7] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2,#2C2C2E)] active:bg-slate-200/80 dark:active:bg-[var(--surface-3,#3A3A3C)]'
                }`}
                style={
                  activeTab === 'settings'
                    ? { boxShadow: '0 4px 16px -2px rgba(0, 0, 0, 0.25), inset 0 1px 0 0 rgba(255, 255, 255, 0.08)' }
                    : undefined
                }
              >
                <Settings
                  className={`w-4 h-4 transition-colors duration-120 ease-out ${
                    activeTab === 'settings'
                      ? 'text-white'
                      : 'text-slate-400 dark:text-[#8E8E93] group-hover:text-slate-900 dark:group-hover:text-[#F5F5F7]'
                  }`}
                />
                <span>System Settings</span>
              </button>

              <button
                onClick={() => {
                  showToast('CMK HRMS Enterprise v2.6 Knowledge Base: All compliance, attendance, and payroll guides active.');
                  if (onCloseMobile) onCloseMobile();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-slate-600 dark:text-[#A1A1A6] hover:text-slate-900 dark:hover:text-[#F5F5F7] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2,#2C2C2E)] active:bg-slate-200/80 dark:active:bg-[var(--surface-3,#3A3A3C)] cursor-pointer group sidebar-nav-btn overflow-hidden"
              >
                <HelpCircle className="w-4 h-4 text-slate-400 dark:text-[#8E8E93] group-hover:text-slate-900 dark:group-hover:text-[#F5F5F7] transition-colors duration-120 ease-out" />
                <span>Help & Docs</span>
              </button>

              <button
                onClick={() => {
                  if (onCloseMobile) onCloseMobile();
                  logout();
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-rose-600 dark:text-[#FF453A] hover:bg-rose-50 dark:hover:bg-[var(--color-destructive-muted)] active:bg-rose-100 dark:active:bg-rose-900/30 transition-colors duration-120 ease-out mt-1 cursor-pointer group sidebar-nav-btn overflow-hidden"
              >
                <LogOut className="w-4 h-4 text-rose-500 dark:text-[#FF453A] transition-colors duration-120 ease-out" />
                <span>Sign Out Workspace</span>
              </button>
            </nav>
          </div>
        </div>
      </div>

      {/* Bottom Compliance Badge */}
      <div className="pt-4 border-t border-slate-200/80 dark:border-[var(--color-border)]">
        <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-[var(--color-text-muted)] font-medium">
          <span>CMK HRMS Enterprise v2.6</span>
          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-[var(--color-success-text)] text-[10px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Cloud Sync
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar - Pinned */}
      <aside className="hidden lg:flex w-[295px] xl:w-[315px] bg-white/95 dark:bg-[var(--sidebar-bg)] border-r border-slate-200/80 dark:border-[var(--color-border)] h-screen sticky top-0 flex-col justify-between p-3.5 sm:p-4 shrink-0 select-none glass-surface z-30 overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Sliding Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop Scrim */}
          <div
            className="fixed inset-0 bg-slate-950/40 dark:bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={onCloseMobile}
          />

          {/* Drawer Panel */}
          <div className="relative w-[310px] max-w-[88vw] bg-white dark:bg-[var(--sidebar-bg)] border-r border-slate-200/80 dark:border-[var(--color-border)] h-full shadow-2xl p-4 z-10 flex flex-col justify-between animate-in slide-in-from-left duration-200 glass-surface">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
