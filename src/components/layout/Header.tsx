import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useHRMS, useLiveWorkingSeconds } from '../../context/HRMSContext';
import { useTheme } from '../../context/ThemeContext';
import { notificationService, resolveAvatarUrl, getEffectiveAvatar, attendanceService, expenseService, attendancePermissionService, leaveService } from '../../services/api';
import { socketManager } from '../../services/socket';
import { NotificationItem } from '../../types/hrms';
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
  ShieldCheck,
  ShieldAlert,
  LayoutDashboard,
  Users,
  IdCard,
  Trash2,
  Receipt,
  Calendar,
  ExternalLink,
  X,
  Cake,
  Award,
  Heart,
} from 'lucide-react';
import { InterviewDetailModal } from '../modals/InterviewDetailModal';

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

const FastAvatar: React.FC<{
  src?: string | null;
  facePhotoUrl?: string | null;
  name: string;
  sizeClasses: string;
  textSizeClasses?: string;
  className?: string;
}> = React.memo(({ src, facePhotoUrl, name, sizeClasses, textSizeClasses = 'text-xs', className = '' }) => {
  const [imageError, setImageError] = useState(false);

  const resolvedUrl = useMemo(() => {
    return getEffectiveAvatar(src, facePhotoUrl);
  }, [src, facePhotoUrl]);

  useEffect(() => {
    setImageError(false);
  }, [resolvedUrl]);

  const initials = useMemo(() => {
    const parts = (name || 'User').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [name]);

  const showImg = Boolean(resolvedUrl && !imageError);

  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 select-none flex items-center justify-center bg-gradient-to-br from-indigo-500 via-sky-600 to-blue-600 text-white font-bold ${sizeClasses} ${className}`}
    >
      {/* Background Initials: instantly rendered, completely eliminates blank white or half-loaded appearance */}
      <span className={`w-full h-full flex items-center justify-center uppercase tracking-tight select-none pointer-events-none font-bold ${textSizeClasses}`}>
        {initials}
      </span>

      {/* Foreground Image: rendered directly over initials without opacity-0 blocking cached renders or CORS issues */}
      {showImg && (
        <img
          src={resolvedUrl}
          alt={name}
          loading="eager"
          decoding="async"
          onError={() => setImageError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      )}
    </div>
  );
});
FastAvatar.displayName = 'FastAvatar';

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu, onOpenCommandPalette }) => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    activeRole,
    adminRole,
    canSwitchDashboard,
    isCheckedIn,
    punchState,
    shiftEnd,
    isPunching,
    handleToggleCheckIn,
    logout,
    setModalState,
    personalTodos,
    togglePersonalTodo,
    addPersonalTodo,
    dashboardViewMode,
    switchDashboardView,
    showToast,
  } = useHRMS();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showQuickTodos, setShowQuickTodos] = useState(false);
  const [quickTodoInput, setQuickTodoInput] = useState('');
  const [selectedInterviewId, setSelectedInterviewId] = useState<string | null>(null);

  const { isDark, setThemeMode } = useTheme();

  const showToastRef = React.useRef(showToast);
  showToastRef.current = showToast;
  const lastNotifFetchRef = React.useRef<number>(0);

  // ==================== In-app notifications ====================
  const loadNotifications = React.useCallback(async (force: boolean = false) => {
    const token = localStorage.getItem('hrms_auth_token');
    if (!token) return;
    const now = Date.now();
    if (!force && now - lastNotifFetchRef.current < 8000) return;
    lastNotifFetchRef.current = now;
    try {
      const res = await notificationService.list({ limit: 20 });
      if (res?.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch {
      /* non-fatal */
    }
  }, []);

  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(() => {
    return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';
  });

  const requestBrowserPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        setBrowserPermission(perm);
        if (perm === 'granted') {
          showToast('Desktop notifications enabled successfully! 🔔');
        }
      } catch {
        /* non-fatal */
      }
    }
  };

  useEffect(() => {
    loadNotifications(true);
    const socket = socketManager.getSocket();
    const onNew = (notif: NotificationItem) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)].slice(0, 30));
      setUnreadCount((c) => c + 1);

      // In-app toast feedback
      showToastRef.current(`${notif.title}${notif.body ? ': ' + notif.body : ''}`);

      // Background tab browser notification (only when tab is not focused/visible)
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        (document.hidden || document.visibilityState !== 'visible')
      ) {
        try {
          new Notification(notif.title, {
            body: notif.body || 'New HRMS alert',
            icon: '/favicon.ico',
          });
        } catch {
          /* non-fatal */
        }
      }
    };
    const handleReload = () => loadNotifications(false);
    socket?.on('notification:new', onNew);
    socket?.on('attendance_regularized', handleReload);
    socket?.on('attendance_regularization_updated', handleReload);
    socket?.on('attendance_updated', handleReload);
    socket?.on('leave_status_changed', handleReload);
    socket?.on('leave:status_change', handleReload);
    socket?.on('permission_updated', handleReload);
    socket?.on('expense_updated', handleReload);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') loadNotifications(false);
    };
    const pollTimer = setInterval(() => {
      loadNotifications(false);
    }, 60000);
    window.addEventListener('focus', handleReload);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(pollTimer);
      socket?.off('notification:new', onNew);
      socket?.off('attendance_regularized', handleReload);
      socket?.off('attendance_regularization_updated', handleReload);
      socket?.off('attendance_updated', handleReload);
      socket?.off('leave_status_changed', handleReload);
      socket?.off('leave:status_change', handleReload);
      socket?.off('permission_updated', handleReload);
      socket?.off('expense_updated', handleReload);
      window.removeEventListener('focus', handleReload);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await notificationService.markAllRead();
    } catch {
      /* non-fatal */
    }
  };

  const handleDeleteNotif = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await notificationService.delete(id);
    } catch {
      /* non-fatal */
    }
  };

  const handleApprovePendingNotif = async (e: React.MouseEvent, n: NotificationItem) => {
    e.stopPropagation();

    const targetEntityId =
      (n as any).metadata?.approvalId ||
      (n as any).data?.approvalId ||
      (n as any).metadata?.leaveId ||
      (n as any).data?.leaveId ||
      (n as any).entityId ||
      (n.id.startsWith('pending-') ? n.id.replace(/^pending-(reg|exp|perm|leave)-/, '') : undefined);

    // Optimistic UI removal: remove from notifications immediately so it doesn't linger
    setNotifications((prev) =>
      prev.filter((item) => {
        if (item.id === n.id) return false;
        const itemEntityId =
          (item as any).metadata?.approvalId ||
          (item as any).data?.approvalId ||
          (item as any).entityId ||
          (item as any).metadata?.leaveId ||
          (item as any).data?.leaveId;
        if (targetEntityId && itemEntityId && itemEntityId === targetEntityId) return false;
        return true;
      })
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    // If persistent DB notification, mark read in DB
    if (!n.id.startsWith('pending-')) {
      notificationService.markRead(n.id).catch(() => {});
    }

    try {
      const isPunch = n.type === 'pending_approval_punch' || n.id.startsWith('pending-reg-') || (n as any).entityType === 'attendance';
      const isExpense = n.type === 'pending_approval_expense' || n.id.startsWith('pending-exp-') || (n as any).entityType === 'expense';
      const isPermission = n.type === 'pending_approval_permission' || n.id.startsWith('pending-perm-') || (n as any).entityType === 'permission';
      const isLeave = n.type === 'pending_approval_leave' || n.id.startsWith('pending-leave-') || n.type === 'leave_applied' || n.type === 'leave_pending_hr' || (n as any).entityType === 'leave';

      if (isPunch) {
        const regId = targetEntityId || n.id.replace('pending-reg-', '');
        await attendanceService.updateRegularization(regId, 'approved');
        showToast('Punch regularization approved');
      } else if (isExpense) {
        const expId = targetEntityId || n.id.replace('pending-exp-', '');
        await expenseService.updateStatus(expId, 'approved');
        showToast('Expense claim approved');
      } else if (isPermission) {
        const permId = targetEntityId || n.id.replace('pending-perm-', '');
        try {
          await attendancePermissionService.updateStatus(permId, 'approved');
          showToast('Shift permission approved');
        } catch (permErr: any) {
          if (permErr?.message?.includes('WAITING_FOR_MANAGER') || permErr?.message?.includes('already finalized')) {
            showToast(permErr.message);
          } else {
            throw permErr;
          }
        }
      } else if (isLeave) {
        const leaveId = targetEntityId || n.id.replace('pending-leave-', '');
        await leaveService.updateStatus(leaveId, 'approved', undefined, 'approved');
        showToast('Leave request approved');
      }

      await loadNotifications(true);
    } catch (err: any) {
      if (err?.message?.includes('already finalized') || err?.message?.includes('already actioned') || err?.message?.includes('already approved')) {
        showToast('Item was already approved');
        return;
      }
      showToast(err?.message || 'Failed to approve item');
      await loadNotifications(true);
    }
  };

  const handleRejectPendingNotif = async (e: React.MouseEvent, n: NotificationItem) => {
    e.stopPropagation();

    const targetEntityId =
      (n as any).metadata?.approvalId ||
      (n as any).data?.approvalId ||
      (n as any).metadata?.leaveId ||
      (n as any).data?.leaveId ||
      (n as any).entityId ||
      (n.id.startsWith('pending-') ? n.id.replace(/^pending-(reg|exp|perm|leave)-/, '') : undefined);

    // Optimistic UI removal: remove from notifications immediately so it doesn't linger
    setNotifications((prev) =>
      prev.filter((item) => {
        if (item.id === n.id) return false;
        const itemEntityId =
          (item as any).metadata?.approvalId ||
          (item as any).data?.approvalId ||
          (item as any).entityId ||
          (item as any).metadata?.leaveId ||
          (item as any).data?.leaveId;
        if (targetEntityId && itemEntityId && itemEntityId === targetEntityId) return false;
        return true;
      })
    );
    setUnreadCount((c) => Math.max(0, c - 1));

    // If persistent DB notification, mark read in DB
    if (!n.id.startsWith('pending-')) {
      notificationService.markRead(n.id).catch(() => {});
    }

    try {
      const isPunch = n.type === 'pending_approval_punch' || n.id.startsWith('pending-reg-') || (n as any).entityType === 'attendance';
      const isExpense = n.type === 'pending_approval_expense' || n.id.startsWith('pending-exp-') || (n as any).entityType === 'expense';
      const isPermission = n.type === 'pending_approval_permission' || n.id.startsWith('pending-perm-') || (n as any).entityType === 'permission';
      const isLeave = n.type === 'pending_approval_leave' || n.id.startsWith('pending-leave-') || n.type === 'leave_applied' || n.type === 'leave_pending_hr' || (n as any).entityType === 'leave';

      if (isPunch) {
        const regId = targetEntityId || n.id.replace('pending-reg-', '');
        await attendanceService.updateRegularization(regId, 'rejected');
        showToast('Punch regularization rejected');
      } else if (isExpense) {
        const expId = targetEntityId || n.id.replace('pending-exp-', '');
        await expenseService.updateStatus(expId, 'rejected');
        showToast('Expense claim rejected');
      } else if (isPermission) {
        const permId = targetEntityId || n.id.replace('pending-perm-', '');
        try {
          await attendancePermissionService.updateStatus(permId, 'rejected', 'Declined from notification drawer');
          showToast('Shift permission rejected');
        } catch (permErr: any) {
          if (permErr?.message?.includes('already finalized')) {
            showToast(permErr.message);
          } else {
            throw permErr;
          }
        }
      } else if (isLeave) {
        const leaveId = targetEntityId || n.id.replace('pending-leave-', '');
        await leaveService.updateStatus(leaveId, 'rejected', 'Declined from notification drawer', 'reject');
        showToast('Leave request rejected');
      }

      await loadNotifications(true);
    } catch (err: any) {
      if (err?.message?.includes('already finalized') || err?.message?.includes('already actioned') || err?.message?.includes('already rejected')) {
        showToast('Item was already rejected');
        return;
      }
      showToast(err?.message || 'Failed to reject item');
      await loadNotifications(true);
    }
  };

  const handleNotifClick = async (n: NotificationItem) => {
    if (!n.isRead && !n.id.startsWith('pending-')) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await notificationService.markRead(n.id);
      } catch {
        /* non-fatal */
      }
    }

    // Pending approval deep-link
    if (n.type?.startsWith('pending_approval_') || n.id.startsWith('pending-')) {
      if (n.type === 'pending_approval_leave' || n.id.startsWith('pending-leave-') || (n as any).entityType === 'leave') {
        setActiveTab('leaves');
        setShowNotifications(false);
        return;
      }
      setActiveTab('tasks');
      const cat =
        (n as any).metadata?.subCategory ||
        (n.type?.includes('punch') || n.id.startsWith('pending-reg')
          ? 'punch'
          : n.type?.includes('expense') || n.id.startsWith('pending-exp')
          ? 'expenses'
          : 'permissions');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('open_hr_approval_tab', { detail: { category: cat } }));
      }, 50);
      setShowNotifications(false);
      return;
    }

    // Deep-link according to notification category / entity type
    if (n.entityType === 'celebration' || n.type?.startsWith('celebration_')) {
      setActiveTab('upcoming_events');
      setShowNotifications(false);
      return;
    }
    if ((n.entityType === 'interview' || n.type?.startsWith('interview')) && n.entityId) {
      setSelectedInterviewId(n.entityId);
      setShowNotifications(false);
      return;
    }
    if (n.entityType === 'leave' || n.type?.startsWith('leave')) {
      setActiveTab('leaves');
      setShowNotifications(false);
      return;
    }
    if (n.entityType === 'attendance' || n.type?.startsWith('punch')) {
      setActiveTab('attendance');
      setShowNotifications(false);
      return;
    }
    if (n.entityType === 'task' || n.type?.startsWith('task')) {
      setActiveTab('tasks');
      setShowNotifications(false);
      return;
    }
  };

  const formatNotifTime = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-GB');
  };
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

  const adminDashboardMeta = useMemo(() => {
    const roleForMeta = adminRole || currentUser?.role || 'super_admin';
    switch (roleForMeta) {
      case 'super_admin':
        return {
          shortLabel: 'Admin',
          fullLabel: 'Admin Dashboard',
          subtext: 'Executive Command',
          icon: ShieldCheck,
        };
      case 'hr_manager':
        return {
          shortLabel: 'HR Admin',
          fullLabel: 'HR Dashboard',
          subtext: 'People & Operations',
          icon: Users,
        };
      case 'department_manager':
        return {
          shortLabel: 'Manager',
          fullLabel: 'Squad Dashboard',
          subtext: 'Team Command',
          icon: LayoutDashboard,
        };
      default:
        return {
          shortLabel: 'Admin',
          fullLabel: 'Admin Dashboard',
          subtext: 'Operations',
          icon: ShieldCheck,
        };
    }
  }, [adminRole, currentUser?.role]);

  const handleSwitchDashboard = (mode: 'admin' | 'ess') => {
    if (dashboardViewMode === mode && activeTab === 'overview') {
      return;
    }
    switchDashboardView(mode);
    if (showToast) {
      showToast(
        mode === 'ess'
          ? 'Switched to Employee Self-Service (ESS) Mode'
          : `Switched to ${adminDashboardMeta.fullLabel}`
      );
    }
  };

  const getPageTitle = () => {
    switch (activeTab) {
      case 'overview':
        if (dashboardViewMode === 'ess' || activeRole === 'employee') {
          return {
            title: 'Employee Self-Service (ESS)',
            subtitle: 'Personal shift timer, leave balances, payslips, task board & expense claims.',
          };
        }
        if (adminRole === 'super_admin') {
          return {
            title: 'Enterprise Executive Command',
            subtitle: 'Global workforce health, payroll run status, security audits & infrastructure telemetry.',
          };
        } else if (adminRole === 'hr_manager') {
          return {
            title: 'HR Operations & People Hub',
            subtitle: 'Live biometric workforce attendance, leave queues, ATS hiring pipeline & birthdays.',
          };
        } else if (adminRole === 'department_manager') {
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
      case 'documents':
        return {
          title: 'Employee Documents Vault',
          subtitle: 'Official identity proofs, educational degrees, work certificates, and compliance verification status.',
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
    <header className="shrink-0 px-3.5 sm:px-6 lg:px-8 pt-[calc(0.625rem+env(safe-area-inset-top,0px))] pb-2.5 sm:pb-3.5 border-b bg-white/85 dark:bg-[var(--header-bg)] backdrop-blur-xl sticky top-0 z-20 specular-top shadow-xs" style={{ borderColor: 'var(--color-border)' }}>
      {/* Top Primary Navigation Bar */}
      <div className="flex items-center justify-between gap-2.5 w-full">
        {/* Left: Mobile Hamburger & Page Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onOpenMobileMenu && (
            <button
              onClick={onOpenMobileMenu}
              className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-center text-slate-700 dark:text-[var(--color-text-primary)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors shadow-2xs tap-spring cursor-pointer shrink-0"
              aria-label="Toggle navigation drawer"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl lg:text-2xl font-black text-[#111318] dark:text-[var(--color-text-primary)] tracking-tight truncate max-w-[155px] xs:max-w-[220px] sm:max-w-none">
              {title}
            </h1>
            {/* <p className="hidden sm:block text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-medium mt-0.5 text-pretty max-w-2xl truncate">
              {subtitle}
            </p> */}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Desktop Live Attendance Clock-In Widget */}
          <div
            className={`hidden sm:flex items-center gap-2 bg-white/90 dark:bg-[var(--surface-1)] border rounded-full px-1.5 py-1 shadow-2xs transition-colors ${
              punchState === 'pending_punch_out'
                ? 'border-amber-400 dark:border-amber-600 bg-amber-50/60 dark:bg-amber-950/30'
                : 'border-slate-200/80 dark:border-[var(--color-border)]'
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  punchState === 'pending_punch_out'
                    ? 'bg-amber-500 animate-pulse'
                    : isCheckedIn
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-slate-300'
                }`}
              />
              <LiveClockText isCheckedIn={isCheckedIn} formatTimer={formatTimer} />
            </div>
            <button
              onClick={handleToggleCheckIn}
              disabled={isPunching}
              className="px-3 py-1 rounded-full text-xs font-black shadow-xs btn-tactile cursor-pointer disabled:opacity-60"
              title={
                !currentUser.allowMobilePunch && !(currentUser as any).canMobilePunch
                  ? 'Punch restricted: Mobile & Web punch permission is not enabled for your account. Contact HR.'
                  : punchState === 'pending_punch_out'
                  ? `Shift ended ${shiftEnd || '06:30 PM'} - Clock Out Pending`
                  : undefined
              }
              style={
                punchState === 'pending_punch_out'
                  ? { backgroundColor: '#D97706', color: '#FFFFFF' }
                  : isCheckedIn
                    ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                    : { backgroundColor: 'var(--accent, #004882)', color: 'var(--accent-fg, #FFFFFF)' }
              }
            >
              {isPunching
                ? 'Processing...'
                : punchState === 'pending_punch_out'
                  ? 'Clock Out (Pending)'
                  : isCheckedIn
                    ? 'Clock Out'
                    : 'Clock In'}
            </button>
          </div>

          {/* Mobile-Only Search Button (opens command palette) */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="sm:hidden w-8 h-8 rounded-full bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-center text-slate-600 dark:text-[var(--color-text-secondary)] shadow-2xs tap-spring cursor-pointer"
            aria-label="Search"
            title="Search"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          {/* Desktop Search Bar with ⌘ K / Ctrl+K Shortcut */}
          <div
            onClick={onOpenCommandPalette}
            className="hidden sm:block relative w-44 md:w-56 cursor-pointer tap-spring group"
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
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[9px] font-bold rounded-full ring-2 ring-white dark:ring-[var(--surface-1)] flex items-center justify-center tabular-nums badge-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-84 sm:w-[380px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl rounded-3xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-dropdown p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-xs specular-top">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[var(--color-border)] mb-2">
                <span className="font-semibold text-[var(--color-text-primary)] text-[11px] flex items-center gap-1.5">
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-bold">
                      {unreadCount}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-2.5">
                  {unreadCount > 0 && (
                    <span
                      onClick={handleMarkAllRead}
                      className="font-bold text-[10px] cursor-pointer hover:underline flex items-center gap-1"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Check className="w-3 h-3" /> Mark all read
                    </span>
                  )}
                  <span
                    onClick={() => setShowNotifications(false)}
                    className="font-bold text-[10px] cursor-pointer hover:underline text-slate-400"
                  >
                    Close
                  </span>
                </div>
              </div>
              {/* Polite Browser Notification Prompt */}
              {browserPermission === 'default' && (
                <div className="mb-2.5 p-2 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 flex items-center justify-between gap-2 text-[10px]">
                  <span className="text-blue-800 dark:text-blue-300 font-medium">
                    Show desktop alerts when tab is in background?
                  </span>
                  <button
                    type="button"
                    onClick={requestBrowserPermission}
                    className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shrink-0 cursor-pointer"
                  >
                    Enable
                  </button>
                </div>
              )}

              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-0.5">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center">
                    <Bell className="w-6 h-6 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="text-[11px] text-slate-400 dark:text-[var(--color-text-muted)]">You're all caught up.</p>
                  </div>
                ) : (
                  notifications.map((n) => {
                    const isPendingApproval = Boolean(n.type?.startsWith('pending_approval_') || n.id?.startsWith('pending-'));

                    if (isPendingApproval) {
                      const isPunch = n.type === 'pending_approval_punch' || n.id.startsWith('pending-reg') || (n as any).entityType === 'attendance';
                      const isExpense = n.type === 'pending_approval_expense' || n.id.startsWith('pending-exp') || (n as any).entityType === 'expense';
                      const isLeave = n.type === 'pending_approval_leave' || n.id.startsWith('pending-leave') || n.type === 'leave_applied' || n.type === 'leave_pending_hr' || (n as any).entityType === 'leave';

                      return (
                        <div
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className="w-full text-left p-3 rounded-2xl border transition-all cursor-pointer bg-amber-50/80 dark:bg-amber-950/25 border-amber-200/90 dark:border-amber-800/50 hover:border-amber-400 dark:hover:border-amber-600 shadow-2xs space-y-2 group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider flex items-center gap-1 ${
                                  isPunch
                                    ? 'bg-amber-200/90 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200'
                                    : isExpense
                                    ? 'bg-purple-200/90 dark:bg-purple-900/60 text-purple-900 dark:text-purple-200'
                                    : isLeave
                                    ? 'bg-teal-200/90 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200'
                                    : 'bg-blue-200/90 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200'
                                }`}
                              >
                                {isPunch ? (
                                  <>
                                    <Clock className="w-2.5 h-2.5" />
                                    <span>Punch Regularization</span>
                                  </>
                                ) : isExpense ? (
                                  <>
                                    <Receipt className="w-2.5 h-2.5" />
                                    <span>Expense Claim</span>
                                  </>
                                ) : isLeave ? (
                                  <>
                                    <Calendar className="w-2.5 h-2.5" />
                                    <span>Leave Request</span>
                                  </>
                                ) : (
                                  <>
                                    <ShieldAlert className="w-2.5 h-2.5" />
                                    <span>Shift Permission</span>
                                  </>
                                )}
                              </span>
                              <span className="text-[9px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-0.5">
                                • Pending Review
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[9px] text-slate-400 dark:text-zinc-500 tabular-nums">
                                {formatNotifTime(n.createdAt)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteNotif(e, n.id)}
                                className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 rounded transition-opacity"
                                title="Dismiss notification"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div>
                            <p className="font-bold text-[11px] text-slate-900 dark:text-zinc-100">
                              {n.title}
                            </p>
                            {n.body && (
                              <p className="text-[10px] text-slate-600 dark:text-zinc-300 mt-0.5 leading-snug">
                                {n.body}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1.5 border-t border-amber-200/60 dark:border-amber-800/40 gap-2">
                            <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 group-hover:underline flex items-center gap-0.5">
                              <span>{isLeave ? 'Open in Leaves' : 'Open in Tasks'}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={(e) => handleApprovePendingNotif(e, n)}
                                className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer shadow-2xs transition-all active:scale-95"
                                title="Approve immediately"
                              >
                                <Check className="w-3 h-3" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleRejectPendingNotif(e, n)}
                                className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-200 dark:bg-zinc-700 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 text-slate-700 dark:text-zinc-200 flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                                title="Reject request"
                              >
                                <X className="w-3 h-3" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const isCelebration = Boolean(
                      n.entityType === 'celebration' || n.type?.startsWith('celebration_')
                    );

                    if (isCelebration) {
                      const isBirthday = n.type === 'celebration_birthday';
                      const isMarriage = n.type === 'celebration_marriage_anniversary';
                      const badgeText = isBirthday
                        ? 'Birthday Today'
                        : isMarriage
                        ? 'Marriage Anniversary'
                        : 'Work Anniversary';

                      return (
                        <div
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className={`group w-full text-left p-3 rounded-2xl border transition-all cursor-pointer shadow-2xs space-y-1.5 ${
                            isBirthday
                              ? 'bg-gradient-to-br from-rose-50/90 via-pink-50/70 to-amber-50/70 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-amber-950/20 border-rose-200/90 dark:border-rose-800/50 hover:border-rose-400'
                              : isMarriage
                              ? 'bg-gradient-to-br from-pink-50/90 to-rose-50/70 dark:from-pink-950/30 dark:to-rose-950/20 border-pink-200/90 dark:border-pink-800/50 hover:border-pink-400'
                              : 'bg-gradient-to-br from-indigo-50/90 to-amber-50/70 dark:from-indigo-950/30 dark:to-amber-950/20 border-indigo-200/90 dark:border-indigo-800/50 hover:border-indigo-400'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />}
                              <span
                                className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider flex items-center gap-1 ${
                                  isBirthday
                                    ? 'bg-rose-200/90 dark:bg-rose-900/60 text-rose-900 dark:text-rose-200'
                                    : isMarriage
                                    ? 'bg-pink-200/90 dark:bg-pink-900/60 text-pink-900 dark:text-pink-200'
                                    : 'bg-indigo-200/90 dark:bg-indigo-900/60 text-indigo-900 dark:text-indigo-200'
                                }`}
                              >
                                {isBirthday ? (
                                  <Cake className="w-2.5 h-2.5" />
                                ) : isMarriage ? (
                                  <Heart className="w-2.5 h-2.5" />
                                ) : (
                                  <Award className="w-2.5 h-2.5" />
                                )}
                                <span>{badgeText}</span>
                              </span>
                              <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300">
                                • Today (All Day)
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteNotif(e, n.id)}
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 rounded transition-opacity"
                              title="Delete notification"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          <div>
                            <p className="font-bold text-[11px] text-slate-900 dark:text-zinc-100">
                              {n.title}
                            </p>
                            {n.body && (
                              <p className="text-[10px] text-slate-600 dark:text-zinc-300 mt-0.5 leading-snug">
                                {n.body}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-end pt-1 border-t border-rose-200/50 dark:border-rose-800/30">
                            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 group-hover:underline flex items-center gap-0.5">
                              <span>Open Celebrations &amp; Wish</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={n.id}
                        onClick={() => handleNotifClick(n)}
                        className={`group w-full text-left p-2.5 rounded-2xl border transition-colors cursor-pointer ${
                          n.isRead
                            ? 'bg-transparent border-slate-100 dark:border-[var(--color-border)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]'
                            : 'bg-slate-50 dark:bg-[var(--surface-2)] border-slate-200 dark:border-[var(--color-border)]'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />}
                          <div className={`flex-1 min-w-0 ${n.isRead ? 'pl-3.5' : ''}`}>
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-bold text-[11px] text-[#111318] dark:text-[var(--color-text-primary)] truncate">
                                {n.title}
                              </p>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[9px] text-slate-400 dark:text-[var(--color-text-muted)]">
                                  {formatNotifTime(n.createdAt)}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteNotif(e, n.id)}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-rose-500 rounded transition-opacity"
                                  title="Delete notification"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                            {n.body && (
                              <p className="text-[10px] text-slate-500 dark:text-[var(--color-text-muted)] mt-0.5 line-clamp-2">
                                {n.body}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Top-Right Corner Dashboard View Mode Switcher: Admin / ESS for Elevated Roles (Desktop Only) */}
        {canSwitchDashboard && (
          <div
            className="hidden sm:inline-flex items-center p-1 bg-slate-100/90 dark:bg-[var(--surface-1)] border border-slate-200/90 dark:border-[var(--color-border)] rounded-full shadow-2xs gap-1"
            role="tablist"
            aria-label="Dashboard View Switcher"
          >
            {/* Admin Dashboard Option */}
            <button
              type="button"
              role="tab"
              aria-selected={dashboardViewMode === 'admin'}
              onClick={() => handleSwitchDashboard('admin')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer tap-spring select-none ${
                dashboardViewMode === 'admin'
                  ? 'bg-white dark:bg-[var(--surface-3)] text-blue-700 dark:text-blue-300 shadow-xs border border-slate-200/70 dark:border-white/10 ring-1 ring-blue-500/20'
                  : 'text-slate-600 dark:text-[var(--color-text-secondary)] hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5'
              }`}
              title={`Switch to ${adminDashboardMeta.fullLabel} (${adminDashboardMeta.subtext})`}
            >
              <adminDashboardMeta.icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  dashboardViewMode === 'admin'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              <span className="hidden md:inline">{adminDashboardMeta.fullLabel}</span>
              <span className="md:hidden">{adminDashboardMeta.shortLabel}</span>
            </button>

            {/* ESS / Employee Dashboard Option */}
            <button
              type="button"
              role="tab"
              aria-selected={dashboardViewMode === 'ess'}
              onClick={() => handleSwitchDashboard('ess')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer tap-spring select-none ${
                dashboardViewMode === 'ess'
                  ? 'bg-white dark:bg-[var(--surface-3)] text-emerald-700 dark:text-emerald-300 shadow-xs border border-slate-200/70 dark:border-white/10 ring-1 ring-emerald-500/20'
                  : 'text-slate-600 dark:text-[var(--color-text-secondary)] hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5'
              }`}
              title="Switch to Employee Self-Service (ESS) Dashboard"
            >
              <User
                className={`w-3.5 h-3.5 shrink-0 ${
                  dashboardViewMode === 'ess'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              />
              <span className="hidden md:inline">ESS Dashboard</span>
              <span className="md:hidden">ESS</span>
            </button>
          </div>
        )}

        {/* Current User Profile Pill (Avatar + Name + Chevron on Desktop, Compact Avatar on Mobile) */}
        <div ref={roleMenuRef} className="relative">
          {/* Desktop Full Pill — clicking anywhere opens the profile menu */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowRoleMenu(!showRoleMenu);
            }}
            className="hidden sm:flex items-center bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] rounded-full hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] transition-[background-color,border-color] duration-140 shadow-2xs pl-1 pr-2.5 py-1 gap-2 cursor-pointer group/pill tap-spring select-none"
            title="Account & Workforce Profile Menu"
          >
            <FastAvatar
              src={currentUser.avatar}
              facePhotoUrl={(currentUser as any)?.facePhotoUrl}
              name={currentUser.name}
              sizeClasses="w-7 h-7 ring-2 ring-slate-200 dark:ring-[var(--surface-4)]"
              textSizeClasses="text-[10px]"
              className="group-hover/pill:scale-105 transition-transform duration-140 ease-out"
            />

            {/* User First Name */}
            <span className="text-xs font-bold text-primaryText truncate max-w-[95px] text-left">
              {currentUser.name.split(' ')[0]}
            </span>

            {/* Chevron toggle inside the pill */}
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform text-slate-400 dark:text-[var(--color-text-muted)] group-hover/pill:text-slate-700 dark:group-hover/pill:text-white ${
                showRoleMenu ? 'rotate-180 text-slate-800 dark:text-white' : ''
              }`}
            />
          </button>

          {/* Mobile-Only Compact Avatar Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowRoleMenu(!showRoleMenu);
            }}
            className="sm:hidden rounded-full cursor-pointer tap-spring shrink-0"
            title="Account Menu"
          >
            <FastAvatar
              src={currentUser.avatar}
              facePhotoUrl={(currentUser as any)?.facePhotoUrl}
              name={currentUser.name}
              sizeClasses="w-8 h-8 ring-2 ring-slate-200 dark:ring-[var(--surface-4)] shadow-2xs"
              textSizeClasses="text-[10px]"
            />
          </button>

          {/* Enhanced Profile & Workforce Dropdown Menu */}
          {showRoleMenu && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white/95 dark:bg-[#18191E]/95 backdrop-blur-2xl rounded-2xl border border-slate-200/80 dark:border-[#282A33] shadow-dropdown p-3 z-50 animate-in fade-in zoom-in-95 duration-150 specular-top text-xs">
              {/* Profile Hero Card */}
              <div
                onClick={() => {
                  setShowRoleMenu(false);
                  setModalState((prev) => ({ ...prev, viewProfile: true, profileTab: 'basic' }));
                }}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors mb-2.5 cursor-pointer group"
                title="Click to view & edit personal workforce profile"
              >
                <FastAvatar
                  src={currentUser.avatar}
                  facePhotoUrl={(currentUser as any)?.facePhotoUrl}
                  name={currentUser.name}
                  sizeClasses="w-10 h-10 ring-2 ring-white dark:ring-zinc-700 shadow-2xs group-hover:scale-105 transition-transform"
                  textSizeClasses="text-xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-bold text-[#111318] dark:text-[var(--color-text-primary)] truncate">
                      {currentUser.name}
                    </p>
                    <span className="text-[10px] font-mono font-bold bg-white dark:bg-zinc-800 px-1.5 py-0.2 rounded border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 shrink-0">
                      #{currentUser.employeeCode || 'DIR-111'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                    {currentUser.designation || 'Staff'} • {currentUser.department || 'CMK'}
                  </p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="inline-block text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#18191E] text-white tracking-wide">
                      {activeRole.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] text-blue-600 dark:text-sky-400 font-semibold group-hover:underline flex items-center gap-0.5">
                      Edit Profile ↗
                    </span>
                  </div>
                </div>
              </div>

              {/* Workforce Profile Section */}
              <div className="space-y-1 pb-2 border-b border-slate-100 dark:border-[var(--color-border)]">
                <div className="px-2 py-0.5 text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
                  Personal Workforce Profile
                </div>

                {/* Option 1: Basic Info (Editable) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true, profileTab: 'basic' }));
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl font-medium text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] hover:text-[#111318] dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate leading-tight">Basic Info & Contact</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">Phone, residential & emergency contact</p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 rounded-full shrink-0">
                    Editable
                  </span>
                </button>

                {/* Option 2: Official Records (Read Only) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true, profileTab: 'official' }));
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl font-medium text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] hover:text-[#111318] dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate leading-tight">Official Records</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">Role, branch, shift & joining date</p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 px-1.5 py-0.5 rounded-full shrink-0">
                    Read Only
                  </span>
                </button>

                {/* Option 3: Full Master Dossier (Moved from sidebar) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    setActiveTab('my_master_profile');
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl font-medium text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] hover:text-[#111318] dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <IdCard className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate leading-tight">My Master Profile Dossier</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">Complete 8-section employee master dossier</p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 px-1.5 py-0.5 rounded-full shrink-0">
                    8 Sec ↗
                  </span>
                </button>
              </div>

              {/* Security & Workspace Settings (All Roles) */}
              <div className="py-2 border-b border-slate-100 dark:border-[var(--color-border)] space-y-1">
                <div className="px-2 py-0.5 text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
                  Settings & Preferences
                </div>

                {/* Security & Password */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    setModalState((prev) => ({ ...prev, viewProfile: true, profileTab: 'security' }));
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl font-medium text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] hover:text-[#111318] dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Key className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate leading-tight">Security & Password</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">Change password & credentials</p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.5 rounded-full shrink-0">
                    Security
                  </span>
                </button>

                {/* Workspace Settings (Available for all roles) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    setActiveTab('settings');
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl font-medium text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] hover:text-[#111318] dark:hover:text-white flex items-center justify-between transition-colors cursor-pointer tap-spring"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
                      <Settings className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate leading-tight">
                        {activeRole === 'super_admin' ? 'System & Workspace Settings' : 'Workspace Preferences'}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 truncate">Theme, notifications & policies</p>
                    </div>
                  </div>
                </button>

                {/* Quick Theme Mode Toggle */}
                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] transition-colors">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
                      {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                    </div>
                    <div>
                      <p className="text-xs font-semibold leading-tight">Theme Mode</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500">{isDark ? 'Dark Mode' : 'Light Mode'}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="h-7 px-2.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {isDark ? 'Light' : 'Dark'}
                  </button>
                </div>
              </div>

              {/* Dashboard Switcher for Elevated Roles in Profile Menu */}
              {canSwitchDashboard && (
                <div className="pt-2 border-b border-slate-100 dark:border-[var(--color-border)] pb-2 mb-1">
                  <div className="px-2 py-0.5 text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
                    Switch Dashboard
                  </div>
                  <div className="space-y-1 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleMenu(false);
                        handleSwitchDashboard('admin');
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer tap-spring ${
                        dashboardViewMode === 'admin'
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50'
                          : 'text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <adminDashboardMeta.icon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>{adminDashboardMeta.fullLabel}</span>
                      </div>
                      {dashboardViewMode === 'admin' && (
                        <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 stroke-[3]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleMenu(false);
                        handleSwitchDashboard('ess');
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer tap-spring ${
                        dashboardViewMode === 'ess'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50'
                          : 'text-slate-700 dark:text-[var(--color-text-secondary)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Employee Dashboard (ESS)</span>
                      </div>
                      {dashboardViewMode === 'ess' && (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Sign Out Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-[var(--color-destructive-text)] hover:bg-rose-50 dark:hover:bg-[var(--color-destructive-muted)] flex items-center justify-between transition-colors cursor-pointer tap-spring"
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
    </div>

      {/* Mobile Row 2: Attendance Clock-in & Dashboard Switcher (Apple-grade compact 32px height) */}
      <div className="flex sm:hidden items-center justify-between gap-2 w-full pt-2 border-t border-slate-100 dark:border-white/5 mt-1.5">
        {/* Mobile Live Attendance Pill */}
        <div
          className={`flex items-center gap-1.5 border rounded-full pl-2 pr-1 py-0.5 shadow-2xs ${
            punchState === 'pending_punch_out'
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400 dark:border-amber-600'
              : 'bg-slate-100/90 dark:bg-[var(--surface-1)] border-slate-200/80 dark:border-[var(--color-border)]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              punchState === 'pending_punch_out'
                ? 'bg-amber-500 animate-pulse'
                : isCheckedIn
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-slate-300 dark:bg-slate-600'
            }`}
          />
          <div className="text-[11px]">
            <LiveClockText isCheckedIn={isCheckedIn} formatTimer={formatTimer} />
          </div>
          <button
            onClick={handleToggleCheckIn}
            disabled={isPunching}
            className="px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-xs btn-tactile cursor-pointer shrink-0 disabled:opacity-60"
            style={
              punchState === 'pending_punch_out'
                ? { backgroundColor: '#D97706', color: '#FFFFFF' }
                : isCheckedIn
                  ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                  : { backgroundColor: 'var(--accent, #004882)', color: 'var(--accent-fg, #FFFFFF)' }
            }
          >
            {isPunching
              ? '...'
              : punchState === 'pending_punch_out'
                ? 'Clock Out (Pending)'
                : isCheckedIn
                  ? 'Clock Out'
                  : 'Clock In'}
          </button>
        </div>

        {/* Mobile Switcher (If user can switch between Admin and ESS) */}
        {canSwitchDashboard ? (
          <div
            className="inline-flex items-center p-0.5 bg-slate-100/90 dark:bg-[var(--surface-1)] border border-slate-200/90 dark:border-[var(--color-border)] rounded-full shadow-2xs gap-0.5"
            role="tablist"
            aria-label="Dashboard View Switcher Mobile"
          >
            <button
              type="button"
              role="tab"
              aria-selected={dashboardViewMode === 'admin'}
              onClick={() => handleSwitchDashboard('admin')}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black transition-all cursor-pointer tap-spring select-none ${
                dashboardViewMode === 'admin'
                  ? 'bg-white dark:bg-[var(--surface-3)] text-blue-700 dark:text-blue-300 shadow-2xs border border-slate-200/70 dark:border-white/10'
                  : 'text-slate-500 dark:text-[var(--color-text-secondary)]'
              }`}
            >
              <adminDashboardMeta.icon className="w-3 h-3 shrink-0" />
              <span>Admin</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dashboardViewMode === 'ess'}
              onClick={() => handleSwitchDashboard('ess')}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black transition-all cursor-pointer tap-spring select-none ${
                dashboardViewMode === 'ess'
                  ? 'bg-white dark:bg-[var(--surface-3)] text-emerald-700 dark:text-emerald-300 shadow-2xs border border-slate-200/70 dark:border-white/10'
                  : 'text-slate-500 dark:text-[var(--color-text-secondary)]'
              }`}
            >
              <User className="w-3 h-3 shrink-0" />
              <span>ESS</span>
            </button>
          </div>
        ) : (
          <div className="text-[11px] font-semibold text-slate-500 dark:text-[var(--color-text-muted)] truncate">
            {currentUser?.department || 'CMK HRMS'}
          </div>
        )}
      </div>

      {selectedInterviewId && (
        <InterviewDetailModal
          isOpen={Boolean(selectedInterviewId)}
          interviewId={selectedInterviewId}
          onClose={() => setSelectedInterviewId(null)}
        />
      )}
    </header>
  );
};
