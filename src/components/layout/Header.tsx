import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Search,
  Settings,
  HelpCircle,
  Bell,
  Clock,
  ChevronDown,
  UserCheck,
  LogOut,
} from 'lucide-react';
import { Role } from '../../types/hrms';

export const Header: React.FC = () => {
  const {
    currentUser,
    activeTab,
    activeRole,
    setActiveRole,
    isCheckedIn,
    handleToggleCheckIn,
    workingSeconds,
    logout,
  } = useHRMS();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const formatTimer = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getPageTitle = () => {
    switch (activeTab) {
      case 'overview':
        if (activeRole === 'super_admin') {
          return {
            title: 'Enterprise Executive Command',
            subtitle: 'Global workforce health, payroll run status, security audits & infrastructure telemetry.',
          };
        } else if (activeRole === 'hr_manager') {
          return {
            title: 'HR Operations & People Hub',
            subtitle: 'Live biometric workforce attendance, leave queues, ATS hiring pipeline & birthdays.',
          };
        } else if (activeRole === 'department_manager') {
          return {
            title: 'Engineering Squad Command',
            subtitle: '18-member squad attendance roster, sprint deliverables, task sign-offs & budget track.',
          };
        } else {
          return {
            title: 'Employee Self-Service (ESS)',
            subtitle: 'Personal shift timer, leave balances, payslips, task board & expense claims.',
          };
        }
      case 'attendance':
        return {
          title: 'Attendance & Geofence Logs',
          subtitle: '"Detailed employee punch register, biometric shifts, and regularization requests."',
        };
      case 'leaves':
        return {
          title: 'Leaves & Holiday Calendar',
          subtitle: '"Track employee quotas, casual/sick balances, and company official holidays."',
        };
      case 'payroll':
        return {
          title: 'Payroll & Salary Statements',
          subtitle: '"Monthly CTC disbursement, statutory PF/PT/TDS compliance, and digital payslips."',
        };
      case 'recruitment':
        return {
          title: 'Recruitment & AI ATS Pipeline',
          subtitle: '"Job openings, applicant tracking, and AI-assisted candidate resume match scoring."',
        };
      case 'expenses':
        return {
          title: 'Expense Reimbursements',
          subtitle: '"Business expense vouchers, tax invoice attachments, and approval workflow."',
        };
      case 'assets':
        return {
          title: 'Company Asset Inventory',
          subtitle: '"IT hardware assets, serial numbers, warranty monitoring, and employee custodians."',
        };
      case 'tasks':
        return {
          title: 'Team Task Management',
          subtitle: '"Sprint deliverables, subtask checklists, and completion tracking."',
        };
      case 'ai_insights':
        return {
          title: 'AI Talent & Workforce Copilot',
          subtitle: '"Intelligent predictive attrition modeling, candidate matching, and shift optimization."',
        };
      case 'admin_suite':
        return {
          title: 'Super Admin Center & RBAC',
          subtitle: 'User access provisioning, role permissions matrix, security audit log, and org structure.',
        };
      case 'settings':
        return {
          title: 'Enterprise System & Security Settings',
          subtitle: 'Workspace configuration, SOC2 authentication policies, geofence radius, and automated backup governance.',
        };
      default:
        return {
          title: 'Workforce Overview',
          subtitle: '"Real-time biometric attendance, automated payroll, and AI-powered hiring."',
        };
    }
  };

  const { title, subtitle } = getPageTitle();

  const roles: { key: Role; label: string; desc: string }[] = [
    { key: 'super_admin', label: 'Super Admin', desc: 'Full enterprise control' },
    { key: 'hr_manager', label: 'HR Manager', desc: 'Recruitment & payroll' },
    { key: 'department_manager', label: 'Dept Manager', desc: 'Team & approvals' },
    { key: 'employee', label: 'Employee (ESS)', desc: 'My personal workspace & slips' },
  ];

  return (
    <header className="px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 bg-white/70 backdrop-blur-md sticky top-0 z-20">
      {/* Page Title & Subtitle */}
      <div>
        <h1 className="text-xl lg:text-2xl font-extrabold text-primaryText tracking-tight">{title}</h1>
        <p className="text-xs text-secondaryText font-medium mt-0.5">{subtitle}</p>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* Live Attendance Clock-In Widget */}
        <div className="flex items-center gap-2 bg-slate-50 border border-border/80 rounded-full px-3 py-1.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                isCheckedIn ? 'bg-brandGreen-500 animate-pulse' : 'bg-slate-300'
              }`}
            />
            <span className="font-mono font-bold text-primaryText text-xs">
              {isCheckedIn ? formatTimer(workingSeconds) : 'Shift Offline'}
            </span>
          </div>
          <button
            onClick={handleToggleCheckIn}
            className="px-3 py-1 rounded-full text-xs font-black transition-all shadow-xs"
            style={
              isCheckedIn
                ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                : { backgroundColor: '#A3E635', color: '#111214' }
            }
          >
            {isCheckedIn ? 'Clock Out' : 'Clock In'}
          </button>
        </div>

        {/* Search Bar with ⌘ K Shortcut */}
        <div className="relative w-48 sm:w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search employee, ID..."
            className="w-full bg-slate-50 hover:bg-white focus:bg-white text-xs pl-9 pr-12 py-2 rounded-full border border-slate-200 focus:border-brandLime-500 outline-none transition-all"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-[9px] text-slate-400 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
            <span>⌘</span>
            <span>K</span>
          </div>
        </div>

        {/* Notifications Icon Button */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-9 h-9 rounded-full bg-white border border-border hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors relative shadow-xs"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-brandRed-500 rounded-full ring-2 ring-white"></span>
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-3xl border border-border shadow-dropdown p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                <span className="font-bold text-primaryText uppercase text-[10px]">HR Alerts & Tasks</span>
                <span className="text-brandLime-700 font-bold text-[10px] cursor-pointer">Clear</span>
              </div>
              <div className="space-y-2">
                <div className="p-2.5 rounded-2xl bg-slate-50">
                  <p className="font-semibold text-primaryText">8 Leaves Pending Review</p>
                  <p className="text-[10px] text-secondaryText">Department manager sign-off needed.</p>
                </div>
                <div className="p-2.5 rounded-2xl bg-brandLime-50/60 border border-brandLime-200/50">
                  <p className="font-semibold text-brandLime-800">AI Resume Match Score 96%</p>
                  <p className="text-[10px] text-brandLime-700">Vikram Sengupta screened for Tech Lead.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Persona Switcher Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowRoleMenu(!showRoleMenu)}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 bg-white border border-border rounded-full hover:bg-slate-50 transition-all shadow-xs"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-7 h-7 rounded-full object-cover ring-1 ring-brandLime-400"
            />
            <span className="text-xs font-bold text-primaryText truncate max-w-[80px]">
              {currentUser.name.split(' ')[0]}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {showRoleMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-3xl border border-border shadow-dropdown p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-slate-100 mb-1 text-xs">
                <p className="font-bold text-primaryText">Select HRMS Persona</p>
                <p className="text-[10px] text-secondaryText">Instant preview of module permissions</p>
              </div>
              <div className="space-y-1">
                {roles.map((r) => (
                  <button
                    key={r.key}
                    onClick={() => {
                      setActiveRole(r.key);
                      setShowRoleMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-2xl text-xs transition-all"
                    style={
                      activeRole === r.key
                        ? { backgroundColor: '#111214', color: '#FFFFFF' }
                        : {}
                    }
                  >
                    <p className="font-semibold">{r.label}</p>
                    <p className={`text-[10px] ${activeRole === r.key ? 'text-slate-300' : 'text-secondaryText'}`}>
                      {r.desc}
                    </p>
                  </button>
                ))}
              </div>
              <div className="pt-2 mt-2 border-t border-slate-100">
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center justify-between transition-colors"
                >
                  <span>Sign Out</span>
                  <LogOut className="w-3.5 h-3.5 text-rose-500" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
