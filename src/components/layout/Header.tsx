import React, { useState, useEffect, useRef } from 'react';
import { useHRMS, useLiveWorkingSeconds } from '../../context/HRMSContext';
import { useTheme } from '../../context/ThemeContext';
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
  User,
  CheckCircle2,
  Sparkles,
  CheckSquare,
  Check,
  Plus,
  Sun,
  Moon,
  Key,
} from 'lucide-react';

interface HeaderProps {
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
}

const LiveClockText: React.FC<{ isCheckedIn: boolean; formatTimer: (s: number) => string }> = React.memo(
  ({ isCheckedIn, formatTimer }) => {
    const seconds = useLiveWorkingSeconds(isCheckedIn);
    return (
      <span className="font-mono font-bold text-[#111318] dark:text-[var(--color-text-primary)] text-xs tabular-nums">
        {isCheckedIn ? formatTimer(seconds) : 'Shift Offline'}
      </span>
    );
  }
);
LiveClockText.displayName = 'LiveClockText';

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu, onOpenCommandPalette }) => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    activeRole,
    isCheckedIn,
    handleToggleCheckIn,
    logout,
    setModalState,
    personalTodos,
    togglePersonalTodo,
    addPersonalTodo,
  } = useHRMS();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showQuickTodos, setShowQuickTodos] = useState(false);
  const [quickTodoInput, setQuickTodoInput] = useState('');

  const { isDark, setThemeMode } = useTheme();
  const toggleTheme = () => setThemeMode(isDark ? 'light' : 'dark');

  const isMac = typeof window !== 'undefined' && /(Mac|iPhone|iPod|iPad)/i.test(navigator.platform || navigator.userAgent || '');

  const roleMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const quickTodoRef = useRef<HTMLDivElement>(null);

  // Click outside to dismiss popovers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target as Node)) {
        setShowRoleMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (quickTodoRef.current && !quickTodoRef.current.contains(e.target as Node)) {
        setShowQuickTodos(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowRoleMenu(false);
        setShowNotifications(false);
        setShowQuickTodos(false);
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
            subtitle: '18-member squad attendance roster, sprint deliverables, task sign-offs & team operations.',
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
          title: activeRole === 'hr_manager' ? 'User Roles & Permissions Management' : 'Super Admin Center & RBAC',
          subtitle:
            activeRole === 'hr_manager'
              ? 'Grant HR Manager and Super Admin rights, configure module privileges, and manage user accounts.'
              : 'User access provisioning, role permissions matrix, security audit log, and org structure.',
        };
      case 'branches':
        return {
          title: 'Branch Network & Holiday Hub',
          subtitle: 'Multi-campus facilities, stationed workforce rosters, and regional statutory holiday calendars.',
        };
      case 'settings':
        return {
          title: 'Enterprise System & Security Settings',
          subtitle: 'Workspace configuration, SOC2 authentication policies, geofence radius, and automated backup governance.',
        };
      case 'dar':
        return {
          title: 'Daily Activity Reports (DAR)',
          subtitle:
            activeRole === 'employee'
              ? 'Log tasks and daily progress (open until 11:59 PM cutoff) with time tracking & achievements.'
              : 'Monitor enterprise-wide employee daily activity reports, submission logs, and pending DAR reminders.',
        };
      case 'upcoming_events':
        return {
          title: 'Upcoming Events & Celebrations Hub',
          subtitle:
            activeRole === 'super_admin' || activeRole === 'hr_manager'
              ? 'Schedule company events, monitor employee birthdays, marriage anniversaries, work service milestones & achievements.'
              : 'Company festivities, peer birthdays, marriage anniversaries, milestone achievements & celebratory cheers.',
        };
      case 'employees':
        return {
          title: 'Employee Master Directory',
          subtitle: 'Browse 106 organization personnel, designations, departments & employment statuses.',
        };
      case 'employee_master':
        return {
          title: 'Master Dossier Tracker',
          subtitle: 'Comprehensive 8-section personnel files, statutory PF/ESI, bank credentials & KYC compliance.',
        };
      case 'my_master_profile':
        return {
          title: 'My Master Profile Dossier',
          subtitle: 'Personal information, contact details, bank accounts, family background & statutory credentials.',
        };
      case 'hierarchy':
        return {
          title: 'Organizational Hierarchy Tree',
          subtitle: 'Interactive enterprise reporting topology, executive structure, and department squad trees.',
        };
      case 'shifts':
        return {
          title: 'Shift Timings & Rotational Rosters',
          subtitle: 'Configured working shifts, start/end windows, grace minutes, and departmental allocations.',
        };
      case 'employer_pf':
        return {
          title: 'Employer Side PF Statements',
          subtitle: 'EPFO statutory contributions, admin charges, EDLI rates, and monthly compliance reconciliation.',
        };
      case 'moneed_view':
        return {
          title: 'Executive Financial Telemetry',
          subtitle: 'Real-time operational cashflow, payroll reserve health, and enterprise budget analytics.',
        };
      case 'employee_detail':
        return {
          title: 'Employee Dossier & Performance Profile',
          subtitle: 'Deep profile inspection, salary structure, document repository, and lifecycle history.',
        };
      case 'admin_detail':
        return {
          title: 'Administrator Profile & Audit Trail',
          subtitle: 'System administrative credentials, security role matrix, and access logs.',
        };
      default:
        return {
          title: 'Workforce Overview',
          subtitle: 'Real-time biometric attendance, automated payroll, and AI-powered hiring.',
        };
    }
  };

  const { title, subtitle } = getPageTitle();

  return (
    <header className="shrink-0 px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b bg-white/75 dark:bg-[var(--header-bg)] backdrop-blur-xl sticky top-0 z-20 specular-top shadow-xs" style={{ borderColor: 'var(--color-border)' }}>
      {/* Page Title & Mobile Hamburger */}
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden w-9 h-9 rounded-xl bg-white dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-center text-slate-700 dark:text-[var(--color-text-primary)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors shadow-2xs tap-spring cursor-pointer"
            aria-label="Toggle navigation drawer"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div>
          <h1 className="text-lg sm:text-xl lg:text-2xl font-black text-[#111318] dark:text-[var(--color-text-primary)] tracking-tight text-balance">{title}</h1>
          <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-medium mt-0.5 text-pretty max-w-2xl">{subtitle}</p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap sm:flex-nowrap">
        {/* Live Attendance Clock-In Widget */}
        <div className="flex items-center gap-2 bg-white/90 dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] rounded-full px-1.5 py-1 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                isCheckedIn ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
              }`}
            />
            <LiveClockText isCheckedIn={isCheckedIn} formatTimer={formatTimer} />
          </div>
          <button
            onClick={handleToggleCheckIn}
            className="px-3 py-1 rounded-full text-xs font-black shadow-xs btn-tactile cursor-pointer"
            style={
              isCheckedIn
                ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                : { backgroundColor: 'var(--accent, #004882)', color: 'var(--accent-fg, #FFFFFF)' }
            }
          >
            {isCheckedIn ? 'Clock Out' : 'Clock In'}
          </button>
        </div>

        {/* Search Bar with ⌘ K / Ctrl+K Shortcut */}
        <div
          onClick={onOpenCommandPalette}
          className="relative w-44 sm:w-56 cursor-pointer tap-spring group"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[var(--color-text-muted)] group-hover:text-slate-600 dark:group-hover:text-[var(--color-text-primary)] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors" />
          <input
            type="text"
            readOnly
            placeholder={isMac ? "Search or ⌘K..." : "Search or Ctrl+K..."}
            onClick={onOpenCommandPalette}
            className="w-full bg-slate-100/80 hover:bg-slate-200/70 dark:bg-[var(--surface-1)] dark:hover:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-[var(--color-text-primary)] placeholder-slate-400 dark:placeholder-[var(--color-text-muted)] pl-9 pr-14 py-2 rounded-full border border-slate-200/80 dark:border-[var(--color-border)] focus:border-slate-400 dark:focus:border-[var(--surface-4)] outline-none transition-all shadow-2xs cursor-pointer select-none font-medium"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 text-[9px] text-slate-500 dark:text-[var(--color-text-muted)] font-bold bg-white dark:bg-[var(--surface-2)] px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
            <span>{isMac ? '⌘' : 'Ctrl'}</span>
            <span>K</span>
          </div>
        </div>

        {/* Quick Personal To-Do List Popover Button */}
        <div ref={quickTodoRef} className="relative">
          <button
            onClick={() => setShowQuickTodos(!showQuickTodos)}
            className="w-9 h-9 rounded-full bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center justify-center text-slate-700 dark:text-[var(--color-text-secondary)] relative shadow-2xs topbar-icon-btn cursor-pointer"
            aria-label="Personal To-Do List"
            title="My Personal To-Do List"
          >
            <CheckSquare className="w-4 h-4 text-primaryText" />
            {personalTodos.filter((t) => !t.completed).length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#A3E635] text-[#111214] font-black text-[10px] rounded-full ring-2 ring-white dark:ring-[var(--surface-1)] flex items-center justify-center shadow-xs badge-pulse">
                {personalTodos.filter((t) => !t.completed).length}
              </span>
            )}
          </button>

          {showQuickTodos && (
            <div className="absolute right-0 mt-2 w-80 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl rounded-3xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-dropdown p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs specular-top">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[var(--color-border)] mb-3">
                <div className="flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-primaryText" />
                  <span className="font-extrabold text-primaryText text-xs">Personal To-Dos</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-[#A3E635]/20 text-[#111214] dark:text-[#A3E635]">
                    {personalTodos.filter((t) => !t.completed).length} pending
                  </span>
                </div>
                <button
                  onClick={() => setShowQuickTodos(false)}
                  className="font-bold text-[10px] text-secondaryText hover:text-primaryText cursor-pointer"
                >
                  Close
                </button>
              </div>

              {/* Quick Input Bar */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!quickTodoInput.trim()) return;
                  await addPersonalTodo({ title: quickTodoInput.trim() });
                  setQuickTodoInput('');
                }}
                className="flex items-center gap-1.5 mb-3"
              >
                <input
                  type="text"
                  value={quickTodoInput}
                  onChange={(e) => setQuickTodoInput(e.target.value)}
                  placeholder="Quick add to-do & press Enter..."
                  className="flex-1 bg-slate-100/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs text-primaryText placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#111214] dark:focus:ring-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={!quickTodoInput.trim()}
                  className="w-7 h-7 rounded-xl bg-[#111214] dark:bg-[var(--accent)] text-white dark:text-[#111214] flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
                  title="Add to-do"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </form>

              {/* Quick To-Dos List */}
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {personalTodos.length > 0 ? (
                  personalTodos.slice(0, 6).map((todo) => (
                    <div
                      key={todo.id}
                      onClick={() => togglePersonalTodo(todo.id)}
                      className={`p-2 rounded-xl border flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                        todo.completed
                          ? 'bg-slate-50/50 dark:bg-white/[0.02] border-slate-100 dark:border-white/5 opacity-60'
                          : 'bg-white dark:bg-white/5 border-slate-200/70 dark:border-white/10 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            todo.completed
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-slate-300 dark:border-white/30'
                          }`}
                        >
                          {todo.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <span
                          className={`text-xs truncate ${
                            todo.completed
                              ? 'line-through text-slate-400'
                              : 'font-bold text-primaryText'
                          }`}
                        >
                          {todo.title}
                        </span>
                      </div>
                      {todo.priority === 'urgent' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                      )}
                      {todo.priority === 'high' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-center text-[11px] text-slate-400 py-4">No to-dos yet. Type above to add one!</p>
                )}
              </div>

              {/* Footer View All Button */}
              <button
                type="button"
                onClick={() => {
                  setShowQuickTodos(false);
                  setActiveTab('tasks');
                }}
                className="w-full mt-3 py-1.5 text-center text-[11px] font-black text-secondaryText hover:text-primaryText border-t border-slate-100 dark:border-white/10 pt-2 cursor-pointer flex items-center justify-center gap-1"
              >
                <span>Open Full Tasks & Deliverables View →</span>
              </button>
            </div>
          )}
        </div>

        {/* Quick Theme Toggle (Light / Dark) */}
        <button
          onClick={toggleTheme}
          className="w-9 h-9 rounded-full bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center justify-center text-slate-700 dark:text-[var(--color-text-secondary)] shadow-2xs topbar-icon-btn cursor-pointer tap-spring"
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          title={isDark ? "Switch to light theme" : "Switch to dark theme"}
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-400 hover:rotate-45 transition-transform" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600 hover:-rotate-12 transition-transform" />
          )}
        </button>

        {/* Notifications Icon Button */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-9 h-9 rounded-full bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center justify-center text-slate-700 dark:text-[var(--color-text-secondary)] relative shadow-2xs topbar-icon-btn cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white dark:ring-[var(--surface-1)] badge-pulse"></span>
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl rounded-3xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-dropdown p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs specular-top">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[var(--color-border)] mb-2">
                <span className="font-semibold text-[var(--color-text-primary)] text-[11px]">HR alerts & tasks</span>
                <span
                  onClick={() => setShowNotifications(false)}
                  className="font-bold text-[10px] cursor-pointer hover:underline" style={{ color: 'var(--accent)' }}
                >
                  Close
                </span>
              </div>
              <div className="space-y-2">
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)]">
                  <p className="font-bold text-[#111318] dark:text-[var(--color-text-primary)]">8 Leaves Pending Review</p>
                  <p className="text-[10px] text-slate-500 dark:text-[var(--color-text-muted)]">Department manager sign-off needed in queue.</p>
                </div>
                <div className="p-2.5 rounded-2xl border" style={{ backgroundColor: 'var(--color-success-muted)', borderColor: 'rgba(48, 209, 88, 0.2)' }}>
                  <p className="font-bold" style={{ color: 'var(--color-text-primary)' }}>AI Resume Match Score 96%</p>
                  <p className="text-[10px]" style={{ color: 'var(--color-success-text)' }}>Vikram Sengupta screened for Senior Full Stack.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Current User Profile Pill (Avatar + Name + Chevron in one pill) */}
        <div ref={roleMenuRef} className="relative">
          <div className="flex items-center bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] rounded-full hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] transition-[background-color,border-color] duration-140 shadow-2xs pl-1 pr-2.5 py-1 gap-2">
            {/* Click avatar directly to open Profile view & edit modal */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowRoleMenu(false);
                setModalState((prev) => ({ ...prev, viewProfile: true }));
              }}
              className="relative rounded-full focus:outline-none focus:ring-2 focus:ring-white/50 cursor-pointer group/avatar shrink-0 tap-spring"
              title="Click profile picture to view profile & edit basic info"
            >
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-7 h-7 rounded-full object-cover ring-2 ring-slate-200 dark:ring-[var(--surface-4)] group-hover/avatar:scale-105 transition-transform duration-140 ease-out"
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
              className="p-0.5 -mr-1 hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] rounded-full text-slate-400 dark:text-[var(--color-text-muted)] hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer tap-spring"
              title="More account options"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showRoleMenu ? 'rotate-180 text-slate-800' : ''}`}
              />
            </button>
          </div>

          {showRoleMenu && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl rounded-3xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-dropdown p-3 z-50 animate-in fade-in zoom-in-95 duration-150 specular-top">
              {/* Profile Card */}
              <div
                onClick={() => {
                  setShowRoleMenu(false);
                  setModalState((prev) => ({ ...prev, viewProfile: true }));
                }}
                className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors mb-3 cursor-pointer group"
                title="Click to view & edit profile"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-2xs group-hover:scale-105 transition-transform"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black text-[#111318] dark:text-[var(--color-text-primary)] truncate">{currentUser.name}</p>
                    <span className="text-[10px] text-blue-600 font-bold group-hover:underline">Edit ↗</span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-medium truncate">{currentUser.email}</p>
                  <span
                    className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md mt-1"
                    style={{ backgroundColor: 'var(--surface-3, #F1F3F6)', color: 'var(--color-text-secondary, #64748B)' }}
                  >
                    {activeRole.replace('_', ' ')}
                  </span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="pt-2 border-t border-slate-100 dark:border-[var(--color-border)] space-y-1 mb-2">
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true, profileTab: 'basic' }));
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    <span>View & Edit Profile</span>
                  </div>
                  <span className="text-[9px] font-black bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full">
                    Basic Info
                  </span>
                </button>

                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true, profileTab: 'security' }));
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2">
                    <Key className="w-3.5 h-3.5 text-amber-500" />
                    <span>Change Password</span>
                  </div>
                  <span className="text-[9px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.5 rounded-full">
                    Security
                  </span>
                </button>

                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    setActiveTab('settings');
                  }}
                  className="w-full text-left px-3 py-2 rounded-2xl text-xs font-bold text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5 text-slate-400" />
                    <span>Appearance & Settings</span>
                  </div>
                </button>
              </div>

              {/* Sign Out Button */}
              <div className="pt-2 border-t border-slate-100 dark:border-[var(--color-border)]">
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-[var(--color-destructive-text)] hover:bg-rose-50 dark:hover:bg-[var(--color-destructive-muted)] flex items-center justify-between transition-colors cursor-pointer tap-spring"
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
