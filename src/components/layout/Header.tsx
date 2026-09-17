import React, { useState, useEffect, useRef } from 'react';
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
  Menu,
  Shield,
  Briefcase,
  Users,
  User,
  Check,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Role } from '../../types/hrms';

interface HeaderProps {
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu, onOpenCommandPalette }) => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    activeRole,
    setActiveRole,
    isCheckedIn,
    handleToggleCheckIn,
    workingSeconds,
    logout,
    setModalState,
  } = useHRMS();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const roleMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Click outside to dismiss popovers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target as Node)) {
        setShowRoleMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowRoleMenu(false);
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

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
          subtitle: 'Detailed employee punch register, biometric shifts, and regularization requests.',
        };
      case 'leaves':
        return {
          title: 'Leaves & Holiday Calendar',
          subtitle: 'Track employee quotas, casual/sick balances, and company official holidays.',
        };
      case 'payroll':
        return {
          title: 'Payroll & Salary Statements',
          subtitle: 'Monthly CTC disbursement, statutory PF/PT/TDS compliance, and digital payslips.',
        };
      case 'recruitment':
        return {
          title: 'Recruitment & AI ATS Pipeline',
          subtitle: 'Job openings, applicant tracking, and AI-assisted candidate resume match scoring.',
        };
      case 'expenses':
        return {
          title: 'Expense Reimbursements',
          subtitle: 'Business expense vouchers, tax invoice attachments, and approval workflow.',
        };
      case 'assets':
        return {
          title: 'Company Asset Inventory',
          subtitle: 'IT hardware assets, serial numbers, warranty monitoring, and employee custodians.',
        };
      case 'tasks':
        return {
          title: 'Team Task Management',
          subtitle: 'Sprint deliverables, subtask checklists, and completion tracking.',
        };
      case 'ai_insights':
        return {
          title: 'AI Talent & Workforce Copilot',
          subtitle: 'Intelligent predictive attrition modeling, candidate matching, and shift optimization.',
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
          subtitle: 'Real-time biometric attendance, automated payroll, and AI-powered hiring.',
        };
    }
  };

  const { title, subtitle } = getPageTitle();

  const roleOptions: { role: Role; label: string; name: string; icon: any }[] = [
    { role: 'super_admin', label: 'Super Admin', name: 'Ghanshyambhai (Director)', icon: Shield },
    { role: 'hr_manager', label: 'HR Manager', name: 'Riddhi (HR Executive)', icon: Users },
    { role: 'department_manager', label: 'Dept Manager', name: 'Nikunj (Purchase Mgr)', icon: Briefcase },
    { role: 'employee', label: 'Employee ESS', name: 'Ronak (Sr Executive)', icon: User },
  ];

  return (
    <header className="px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/60 bg-white/75 backdrop-blur-xl sticky top-0 z-20 specular-top shadow-xs">
      {/* Page Title & Mobile Hamburger */}
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs tap-spring cursor-pointer"
            aria-label="Toggle navigation drawer"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div>
          <h1 className="text-lg sm:text-xl lg:text-2xl font-black text-[#111318] tracking-tight">{title}</h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{subtitle}</p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap sm:flex-nowrap">
        {/* Live Attendance Clock-In Widget */}
        <div className="flex items-center gap-2 bg-white/90 border border-slate-200/80 rounded-full px-3 py-1.5 shadow-2xs glass-pill">
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                isCheckedIn ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
              }`}
            />
            <span className="font-mono font-bold text-[#111318] text-xs">
              {isCheckedIn ? formatTimer(workingSeconds) : 'Shift Offline'}
            </span>
          </div>
          <button
            onClick={handleToggleCheckIn}
            className="px-3 py-1 rounded-full text-xs font-black transition-all shadow-xs tap-spring cursor-pointer"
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
        <div
          onClick={onOpenCommandPalette}
          className="relative w-44 sm:w-56 cursor-pointer tap-spring"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            readOnly
            placeholder="Search or ⌘K..."
            onClick={onOpenCommandPalette}
            className="w-full bg-white/80 hover:bg-white text-xs pl-9 pr-12 py-2 rounded-full border border-slate-200 focus:border-slate-400 outline-none transition-all shadow-2xs cursor-pointer select-none font-medium"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-[9px] text-slate-500 font-bold bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
            <span>⌘</span>
            <span>K</span>
          </div>
        </div>

        {/* Notifications Icon Button */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-9 h-9 rounded-full bg-white border border-slate-200/80 hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors relative shadow-2xs tap-spring cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 bg-white/95 backdrop-blur-2xl rounded-3xl border border-slate-200/80 shadow-dropdown p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs specular-top">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                <span className="font-bold text-[#111318] uppercase text-[10px] tracking-wider">HR Alerts & Tasks</span>
                <span
                  onClick={() => setShowNotifications(false)}
                  className="text-[#65A30D] font-bold text-[10px] cursor-pointer hover:underline"
                >
                  Close
                </span>
              </div>
              <div className="space-y-2">
                <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <p className="font-bold text-[#111318]">8 Leaves Pending Review</p>
                  <p className="text-[10px] text-slate-500">Department manager sign-off needed in queue.</p>
                </div>
                <div className="p-2.5 rounded-2xl bg-[#F7FEE7] border border-[#D9F99D]/80">
                  <p className="font-bold text-[#4D7C0F]">AI Resume Match Score 96%</p>
                  <p className="text-[10px] text-[#65A30D]">Vikram Sengupta screened for Senior Full Stack.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Current User Profile Pill (Avatar + Name + Chevron in one pill) */}
        <div ref={roleMenuRef} className="relative">
          <div className="flex items-center bg-white border border-slate-200/80 rounded-full hover:bg-slate-50 transition-all shadow-2xs pl-1 pr-2.5 py-1 gap-2">
            {/* Click avatar directly to open Profile view & edit modal */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowRoleMenu(false);
                setModalState((prev) => ({ ...prev, viewProfile: true }));
              }}
              className="relative rounded-full focus:outline-none focus:ring-2 focus:ring-[#A3E635] cursor-pointer group/avatar shrink-0 tap-spring"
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
              className="p-0.5 -mr-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-700 transition-colors cursor-pointer tap-spring"
              title="More account options"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showRoleMenu ? 'rotate-180 text-slate-800' : ''}`}
              />
            </button>
          </div>

          {showRoleMenu && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white/95 backdrop-blur-2xl rounded-3xl border border-slate-200/80 shadow-dropdown p-3 z-50 animate-in fade-in zoom-in-95 duration-150 specular-top">
              {/* Profile Card */}
              <div
                onClick={() => {
                  setShowRoleMenu(false);
                  setModalState((prev) => ({ ...prev, viewProfile: true }));
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-colors mb-3 cursor-pointer group"
                title="Click to view & edit profile"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-2xs group-hover:scale-105 transition-transform"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-[#111318] truncate">{currentUser.name}</p>
                    <span className="text-[10px] text-blue-600 font-bold group-hover:underline">Edit ↗</span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-medium truncate">{currentUser.email}</p>
                  <span
                    className="inline-block text-[9px] font-black uppercase tracking-wider bg-[#111214] px-2 py-0.5 rounded-md mt-1"
                    style={{ color: 'var(--accent, #A3E635)' }}
                  >
                    {activeRole.replace('_', ' ')}
                  </span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="pt-2 border-t border-slate-100 space-y-1 mb-2">
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true }));
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#65A30D]" />
                    <span>View & Edit Profile</span>
                  </div>
                  <span className="text-[9px] font-black bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full">
                    Basic Info
                  </span>
                </button>

                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setActiveTab('settings');
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    <span>Appearance & Settings</span>
                  </div>
                </button>
              </div>

              {/* Interactive Role Switcher */}
              <div className="pt-2 border-t border-slate-100 mb-2">
                <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                  <span>Switch Active Role</span>
                  <span className="text-[9px] text-[#65A30D] font-bold">1-Click Test</span>
                </p>
                <div className="space-y-1">
                  {roleOptions.map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = activeRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        onClick={() => {
                          setActiveRole(opt.role);
                          setShowRoleMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-bold transition-all tap-spring cursor-pointer ${
                          isSelected
                            ? 'bg-[#111214] text-white shadow-xs'
                            : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-[#A3E635]' : 'text-slate-400'}`} />
                          <div className="text-left min-w-0">
                            <p className={`text-xs font-bold leading-tight ${isSelected ? 'text-white' : 'text-[#111318]'}`}>
                              {opt.label}
                            </p>
                            <p className={`text-[10px] truncate ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                              {opt.name}
                            </p>
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#A3E635] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sign Out Button */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2">
                    <LogOut className="w-3.5 h-3.5 text-rose-500" />
                    <span>Sign Out Workspace</span>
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
