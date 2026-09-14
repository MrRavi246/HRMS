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
  ChevronDown,
  Building2,
  LogOut,
  UserCheck,
  Check,
} from 'lucide-react';
import { Role } from '../../types/hrms';

interface MenuItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  badge?: string;
}

export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, currentUser, setActiveRole, activeRole, logout } = useHRMS();
  const [showRoleMenu, setShowRoleMenu] = useState(false);

  const roleConfigs: { role: Role; label: string; badge: string; name: string }[] = [
    { role: 'super_admin', label: 'Super Admin', badge: 'ROOT', name: 'Ghanshyambhai Chovatiya' },
    { role: 'hr_manager', label: 'HR Manager', badge: 'PEOPLE', name: 'Riddhi Yogesh Puranik' },
    { role: 'department_manager', label: 'Dept Manager', badge: 'LEAD', name: 'Deshani Nikunj Ashokbhai' },
    { role: 'employee', label: 'Employee ESS', badge: 'STAFF', name: 'Ronak Rajeshbhai Chavda' },
  ];

  const superAdminMenu: MenuItem[] = [
    { id: 'overview', label: 'Executive Command', icon: LayoutDashboard },
    { id: 'admin_suite', label: 'Super Admin Center', icon: Building2, badge: 'RBAC' },
    { id: 'employees', label: 'All Employees Directory', icon: Users, badge: '106' },
    { id: 'attendance', label: 'Attendance & Logs', icon: Clock },
    { id: 'leaves', label: 'Leaves & Approvals', icon: CalendarCheck },
    { id: 'payroll', label: 'Payroll & Compensation', icon: CreditCard, badge: '₹4.8Cr' },
    { id: 'recruitment', label: 'Recruitment & ATS', icon: UserCheck },
    { id: 'expenses', label: 'Expense Vouchers', icon: Receipt },
    { id: 'assets', label: 'Asset Inventory', icon: Laptop },
    { id: 'tasks', label: 'Task Management', icon: CheckSquare },
  ];

  const hrMenu: MenuItem[] = [
    { id: 'overview', label: 'HR Operations Hub', icon: LayoutDashboard },
    { id: 'employees', label: 'Staff Directory', icon: Users, badge: '106' },
    { id: 'attendance', label: 'Biometric Attendance', icon: Clock, badge: 'Live' },
    { id: 'leaves', label: 'Leave Approval Queue', icon: CalendarCheck, badge: 'Review' },
    { id: 'recruitment', label: 'ATS & Recruitment', icon: UserCheck, badge: 'AI' },
    { id: 'payroll', label: 'Salary Processing', icon: CreditCard },
    { id: 'expenses', label: 'Expense Claims', icon: Receipt },
    { id: 'assets', label: 'Asset Custody', icon: Laptop },
    { id: 'tasks', label: 'HR Task Tracker', icon: CheckSquare },
  ];

  const deptManagerMenu: MenuItem[] = [
    { id: 'overview', label: 'Squad Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Squad Attendance', icon: Clock, badge: '18 Devs' },
    { id: 'tasks', label: 'Sprint Deliverables', icon: CheckSquare, badge: 'Active' },
    { id: 'leaves', label: 'Squad Leave Sign-offs', icon: CalendarCheck, badge: 'Pending' },
    { id: 'expenses', label: 'Department Claims', icon: Receipt },
    { id: 'employees', label: 'Team Members Roster', icon: Users },
  ];

  const employeeMenu: MenuItem[] = [
    { id: 'overview', label: 'My ESS Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'My Attendance Logs', icon: Clock },
    { id: 'leaves', label: 'My Leave Balances', icon: CalendarCheck },
    { id: 'payroll', label: 'My Payslips & Tax', icon: CreditCard },
    { id: 'expenses', label: 'My Expense Claims', icon: Receipt },
    { id: 'tasks', label: 'My Assigned Tasks', icon: CheckSquare },
    { id: 'employees', label: 'Colleague Directory', icon: Users },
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
        return 'SUPER ADMIN';
      case 'hr_manager':
        return 'HR MANAGER';
      case 'department_manager':
        return 'DEPT MANAGER';
      case 'employee':
        return 'EMPLOYEE ESS';
      default:
        return 'ENTERPRISE';
    }
  };

  const getSectionTitle = () => {
    switch (activeRole) {
      case 'super_admin':
        return 'ENTERPRISE MODULES';
      case 'hr_manager':
        return 'HR OPERATIONS';
      case 'department_manager':
        return 'SQUAD MANAGEMENT';
      case 'employee':
        return 'EMPLOYEE SELF-SERVICE';
      default:
        return 'MAIN MENU';
    }
  };

  const currentMenu = getCurrentMenu();

  const preferenceMenu = [
    { id: 'settings', label: 'System Settings', icon: Settings },
    { id: 'help', label: 'Help & Docs', icon: HelpCircle },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200/80 min-h-screen flex flex-col justify-between p-5 shrink-0 select-none">
      <div>
        {/* Brand Logo */}
        <div
          className="flex items-center gap-3 px-2 mb-6 cursor-pointer"
          onClick={() => setActiveTab('overview')}
        >
          <div
            className="w-9 h-9 rounded-2xl flex items-center justify-center text-[#111214] shadow-sm font-black shrink-0"
            style={{ backgroundColor: '#A3E635' }}
          >
            <Building2 className="w-5 h-5 text-[#111214] stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black tracking-tight text-[#111318] font-sans">
                CMK <span className="text-[#65A30D]">HRMS</span>
              </span>
            </div>
            <span className="text-[9px] font-extrabold bg-[#111214] text-white px-1.5 py-0.5 rounded tracking-wider">
              {getRoleHeaderTag()}
            </span>
          </div>
        </div>

        {/* User Account Switcher Card with 4-Role Dropdown */}
        <div className="relative mb-6">
          <div
            onClick={() => setShowRoleMenu(!showRoleMenu)}
            className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 flex items-center justify-between gap-3 cursor-pointer transition-all hover:bg-slate-100/70"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-xs"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111318] truncate">{currentUser.name}</p>
                <p className="text-[10px] text-slate-500 font-medium truncate capitalize">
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
            <button
              type="button"
              className="text-slate-400 hover:text-[#111318] p-1 transition-transform"
              style={{ transform: showRoleMenu ? 'rotate(180deg)' : 'none' }}
              title="Switch Role Persona"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Role Selector Dropdown */}
          {showRoleMenu && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-2 py-1 border-b border-slate-100 mb-1">
                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  Switch HRMS Persona
                </p>
              </div>
              {roleConfigs.map((cfg) => {
                const isSelected = activeRole === cfg.role;
                return (
                  <button
                    key={cfg.role}
                    type="button"
                    onClick={() => {
                      setActiveRole(cfg.role);
                      setShowRoleMenu(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                      isSelected
                        ? 'bg-[#111214] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate">{cfg.label}</span>
                        {isSelected && <Check className="w-3 h-3 text-[#A3E635] shrink-0" />}
                      </div>
                      <p className={`text-[9px] font-normal truncate ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                        {cfg.name}
                      </p>
                    </div>
                    <span
                      className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase ${
                        isSelected
                          ? 'bg-[#A3E635] text-[#111214]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {cfg.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* MAIN MENU */}
        <div className="space-y-5">
          <div>
            <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
              {getSectionTitle()}
            </p>
            <nav className="space-y-1">
              {currentMenu.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-extrabold transition-all duration-150"
                    style={
                      isActive
                        ? {
                            backgroundColor: '#111214',
                            color: '#FFFFFF',
                            boxShadow: '0 2px 8px rgba(17, 18, 20, 0.15)',
                          }
                        : {
                            color: '#64748B',
                          }
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: isActive ? '#FFFFFF' : '#94A3B8' }}
                      />
                      <span className={`truncate ${isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'}`}>
                        {item.label}
                      </span>
                    </div>
                    {item.badge && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#A3E635] text-[#111214]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* PREFERENCE */}
          <div>
            <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2">
              SYSTEM
            </p>
            <nav className="space-y-1">
              {preferenceMenu.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'settings') {
                        setActiveTab('settings');
                      } else {
                        alert('PulseCorp HRMS Enterprise Help & Support Center is online.');
                      }
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-colors ${
                      isActive
                        ? 'bg-[#111214] text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                onClick={logout}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors mt-1 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-500" />
                <span>Sign Out Workspace</span>
              </button>
            </nav>
          </div>
        </div>
      </div>

      {/* Bottom Compliance Badge */}
      <div className="pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>PulseCorp Cloud v2.6</span>
          <span className="w-2 h-2 rounded-full bg-emerald-500" title="Connected to Laravel API"></span>
        </div>
      </div>
    </aside>
  );
};
