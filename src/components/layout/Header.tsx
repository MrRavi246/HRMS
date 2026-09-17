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
  User,
} from 'lucide-react';
import { Role } from '../../types/hrms';

export const Header: React.FC = () => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    activeRole,
    isCheckedIn,
    handleToggleCheckIn,
    workingSeconds,
    logout,
    setModalState,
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
                : { backgroundColor: 'var(--accent, #A3E635)', color: 'var(--accent-fg, #111214)' }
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

        {/* Current User Profile Pill (Matches UI screenshot: Avatar + Name + Chevron in one pill) */}
        <div className="relative">
          <div className="flex items-center bg-white border border-border rounded-full hover:bg-slate-50 transition-all shadow-xs pl-1 pr-2.5 py-1 gap-2">
            {/* Click avatar directly to open Profile view & edit modal */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowRoleMenu(false);
                setModalState((prev) => ({ ...prev, viewProfile: true }));
              }}
              className="relative rounded-full focus:outline-none focus:ring-2 focus:ring-[#A3E635] cursor-pointer group/avatar shrink-0"
              title="Click profile picture to view profile & edit basic info"
            >
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-7 h-7 rounded-full object-cover ring-2 ring-[#A3E635] group-hover/avatar:scale-105 transition-transform"
              />
            </button>

            {/* User First Name (Clicking also opens Profile modal) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowRoleMenu(false);
                setModalState((prev) => ({ ...prev, viewProfile: true }));
              }}
              className="text-xs font-bold text-primaryText truncate max-w-[90px] text-left hover:text-blue-600 transition-colors cursor-pointer"
              title="Click to view profile & edit basic info"
            >
              {currentUser.name.split(' ')[0]}
            </button>

            {/* Chevron toggle inside the pill */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowRoleMenu(!showRoleMenu);
              }}
              className="p-0.5 -mr-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              title="More account options"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showRoleMenu ? 'rotate-180 text-slate-800' : ''}`}
              />
            </button>
          </div>

          {showRoleMenu && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-3xl border border-border shadow-dropdown p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div
                onClick={() => {
                  setShowRoleMenu(false);
                  setModalState((prev) => ({ ...prev, viewProfile: true }));
                }}
                className="flex items-center gap-2.5 p-2 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-colors mb-2 cursor-pointer group"
                title="Click to view & edit profile"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-full object-cover ring-1 ring-white group-hover:scale-105 transition-transform"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-primaryText truncate">{currentUser.name}</p>
                    <span className="text-[10px] text-blue-600 font-bold group-hover:underline">Edit ↗</span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono truncate">{currentUser.email}</p>
                  <span
                    className="inline-block text-[9px] font-black uppercase tracking-wider bg-[#111214] px-2 py-0.5 rounded-md mt-1"
                    style={{ color: 'var(--accent, #A3E635)' }}
                  >
                    {activeRole.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1">
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true }));
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#65A30D]" />
                    <span>View & Edit Profile</span>
                  </div>
                  <span className="text-[9px] font-black bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full">
                    Basic Info
                  </span>
                </button>

                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setActiveTab('settings');
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    <span>Appearance & Settings</span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <LogOut className="w-3.5 h-3.5 text-rose-500" />
                    <span>Sign Out</span>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
