import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { useISTDate, getISTDateString } from '../../utils/istDate';
import { MyInterviewsCard } from './MyInterviewsCard';
import { InlineLoader } from '../common/Loader';
import {
  Clock,
  CalendarCheck,
  CreditCard,
  CheckSquare,
  Laptop,
  Receipt,
  FileText,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Sparkles,
  ArrowRight,
  Download,
  Plus,
  Play,
  Square,
  Building,
  User,
  Search,
  Filter,
  Mail,
  Phone,
  MapPin,
  Palmtree,
  Gift,
  Users,
  ShieldCheck,
  FileCheck,
  XCircle,
  Calculator,
  Info,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Wallet,
  X,
  IndianRupee,
  RefreshCw,
  TrendingUp,
  CalendarDays,
  Coins,
  IdCard,
  PartyPopper,
  Eye,
  Paperclip,
  Check,
  AlertTriangle,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Avatar } from '../common/Avatar';
import { Separator } from '../ui/separator';
import { Progress } from '../ui/progress';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/tabs';
import { normalizeDeptName } from '../../utils/employeeScoping';
import {
  usePendingApprovalsQuery,
  usePermissionBalanceQuery,
  useAttendancePermissionsQuery,
  useUpdatePermissionStatusMutation,
} from '../../hooks/useHRMSQueries';
import {
  attendanceService,
  leaveService,
  taskService,
  assetService,
  expenseService,
  payrollService,
  loanService,
  employeeMasterService,
} from '../../services/api';
import { AttendanceRecord, EmployeeMasterData, ExpenseClaim } from '../../types/hrms';
import { EmployeeMasterModal } from '../modals/EmployeeMasterModal';
import { ExpenseProofModal } from '../modals/ExpenseProofModal';
import { calculateEmployeeAttendanceSalary } from '../../utils/employeeAttendanceSalary';

interface EmployeeDashboardProps {
  initialTab?: string;
}

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({ initialTab }) => {
  const {
    currentUser,
    activeRole,
    adminRole,
    canSwitchDashboard,
    dashboardViewMode,
    switchDashboardView,
    isCheckedIn,
    punchState,
    shiftEnd,
    workingSeconds,
    handleToggleCheckIn,
    leaveBalances,
    leaveRequests,
    attendanceRecords,
    payslips,
    assets,
    tasks,
    expenseClaims,
    employees,
    toggleSubtask,
    setModalState,
    showToast,
    setActiveTab,
    dailyActivityReports = [],
    companyEvents = [],
    personalTodos = [],
    addPersonalTodo,
    togglePersonalTodo,
  } = useHRMS();

  // Local interactive states
  const { data: pendingApprovalsData } = usePendingApprovalsQuery();
  const pendingCoverCount = pendingApprovalsData?.counts?.cover_requests || 0;
  const [todoTab, setTodoTab] = useState<'personal' | 'sprint'>('personal');
  const [newTodoInput, setNewTodoInput] = useState('');
  const [statsLoading, setStatsLoading] = useState(false);
  const [showSalaryBreakdownModal, setShowSalaryBreakdownModal] = useState(false);
  const [showAttendanceSheet, setShowAttendanceSheet] = useState(false);
  const [showAssetsAndLoans, setShowAssetsAndLoans] = useState(false);

  // Live Early Going & Late Coming Permission Balance
  const { data: permissionBalance } = usePermissionBalanceQuery();

  // Team shift permissions (if this employee is a reporting manager)
  const { data: teamPermissions = [], refetch: refetchTeamPermissions } = useAttendancePermissionsQuery({
    scope: 'team',
    status: 'pending',
  });
  const updatePermissionMutation = useUpdatePermissionStatusMutation();
  const [showTeamPermissionsModal, setShowTeamPermissionsModal] = useState(false);
  const [rejectingTeamPermId, setRejectingTeamPermId] = useState<string | null>(null);
  const [teamPermRejectReason, setTeamPermRejectReason] = useState('');

  const directReportsPendingPermissions = useMemo(() => {
    return (teamPermissions || []).filter((p: any) => {
      return p.status === 'pending_manager' || p.status === 'pending';
    });
  }, [teamPermissions]);

  const handleApproveTeamPermission = async (id: string) => {
    try {
      await updatePermissionMutation.mutateAsync({
        id,
        status: 'pending_hr',
        action: 'manager_approve',
        remarks: 'Approved by Reporting Manager',
      });
      showToast('Shift permission approved and forwarded to HR!');
      refetchTeamPermissions();
    } catch (err: any) {
      showToast(err?.message || 'Failed to approve permission');
    }
  };

  const handleRejectTeamPermission = async (id: string) => {
    if (!teamPermRejectReason.trim()) {
      showToast('Please enter a rejection reason');
      return;
    }
    try {
      await updatePermissionMutation.mutateAsync({
        id,
        status: 'rejected',
        action: 'reject',
        rejectionReason: teamPermRejectReason.trim(),
      });
      showToast('Shift permission declined');
      setRejectingTeamPermId(null);
      setTeamPermRejectReason('');
      refetchTeamPermissions();
    } catch (err: any) {
      showToast(err?.message || 'Failed to reject permission');
    }
  };
  const [showFullDirectoryModal, setShowFullDirectoryModal] = useState(false);
  const [dirSearch, setDirSearch] = useState('');

  // Backend dynamic stores
  const [myStats, setMyStats] = useState<any>(null);
  const [customTasks, setCustomTasks] = useState<any[] | null>(null);
  const [customAssets, setCustomAssets] = useState<any[] | null>(null);
  const [customExpenses, setCustomExpenses] = useState<any[] | null>(null);
  const [customLeaves, setCustomLeaves] = useState<any[] | null>(null);
  const [customBalances, setCustomBalances] = useState<any[] | null>(null);
  const [customPayslips, setCustomPayslips] = useState<any[] | null>(null);
  const [myLoans, setMyLoans] = useState<any[]>([]);
  const [masterData, setMasterData] = useState<EmployeeMasterData | null>(null);
  const [isMasterModalOpen, setIsMasterModalOpen] = useState<boolean>(false);
  const [selectedExpenseProof, setSelectedExpenseProof] = useState<ExpenseClaim | null>(null);

  // DAR 24-hour countdown timer logic till 11:59:59 PM
  const [darCountdown, setDarCountdown] = useState<{ hours: number; minutes: number; seconds: number; isExpired: boolean }>({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
  });

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      const diffMs = endOfDay.getTime() - now.getTime();
      if (diffMs <= 0) {
        setDarCountdown({ hours: 0, minutes: 0, seconds: 0, isExpired: true });
      } else {
        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
        setDarCountdown({ hours, minutes, seconds, isExpired: false });
      }
    };
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const todayStr = useISTDate();

  // Today's DAR report
  const myTodayDAR = useMemo(() => {
    const empCode = currentUser.employeeCode || currentUser.id;
    return (dailyActivityReports || []).find(
      (r) =>
        (r.employeeId === empCode ||
          r.employeeId === currentUser.employeeCode ||
          r.employeeId === currentUser.id) &&
        (r.reportDate || r.date) === todayStr
    );
  }, [dailyActivityReports, currentUser, todayStr]);

  // Fetch authoritative personal attendance, salary stats, leaves, tasks, assets, expenses, loans & payslips from backend
  const fetchDashboardData = useCallback(async () => {
    setStatsLoading(true);
    const empTarget = currentUser.employeeCode || currentUser.id;
    try {
      const [statsRes, leaveBalRes, leaveReqRes, tasksRes, assetsRes, expensesRes, payslipsRes, loansRes, masterRes] =
        await Promise.allSettled([
          attendanceService.getMyStats({ employeeId: empTarget }),
          leaveService.getBalances({ employeeId: empTarget }),
          leaveService.getRequests({ employeeId: empTarget }),
          taskService.getTasks({ employeeId: empTarget }),
          assetService.getAssets({ employeeId: empTarget }),
          expenseService.getClaims({ employeeId: empTarget }),
          payrollService.getPayslips({ employeeId: empTarget }),
          loanService.getLoans({ employeeId: empTarget }),
          employeeMasterService.getMaster(empTarget),
        ]);

      if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
        setMyStats(statsRes.value.data);
      }
      if (leaveBalRes.status === 'fulfilled' && Array.isArray(leaveBalRes.value?.data)) {
        setCustomBalances(leaveBalRes.value.data);
      }
      if (leaveReqRes.status === 'fulfilled' && Array.isArray(leaveReqRes.value?.data)) {
        setCustomLeaves(leaveReqRes.value.data);
      }
      if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value?.data)) {
        setCustomTasks(tasksRes.value.data);
      }
      if (assetsRes.status === 'fulfilled' && Array.isArray(assetsRes.value?.data)) {
        setCustomAssets(assetsRes.value.data);
      }
      if (expensesRes.status === 'fulfilled' && Array.isArray(expensesRes.value?.data)) {
        setCustomExpenses(expensesRes.value.data);
      }
      if (payslipsRes.status === 'fulfilled' && Array.isArray(payslipsRes.value?.data)) {
        setCustomPayslips(payslipsRes.value.data);
      }
      if (loansRes.status === 'fulfilled' && loansRes.value?.data) {
        setMyLoans(loansRes.value.data);
      }
      if (masterRes.status === 'fulfilled' && masterRes.value?.data?.master) {
        setMasterData(masterRes.value.data.master);
      }
    } catch (err) {
      console.warn('Dashboard data fetch error:', err);
    } finally {
      setStatsLoading(false);
    }
  }, [currentUser.employeeCode, currentUser.id]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData, isCheckedIn]);

  const effectiveTasks = customTasks !== null ? customTasks : tasks;
  const effectiveAssets = customAssets !== null ? customAssets : assets;
  const effectiveExpenses = customExpenses !== null ? customExpenses : expenseClaims;
  const effectiveLeaves = customLeaves !== null ? customLeaves : leaveRequests;
  const effectiveBalances = customBalances !== null ? customBalances : leaveBalances;
  const effectivePayslips = customPayslips !== null ? customPayslips : payslips;

  // Compute live current month attendance metrics and salary according to attendance
  const attMetrics = useMemo(() => {
    return calculateEmployeeAttendanceSalary(
      currentUser,
      attendanceRecords,
      effectiveLeaves,
      myStats,
      isCheckedIn
    );
  }, [currentUser, attendanceRecords, effectiveLeaves, myStats, isCheckedIn]);

  // Primary leave balance
  const primaryLeaveBalance = useMemo(() => {
    return (
      effectiveBalances[0] || {
        type: 'LEAVE',
        name: 'Monthly Leave (1.5 Days/Mo)',
        allocated: 18,
        accruedYTD: Math.round((new Date().getMonth() + 1) * 1.5 * 10) / 10,
        monthlyAccrual: 1.5,
        used: 0,
        pending: 0,
        remaining: Math.round((new Date().getMonth() + 1) * 1.5 * 10) / 10,
      }
    );
  }, [effectiveBalances]);

  const totalAvailableLeaves = useMemo(() => {
    return effectiveBalances.length > 0
      ? effectiveBalances.reduce((sum, b) => sum + (Number(b.remaining) || 0), 0)
      : primaryLeaveBalance.remaining;
  }, [effectiveBalances, primaryLeaveBalance]);

  const monthlyLeaveQuota = primaryLeaveBalance.monthlyAccrual || 1.5;
  const currentMonthLeaveUsed = attMetrics.leaveDays || 0;

  // Attendance duty metrics for clear presentation
  const totalDutyDays = attMetrics.totalWorkingDays || (attMetrics.daysPresent + attMetrics.lateDays);
  const onTimeDays = attMetrics.daysPresent || 0;
  const lateDays = attMetrics.lateDays || 0;
  const absentDays = attMetrics.absentDays || 0;
  const leaveDays = attMetrics.leaveDays || 0;
  const weeklyOffDays = attMetrics.offDays || 4;

  // User tasks assigned to current employee (aligning with TasksView isTaskAssignedToMe)
  const myTasks = useMemo(() => {
    const uName = (currentUser.name || '').toLowerCase().trim();
    const uCode = (currentUser.employeeCode || '').toLowerCase().trim();
    const uId = (currentUser.id || '').toLowerCase().trim();

    return effectiveTasks.filter((t) => {
      const assigned = (t.assignedTo || '').toLowerCase().trim();
      const assignedId = ((t as any).assignedToId || '').toLowerCase().trim();

      const leadMatch =
        assigned === 'me' ||
        (uName && (assigned === uName || assigned.includes(uName) || uName.includes(assigned))) ||
        (uCode && (assigned.includes(uCode) || assignedId === uCode || assignedId.includes(uCode) || assignedId === `emp-cmk-${uCode}`)) ||
        (uId && (assignedId === uId || assignedId.includes(uId)));

      const memberMatch = Array.isArray(t.assignees) && t.assignees.some((a: any) => {
        const an = (a.name || '').toLowerCase().trim();
        const aCode = (a.employeeCode || a.code || '').toLowerCase().trim();
        const aId = (a.employeeId || a.id || '').toLowerCase().trim();
        return (
          (uId && aId === uId) ||
          (uName && an === uName) ||
          (uCode && (aCode === uCode || an.includes(uCode)))
        );
      });

      return Boolean(leadMatch || memberMatch);
    });
  }, [effectiveTasks, currentUser]);

  const pendingSprintTasks = useMemo(() => {
    return myTasks.filter((t) => t.status !== 'completed' && !t.completed);
  }, [myTasks]);

  const myPersonalTodos = useMemo(() => {
    return personalTodos.filter((item) => !item.userId || item.userId === currentUser.id);
  }, [personalTodos, currentUser.id]);

  const pendingPersonalTodos = useMemo(() => {
    return myPersonalTodos.filter((item) => !item.completed);
  }, [myPersonalTodos]);

  const totalPendingOnYou = pendingSprintTasks.length;
  const urgentCount = pendingSprintTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high').length;

  // My payslips (newest first)
  const myPayslips = useMemo(() => {
    const code = (currentUser.employeeCode || '').toLowerCase();
    const id = (currentUser.id || '').toLowerCase();
    const name = (currentUser.name || '').toLowerCase();
    const monthOrder = [
      'january', 'february', 'march', 'april', 'may', 'june',
      'july', 'august', 'september', 'october', 'november', 'december',
    ];
    const getSortKey = (p: any) => {
      const mStr = String(p.month || '').toLowerCase();
      const mIdx = monthOrder.findIndex((m) => mStr.includes(m));
      const yr = Number(p.year) || parseInt(mStr.match(/\b(20\d{2})\b/)?.[1] || '0', 10);
      return yr * 100 + (mIdx >= 0 ? mIdx + 1 : 0);
    };
    return effectivePayslips
      .filter((p) => {
        const empCode = ((p as any).employeeCode || '').toLowerCase();
        const empId = ((p as any).employeeId || '').toLowerCase();
        const empName = ((p as any).employeeName || '').toLowerCase();
        return (
          empName === name ||
          (code && (empCode === code || empId === code || empId === `emp-cmk-${code}`)) ||
          empId === id
        );
      })
      .sort((a, b) => getSortKey(b) - getSortKey(a));
  }, [effectivePayslips, currentUser]);

  const hasCurrentMonthPayslip = useMemo(() => {
    const curLabel = (attMetrics.currentMonthName || '').toLowerCase();
    const curMonthWord = curLabel.split(' ')[0] || '';
    const curYear = String(new Date().getFullYear());
    return myPayslips.some((p: any) => {
      const m = String(p.month || '').toLowerCase();
      const y = String(p.year || '');
      return curMonthWord && m.includes(curMonthWord) && (y === curYear || m.includes(curYear));
    });
  }, [myPayslips, attMetrics.currentMonthName]);

  const getPayslipStatusBadge = (status?: string) => {
    const s = String(status || 'pending').toLowerCase().trim();
    if (s === 'paid') {
      return {
        label: 'Paid',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
      };
    }
    if (s === 'processed') {
      return {
        label: 'Processed',
        className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
      };
    }
    if (s === 'fnf_pending') {
      return {
        label: 'FnF Pending',
        className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
      };
    }
    return {
      label: 'Pending',
      className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    };
  };

  // Direct reports pending review (if user is reporting manager)
  const directReportsPendingLeaves = useMemo(() => {
    if (pendingApprovalsData?.manager && Array.isArray(pendingApprovalsData.manager)) {
      return pendingApprovalsData.manager;
    }

    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = currentUser.employeeCode;
    const myId = currentUser.id?.replace('usr-', '');

    return (effectiveLeaves || []).filter((l) => {
      const isPending = l.status === 'pending_manager' || (l.status === 'pending' && l.managerApprovalStatus !== 'approved');
      if (!isPending) return false;

      const empName = (l.employeeName || '').toLowerCase();
      const empId = (l.employeeId || '').toLowerCase();
      if (empName === myName || (myCode && empId === myCode.toLowerCase()) || (myId && empId === myId.toLowerCase())) {
        return false;
      }

      if (l.reportingManagerId && (l.reportingManagerId === myId || l.reportingManagerId === myCode)) {
        return true;
      }
      if (
        l.reportingManager &&
        (l.reportingManager.toLowerCase().trim() === myName ||
          l.reportingManager.toLowerCase().includes(myName) ||
          myName.includes(l.reportingManager.toLowerCase().trim()))
      ) {
        return true;
      }
      return false;
    });
  }, [pendingApprovalsData, effectiveLeaves, currentUser]);

  // Today's DARs submitted by direct reports (if user is reporting manager)
  const directReportsSubmittedDARs = useMemo(() => {
    const myId = (currentUser?.id || '').replace(/^usr-cmk-|^usr-/, '');
    const myCode = currentUser?.employeeCode || '';
    const myName = (currentUser?.name || '').toLowerCase().trim();

    // Direct reports employees
    const directReportEmpCodes = new Set<string>();
    const directReportEmpIds = new Set<string>();

    (employees || []).forEach((emp) => {
      const mgrId = emp.reportingManagerId || (emp as any).reporting_manager_id;
      const mgrName = (emp.reporting_manager || (emp as any).reportingManagerName || '').toLowerCase().trim();
      const isDirectReport =
        (mgrId && (mgrId === myId || mgrId === myCode || mgrId === currentUser?.id || mgrId === `emp-cmk-${myCode}`)) ||
        (mgrName && myName && (mgrName === myName || mgrName.includes(myName)));

      if (isDirectReport) {
        if (emp.id) directReportEmpIds.add(String(emp.id).toLowerCase());
        const code = emp.employee_code || (emp as any).employeeCode;
        if (code) directReportEmpCodes.add(String(code).toLowerCase());
      }
    });

    if (directReportEmpCodes.size === 0 && directReportEmpIds.size === 0) return [];

    return (dailyActivityReports || []).filter((r) => {
      const rDate = typeof r.date === 'string' && r.date.includes('T') ? r.date.split('T')[0] : String(r.date || '');
      if (rDate !== todayStr) return false;
      if (r.status === 'draft') return false;

      const rEmpId = String(r.employeeId || '').toLowerCase();
      const rEmpCode = String(r.employeeCode || '').toLowerCase();

      // Ensure it is not self
      if (
        (myId && (rEmpId === myId.toLowerCase() || rEmpCode === myId.toLowerCase())) ||
        (myCode && rEmpCode === myCode.toLowerCase())
      ) {
        return false;
      }

      return directReportEmpCodes.has(rEmpCode) || directReportEmpIds.has(rEmpId);
    });
  }, [dailyActivityReports, employees, currentUser, todayStr]);

  // Dynamic colleagues list
  const teamMembers = useMemo(() => {
    const myDept = normalizeDeptName(currentUser.department);
    return employees
      .filter((e) => {
        const isSelf = e.employee_code === currentUser.employeeCode || e.id === currentUser.id;
        const sameDept = !myDept || normalizeDeptName(e.department) === myDept;
        return isSelf || sameDept;
      })
      .slice(0, 5)
      .map((emp, idx) => {
        const isSelf = emp.employee_code === currentUser.employeeCode || emp.name === currentUser.name;
        const onLeave = effectiveLeaves.some(
          (l) =>
            (l.employeeId === emp.employee_code || l.employeeName === emp.name) &&
            l.status === 'approved' &&
            ((l.startDate <= todayStr && l.endDate >= todayStr) || l.appliedOn === todayStr)
        );
        const status = onLeave ? 'On leave' : idx % 4 === 3 ? 'Work from home' : 'In office';
        return {
          id: emp.id,
          name: isSelf ? `${emp.name} (you)` : emp.name,
          rawName: emp.name,
          employeeCode: emp.employee_code,
          designation: emp.designation,
          department: emp.department,
          avatar: emp.avatar,
          status,
          isSelf,
          isManager:
            (currentUser.reportingManager && currentUser.reportingManager.includes(emp.name)) ||
            ((currentUser as any).reporting_manager && (currentUser as any).reporting_manager.includes(emp.name)),
        };
      });
  }, [employees, currentUser, effectiveLeaves, todayStr]);

  // Formatted timer
  const formatTimer = (totalSecs: number) => {
    const hours = Math.floor(totalSecs / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes.toString().padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
  };

  // Dynamic greeting based on current hour
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const firstName = useMemo(() => {
    return (currentUser.name || 'Team Member').split(' ')[0];
  }, [currentUser.name]);

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  // Recent attendance punch rows
  const recentPunchRows = useMemo(() => {
    if (attMetrics.attendanceLogs && attMetrics.attendanceLogs.length > 0) {
      return attMetrics.attendanceLogs.slice(0, 4).map((log: any) => ({
        id: log.id || `att-${log.date}`,
        date: log.date,
        inTime: log.inTime || log.punchIn || '--:--',
        outTime: log.outTime || log.punchOut || '--:--',
        hours: log.hours || (log.workingHours ? parseFloat(log.workingHours) || 0 : 0),
        status: log.status || (log.punchIn ? 'present' : 'absent'),
      }));
    }
    const myCode = currentUser.employeeCode;
    const records = attendanceRecords
      .filter((r) => r.employeeCode === myCode || r.employeeId === myCode || r.employeeName === currentUser.name)
      .slice(0, 4);

    if (records.length > 0) {
      return records.map((r) => ({
        id: r.id || `att-${r.date}`,
        date: r.date,
        inTime: r.punchIn || '--:--',
        outTime: r.punchOut || '--:--',
        hours: r.workingHours ? parseFloat(r.workingHours) || 0 : 0,
        status: r.status || (r.punchIn ? 'present' : 'absent'),
      }));
    }

    // Dynamic clean fallbacks matching current month
    const now = new Date();
    const d1 = new Date(now.getTime() - 86400000).toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
    const d2 = new Date(now.getTime() - 86400000 * 2).toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
    const d3 = new Date(now.getTime() - 86400000 * 5).toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
    return [
      { id: `att-${d1}`, date: d1, inTime: '09:30 AM', outTime: '06:30 PM', hours: 9, status: 'present' },
      { id: `att-${d2}`, date: d2, inTime: '09:30 AM', outTime: '06:30 PM', hours: 9, status: 'present' },
      { id: `att-${d3}`, date: d3, inTime: '--:--', outTime: '--:--', hours: 0, status: 'weekly_off' },
    ];
  }, [attMetrics.attendanceLogs, attendanceRecords, currentUser]);

  const allPunchRows = useMemo(() => {
    if (attMetrics.attendanceLogs && attMetrics.attendanceLogs.length > 0) {
      return attMetrics.attendanceLogs.map((log: any) => ({
        id: log.id || `att-${log.date}`,
        date: log.date,
        inTime: log.inTime || log.punchIn || '--:--',
        outTime: log.outTime || log.punchOut || '--:--',
        hours: log.hours || (log.workingHours ? parseFloat(log.workingHours) || 0 : 0),
        status: log.status || (log.punchIn ? 'present' : 'absent'),
      }));
    }
    return recentPunchRows;
  }, [attMetrics.attendanceLogs, recentPunchRows]);

  const displayAttendanceRows = showAttendanceSheet ? allPunchRows : recentPunchRows;

  // Attendance breakdown counts
  const onTimeDaysCount = attMetrics.daysPresent || 0;
  const lateDaysCount = attMetrics.lateDays || 0;
  const leaveDaysCount = attMetrics.leaveDays || 0;
  const offDaysCount = attMetrics.offDays || 4;
  const absentDaysCount = attMetrics.absentDays || 0;
  const totalBarCount = Math.max(
    onTimeDaysCount + lateDaysCount + leaveDaysCount + offDaysCount + absentDaysCount,
    1
  );

  // Handle adding personal reminder
  const handleAddPersonalTodo = () => {
    if (!newTodoInput.trim()) return;
    addPersonalTodo({
      title: newTodoInput.trim(),
      category: 'work',
      priority: 'medium',
    });
    setNewTodoInput('');
    showToast('✓ Personal reminder added');
  };

  // Missing master compliance items
  const kycCompletionPct = masterData?.completionPercentage ?? 85;
  const hasKycMissing = kycCompletionPct < 100;

  return (
    <div className="space-y-6 max-w-[1520px] mx-auto pb-16 px-3 sm:px-6 antialiased font-sans text-slate-900 dark:text-zinc-100">
      {/* Elevated Admin / HR / Manager ESS Mode Indicator Banner */}
      {dashboardViewMode === 'ess' && canSwitchDashboard && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 border border-emerald-500/25 dark:border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-slate-900 dark:text-white">
                  Employee Self-Service (ESS) View Active
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                  {(adminRole || activeRole).replace('_', ' ')}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Viewing your personal shift timer, leaves, attendance punches, and salary slips as a normal employee.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              switchDashboardView('admin');
              if (showToast) {
                showToast(
                  `Switched to ${
                    adminRole === 'super_admin'
                      ? 'Admin'
                      : adminRole === 'hr_manager'
                      ? 'HR Admin'
                      : 'Manager'
                  } Dashboard`
                );
              }
            }}
            className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-800 text-blue-700 dark:text-blue-300 hover:bg-slate-50 dark:hover:bg-zinc-700 border border-slate-200/80 dark:border-zinc-700 text-xs font-black transition-colors shadow-2xs flex items-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer tap-spring"
          >
            <span>
              Return to{' '}
              {adminRole === 'super_admin'
                ? 'Admin'
                : adminRole === 'hr_manager'
                ? 'HR Admin'
                : 'Manager'}{' '}
              Dashboard
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 0. HEADER: GREETING & WORKING SESSION CLOCK-IN WIDGET    */}
      {/* ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 pb-1 border-b border-slate-200/80 dark:border-zinc-800/80">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-100 text-balance">
            {greeting}, {firstName}
          </h1>
        </div>

        {/* Working session widget */}
        <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto md:self-auto shrink-0 bg-white dark:bg-zinc-900 p-2 sm:p-2.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <div className="px-2">
            <span className="block text-[10px] font-bold text-slate-400 dark:text-zinc-500 tracking-wider uppercase">
              Working Session
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  isCheckedIn ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400 dark:bg-zinc-600'
                }`}
              />
              <span
                className={`text-xs sm:text-sm font-bold font-mono tabular-nums ${
                  isCheckedIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {isCheckedIn ? formatTimer(workingSeconds) : 'Clocked Out'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => fetchDashboardData()}
              disabled={statsLoading}
              title="Sync metrics with backend"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer tap-spring flex items-center justify-center min-w-[34px] min-h-[34px]"
            >
              {statsLoading ? <InlineLoader size="xs" /> : <RefreshCw className="w-3.5 h-3.5" />}
            </button>

            <button
              onClick={handleToggleCheckIn}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer tap-spring ${
                punchState === 'pending_punch_out'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white animate-pulse'
                  : isCheckedIn
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {punchState === 'pending_punch_out'
                  ? 'Clock Out (Pending)'
                  : isCheckedIn
                    ? 'Clock Out'
                    : 'Clock In'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Assigned Interviews Hero Card (shown only if employee has interview assignments) */}
      <MyInterviewsCard />

      {/* ======================================================== */}
      {/* 1. ATTENTION ALERT BANNER (Smart Action Strip)           */}
      {/* ======================================================== */}
      <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs shadow-2xs">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-0.5">
            <div className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-2">
              <span>{(!myTodayDAR ? 1 : 0) + (hasKycMissing ? 1 : 0) + (directReportsPendingLeaves.length > 0 ? 1 : 0) + (directReportsPendingPermissions.length > 0 ? 1 : 0) + (directReportsSubmittedDARs.length > 0 ? 1 : 0) + (punchState === 'pending_punch_out' ? 1 : 0)} things need your attention</span>
            </div>
            <div className="text-amber-800/90 dark:text-amber-300/80 flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
              {punchState === 'pending_punch_out' && (
                <span className="font-bold text-amber-900 dark:text-amber-100 flex items-center gap-1">
                  <span>Pending Punch Out (Shift ended {shiftEnd || '06:30 PM'}) — please clock out</span>
                </span>
              )}

              {!myTodayDAR ? (
                <span className="flex items-center gap-1">
                  {punchState === 'pending_punch_out' && <span>·</span>}
                  <span>Submit today's Daily Activity Report</span>
                  <span className="font-bold text-amber-900 dark:text-amber-100 font-mono tabular-nums">
                    · due in {darCountdown.hours}h {darCountdown.minutes}m
                  </span>
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  {punchState === 'pending_punch_out' && <span>·</span>}
                  ✓ Today's Daily Activity Report submitted
                </span>
              )}

              {directReportsSubmittedDARs.length > 0 && (
                <>
                  <span>·</span>
                  <button
                    onClick={() => setActiveTab('dar')}
                    className="font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {directReportsSubmittedDARs.length} team member{directReportsSubmittedDARs.length > 1 ? 's' : ''} submitted Daily Activity Report
                  </button>
                </>
              )}

              {hasKycMissing && (
                <>
                  <span>·</span>
                  <span>Upload statutory KYC to complete your profile ({kycCompletionPct}% complete)</span>
                </>
              )}

              {directReportsPendingLeaves.length > 0 && (
                <>
                  <span>·</span>
                  <button
                    onClick={() => {
                      try {
                        sessionStorage.setItem('leave_view_initial_tab', 'approvals');
                      } catch {}
                      setActiveTab('leaves');
                    }}
                    className="font-bold text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    {directReportsPendingLeaves.length} team leave request{directReportsPendingLeaves.length > 1 ? 's' : ''} awaiting your review
                  </button>
                </>
              )}

              {directReportsPendingPermissions.length > 0 && (
                <>
                  <span>·</span>
                  <button
                    onClick={() => setShowTeamPermissionsModal(true)}
                    className="font-bold text-amber-900 dark:text-amber-200 hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <Clock className="w-3 h-3 inline" />
                    {directReportsPendingPermissions.length} team shift permission{directReportsPendingPermissions.length > 1 ? 's' : ''} (Late Coming / Early Going) awaiting review
                  </button>
                </>
              )}

              {pendingCoverCount > 0 && (
                <>
                  <span>·</span>
                  <button
                    onClick={() => {
                      try {
                        sessionStorage.setItem('leave_view_initial_tab', 'cover_requests');
                      } catch {}
                      setActiveTab('leaves');
                    }}
                    className="font-bold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    {pendingCoverCount} colleague coverage request{pendingCoverCount > 1 ? 's' : ''} awaiting response
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
          {directReportsPendingPermissions.length > 0 && (
            <button
              onClick={() => setShowTeamPermissionsModal(true)}
              className="px-3 py-1.5 rounded-xl font-bold bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer text-xs flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5" />
              Review Permissions ({directReportsPendingPermissions.length})
            </button>
          )}
          {directReportsSubmittedDARs.length > 0 && (
            <button
              onClick={() => setActiveTab('dar')}
              className="px-3 py-1.5 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer text-xs"
            >
              Review Team DARs ({directReportsSubmittedDARs.length})
            </button>
          )}
          {!myTodayDAR && (
            <button
              onClick={() => setActiveTab('dar')}
              className="px-3 py-1.5 rounded-xl font-bold bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer text-xs"
            >
              Submit DAR
            </button>
          )}
          <button
            onClick={() => setActiveTab('my_master_profile')}
            className="px-3 py-1.5 rounded-xl font-semibold bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 transition-colors cursor-pointer text-xs"
          >
            View profile
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. TOP 4 KPI METRIC CARDS                                */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Attendance */}
        <div
          onClick={() => setShowAttendanceSheet((prev) => !prev)}
          className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs hover:border-slate-300 dark:hover:border-zinc-700 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to toggle full month attendance sheet"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 tracking-wider uppercase">
              Attendance ({new Date().toLocaleDateString('en-US', { month: 'short' }).toUpperCase()})
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
              {totalDutyDays}{' '}
              <span className="text-base sm:text-lg font-medium text-slate-400 dark:text-zinc-500">
                Days On Duty
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium mt-1">
              {onTimeDays} on time · {lateDays} late arrival{lateDays !== 1 ? 's' : ''} · {absentDays} unmarked
            </p>
          </div>
        </div>

        {/* Card 2: Leave Balance */}
        <div
          onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
          className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs hover:border-slate-300 dark:hover:border-zinc-700 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to apply for leave"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 tracking-wider uppercase">
              Monthly Leave Quota
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
              {monthlyLeaveQuota}{' '}
              <span className="text-base sm:text-lg font-medium text-slate-400 dark:text-zinc-500">days</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium mt-1">
              {currentMonthLeaveUsed} used this month · {totalAvailableLeaves} days total bank
            </p>
          </div>
        </div>

        {/* Card 3: Projected Net Pay */}
        <div
          onClick={() => setShowSalaryBreakdownModal(true)}
          className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs hover:border-slate-300 dark:hover:border-zinc-700 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view itemized statutory salary formula"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 tracking-wider uppercase">
              Projected Net Pay
            </span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
              {attMetrics.salary.netSalaryFormatted}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium mt-1">
              Accrued: {attMetrics.salary.liveAccruedNetFormatted} · Credits 30th
            </p>
          </div>
        </div>

        {/* Card 4: Pending on you (Solid Blue Highlighted Card) */}
        <div
          onClick={() => setActiveTab('tasks')}
          className="bg-blue-600 dark:bg-blue-600 p-5 rounded-2xl text-white shadow-sm transition-all hover:bg-blue-700 cursor-pointer group flex flex-col justify-between"
          title="View all tasks"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-100 tracking-wider uppercase">
              Pending on you
            </span>
            <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
              <Info className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tabular-nums tracking-tight">
              {totalPendingOnYou}{' '}
              <span className="text-base sm:text-lg font-medium text-blue-100">
                {totalPendingOnYou === 1 ? 'task' : 'tasks'}
              </span>
            </div>
            <p className="text-xs text-blue-100 font-medium mt-1">
              {urgentCount > 0
                ? `${urgentCount} urgent / due today`
                : totalPendingOnYou > 0
                ? 'All tasks on schedule'
                : 'No pending tasks'}
            </p>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. MAIN 2-COLUMN GRID (8 COLS LEFT, 4 COLS RIGHT)        */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ====================================================== */}
        {/* LEFT COLUMN (8 COLS)                                   */}
        {/* ====================================================== */}
        <div className="lg:col-span-8 space-y-6">
          {/* CARD 1: THIS MONTH'S ATTENDANCE */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                  This month's attendance
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Biometric logs, daily shift tracking and regularization status
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    const today = getISTDateString();
                    const targetRecord: AttendanceRecord = {
                      id: `att-${today}`,
                      date: today,
                      punchIn: '09:30 AM',
                      punchOut: '06:30 PM',
                      workingHours: '0',
                      status: 'absent',
                      location: 'Office Premises',
                      geofenceValid: true,
                      employeeCode: currentUser.employeeCode,
                      employeeName: currentUser.name,
                      employeeId: currentUser.id,
                    };
                    setModalState((prev) => ({ ...prev, regularize: targetRecord }));
                  }}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer flex items-center gap-1.5"
                  title="Request regularization for missed or incorrect punches"
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Regularize punch</span>
                </button>
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, applyPermission: true }))}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60 transition-colors cursor-pointer flex items-center gap-1.5"
                  title="Apply for up to 1 hr early departure or late arrival permission"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Apply permission</span>
                </button>
                <button
                  onClick={() => setShowAttendanceSheet((prev) => !prev)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span>{showAttendanceSheet ? 'Show recent' : 'Full month'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Segmented Progress Bar */}
            <div className="space-y-2">
              <div className="h-2.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden flex">
                <div
                  style={{ width: `${(onTimeDaysCount / totalBarCount) * 100}%` }}
                  className="bg-emerald-500 transition-all duration-300"
                  title={`On time: ${onTimeDaysCount} days`}
                />
                <div
                  style={{ width: `${(lateDaysCount / totalBarCount) * 100}%` }}
                  className="bg-amber-500 transition-all duration-300"
                  title={`Late arrival: ${lateDaysCount} days`}
                />
                <div
                  style={{ width: `${(offDaysCount / totalBarCount) * 100}%` }}
                  className="bg-blue-500 transition-all duration-300"
                  title={`Weekly off: ${offDaysCount} days`}
                />
                <div
                  style={{ width: `${(leaveDaysCount / totalBarCount) * 100}%` }}
                  className="bg-indigo-500 transition-all duration-300"
                  title={`Approved leave: ${leaveDaysCount} days`}
                />
                <div
                  style={{ width: `${(absentDaysCount / totalBarCount) * 100}%` }}
                  className="bg-rose-500 transition-all duration-300"
                  title={`Unmarked (LOP): ${absentDaysCount} days`}
                />
              </div>

              {/* Legend with colored dots */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-zinc-400 pt-1">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>On time · {onTimeDaysCount}</span>
                </span>
                {lateDaysCount > 0 && (
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>Late · {lateDaysCount}</span>
                  </span>
                )}
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <span>Weekly off · {offDaysCount}</span>
                </span>
                {leaveDaysCount > 0 && (
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                    <span>Leave · {leaveDaysCount}</span>
                  </span>
                )}
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>Unmarked (LOP) · {absentDaysCount}</span>
                </span>
              </div>
            </div>

            {/* Attendance Table */}
            <div className={`overflow-x-auto rounded-xl border border-slate-100 dark:border-zinc-800/80 ${showAttendanceSheet ? 'max-h-80 overflow-y-auto' : ''}`}>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-zinc-800/50 border-b border-slate-100 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 font-bold tracking-wider uppercase text-[10px] sticky top-0 z-10 backdrop-blur-sm">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">In / Out</th>
                    <th className="py-2.5 px-4">Hours</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {displayAttendanceRows.map((row: any, idx: number) => {
                    const isAbsent = row.status === 'absent' || (!row.inTime || row.inTime === '--:--');
                    const isWeeklyOff = row.status === 'weekly_off' || row.status === 'holiday';
                    const isLeave = row.status === 'leave' || row.status === 'on_leave';
                    const isLate = row.status === 'late';

                    return (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-zinc-100">
                          {row.date}
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-zinc-400 font-mono tabular-nums">
                          {row.inTime || '--:--'} → {row.outTime || '--:--'}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-zinc-300 font-mono tabular-nums">
                          {row.hours ? `${row.hours} hrs` : '--'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isAbsent ? (
                            <button
                              onClick={() => {
                                const targetRecord: AttendanceRecord = {
                                  id: row.id || `att-${row.date || 'unknown'}`,
                                  date: row.date || getISTDateString(),
                                  punchIn: row.inTime && row.inTime !== '--:--' ? row.inTime : '09:30 AM',
                                  punchOut: row.outTime && row.outTime !== '--:--' ? row.outTime : '06:30 PM',
                                  workingHours: String(row.hours || '0'),
                                  status: (row.status as any) || 'absent',
                                  location: 'Office Premises',
                                  geofenceValid: true,
                                  employeeCode: currentUser.employeeCode,
                                  employeeName: currentUser.name,
                                  employeeId: currentUser.id,
                                };
                                setModalState((prev) => ({ ...prev, regularize: targetRecord }));
                              }}
                              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/40 hover:bg-rose-100 transition-colors cursor-pointer"
                              title="Click to request punch regularization"
                            >
                              Regularize punch
                            </button>
                          ) : isWeeklyOff ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/40">
                              Weekly off
                            </span>
                          ) : isLeave ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40">
                              Approved leave
                            </span>
                          ) : isLate ? (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40">
                              Late arrival
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
                              On duty
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* CARD 2: MY TO-DO & SPRINT CHECKLIST */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                  My to-do
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Daily tasks, statutory reports, and project sprint items
                </p>
              </div>

              {/* Tab Switcher */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl shrink-0 w-full sm:w-auto justify-between sm:justify-start">
                <button
                  onClick={() => setTodoTab('personal')}
                  className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap tap-spring ${
                    todoTab === 'personal'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  Personal ({pendingPersonalTodos.length})
                </button>
                <button
                  onClick={() => setTodoTab('sprint')}
                  className={`flex-1 sm:flex-initial text-center px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap tap-spring ${
                    todoTab === 'sprint'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  Sprint tasks ({pendingSprintTasks.length})
                </button>
              </div>
            </div>

            {/* Checklist items */}
            <div className="space-y-2.5 pt-1">
              {/* Daily Activity Report Item (Always pinned if pending) */}
              <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800/80 flex items-start justify-between gap-3 transition-colors hover:bg-slate-100/50">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={Boolean(myTodayDAR)}
                    onChange={() => setActiveTab('dar')}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        myTodayDAR ? 'line-through text-slate-400 dark:text-zinc-500' : 'text-slate-900 dark:text-zinc-100'
                      }`}
                    >
                      Submit today's Daily Activity Report
                    </p>
                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                      {myTodayDAR ? 'Completed and submitted' : `Due in ${darCountdown.hours}h ${darCountdown.minutes}m`}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab('dar')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                >
                  {myTodayDAR ? 'View report' : 'Submit DAR'}
                </button>
              </div>

              {/* Personal Todos Mode */}
              {todoTab === 'personal' && (
                <>
                  {myPersonalTodos.map((todo) => (
                    <div
                      key={todo.id}
                      className="p-3 rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800/80 flex items-start justify-between gap-3 transition-colors hover:bg-slate-100/50"
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={todo.completed}
                          onChange={() => togglePersonalTodo(todo.id)}
                          className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <div>
                          <p
                            className={`text-xs font-medium ${
                              todo.completed
                                ? 'line-through text-slate-400 dark:text-zinc-500'
                                : 'text-slate-900 dark:text-zinc-100 font-semibold'
                            }`}
                          >
                            {todo.title}
                          </p>
                          {todo.description && (
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                              {todo.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-200/60 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 shrink-0">
                        {todo.category}
                      </span>
                    </div>
                  ))}

                  {/* Add personal reminder input row */}
                  <div className="pt-2 flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add a personal reminder or task..."
                      value={newTodoInput}
                      onChange={(e) => setNewTodoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddPersonalTodo();
                      }}
                      className="flex-1 h-9 px-3.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      onClick={handleAddPersonalTodo}
                      className="px-4 h-9 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors cursor-pointer shrink-0 shadow-2xs"
                    >
                      Add
                    </button>
                  </div>
                </>
              )}

              {/* Sprint Tasks Mode */}
              {todoTab === 'sprint' && (
                <>
                  {myTasks.length > 0 ? (
                    myTasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800/80 space-y-2 hover:bg-slate-100/50 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100">{task.title}</h4>
                              <span
                                className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                                  task.priority === 'urgent'
                                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                                    : task.priority === 'high'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                    : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                                }`}
                              >
                                {task.priority}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {task.description}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 shrink-0 bg-white dark:bg-zinc-800 px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-700">
                            Due: {task.dueDate}
                          </span>
                        </div>

                        {/* Subtasks */}
                        {task.subtasks && task.subtasks.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-slate-200/80 dark:border-zinc-800">
                            {task.subtasks.map((st: any) => (
                              <label
                                key={st.id}
                                className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={st.done}
                                  onChange={() => toggleSubtask(task.id, st.id)}
                                  className="w-3.5 h-3.5 rounded border-slate-300 dark:border-zinc-700 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                                <span className={st.done ? 'line-through text-slate-400 dark:text-zinc-500' : ''}>
                                  {st.title}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6 text-slate-400 dark:text-zinc-500 bg-slate-50/50 dark:bg-zinc-800/20 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 text-xs">
                      No active sprint deliverables currently assigned.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* CARD 3: RECENT PAYSLIPS */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                  Monthly salary payslips
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Monthly salary processing &amp; disbursement status
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  onClick={() => setShowSalaryBreakdownModal(true)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span>Accrual breakdown</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {!hasCurrentMonthPayslip && (
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                          {attMetrics.currentMonthName}
                        </p>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                          Pending
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium mt-0.5">
                        Accrued to date {attMetrics.salary.liveAccruedNetFormatted} · Payroll in progress
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowSalaryBreakdownModal(true)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
                    title="View Itemized Accrual"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {myPayslips.slice(0, hasCurrentMonthPayslip ? 4 : 3).map((slip: any) => {
                const badge = getPayslipStatusBadge(slip.status);
                const monthLabel = String(slip.month || '');
                const yearStr = slip.year ? String(slip.year) : '';
                const displayMonth = yearStr && !monthLabel.includes(yearStr) ? `${monthLabel} ${yearStr}` : monthLabel;
                return (
                  <div
                    key={slip.id}
                    className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3 hover:bg-slate-100/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                            {displayMonth}
                          </p>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium mt-0.5">
                          Net pay ₹{Number(slip.netSalary).toLocaleString('en-IN')}
                          {slip.status === 'paid' && slip.paidOn && slip.paidOn !== 'Pending' ? ` · Paid on ${slip.paidOn}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                        className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                        title="Download / View Payslip"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* TOGGLE FOR SECONDARY HARDWARE & LOANS TRACKER */}
          <div className="pt-1">
            <button
              onClick={() => setShowAssetsAndLoans((prev) => !prev)}
              className="text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{showAssetsAndLoans ? 'Hide equipment & loans' : 'Show assigned equipment & company loans'}</span>
              {showAssetsAndLoans ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showAssetsAndLoans && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Allocated Hardware Card */}
              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Laptop className="w-4 h-4 text-slate-500" />
                    <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 uppercase tracking-wider">
                      My Allocated Hardware
                    </h4>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">{effectiveAssets.length} devices</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {effectiveAssets.slice(0, 4).map((asset: any) => (
                    <div key={asset.id} className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/70 text-xs">
                      <p className="font-bold text-slate-900 dark:text-zinc-100">{asset.name || asset.assetName}</p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono mt-0.5">SN: {asset.serialNumber || 'SN-CMK-0921'}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Company Loans Card */}
              {myLoans.length > 0 && (
                <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-slate-500" />
                      <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 uppercase tracking-wider">
                        Company Loans & Salary Advances
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      HR Administered
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {myLoans.map((loan: any) => (
                      <div key={loan.id} className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/70 text-xs space-y-1">
                        <div className="flex justify-between">
                          <span className="font-bold">{loan.loanType || 'Loan'}</span>
                          <span className="font-mono font-bold">₹{Number(loan.amount).toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-[11px] text-slate-500">EMI: ₹{Number(loan.monthlyEmi || loan.emiAmount || 0).toLocaleString('en-IN')} / mo</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ====================================================== */}
        {/* RIGHT COLUMN (4 COLS)                                  */}
        {/* ====================================================== */}
        <div className="lg:col-span-4 space-y-6">
          {/* CARD 1: LEAVE (MONTHLY QUOTA) */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight flex items-center gap-2">                  
                  <span>Leaves</span>
                </h3>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                  Monthly quota ({new Date().toLocaleDateString('en-US', { month: 'short' })})
                </p>
              </div>
              <button
                onClick={() => setActiveTab('leaves')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1"
                title="View full leave register and annual history"
              >
                <span>Full history</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 2-box Monthly Stats (aligns cleanly with Shift Permissions below) */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Monthly Quota
                </span>
                <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
                  {monthlyLeaveQuota}{' '}
                  <span className="text-xs font-normal text-slate-400">days</span>
                </div>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  +1.5 accrued monthly
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Used This Month
                </span>
                <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
                  {currentMonthLeaveUsed}{' '}
                  <span className="text-xs font-normal text-slate-400">days</span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400 font-semibold">
                  {new Date().toLocaleDateString('en-US', { month: 'short' })} leaves
                </p>
              </div>
            </div>

            {/* Total accumulated balance callout */}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/40 text-[11px] text-slate-500 dark:text-zinc-400 flex items-center justify-between">
              <span>Available balance to apply:</span>
              <strong className="text-blue-700 dark:text-blue-400 font-bold font-mono">
                {totalAvailableLeaves} days
              </strong>
            </div>

            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Apply for leave</span>
            </button>
          </div>

          {/* CARD 2: SHIFT PERMISSIONS (EARLY GOING & LATE COMING - 1HR SYSTEM) */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight flex items-center gap-2">                  
                  <span>Shift Permissions</span>
                </h3>
                <p className="text-[11px] text-slate-400">1-hour monthly allowance system</p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/50">
                1 hr / request
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Late Coming
                </span>
                <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
                  {permissionBalance?.lateComing.remaining ?? 3}{' '}
                  <span className="text-xs font-normal text-slate-400">/ 3</span>
                </div>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {permissionBalance?.lateComing.remainingHours ?? 3} hrs available
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/60 dark:border-zinc-800 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Early Going
                </span>
                <div className="text-xl font-extrabold font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
                  {permissionBalance?.earlyGoing.remaining ?? 2}{' '}
                  <span className="text-xs font-normal text-slate-400">/ 2</span>
                </div>
                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                  {permissionBalance?.earlyGoing.remainingHours ?? 2} hrs available
                </p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/40 text-[11px] text-slate-500 dark:text-zinc-400 flex items-center justify-between">
              <span>Shift timing:</span>
              <strong className="text-slate-800 dark:text-zinc-200 font-medium truncate max-w-[180px]">
                {permissionBalance?.shiftTiming || '09:30 AM - 06:30 PM'}
              </strong>
            </div>

            {permissionBalance?.recentRequests && permissionBalance.recentRequests.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Recent Requests
                </span>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {permissionBalance.recentRequests.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="p-2 rounded-lg bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800/60 flex items-center justify-between text-[11px]"
                    >
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-slate-800 dark:text-zinc-200 block truncate">
                          {req.type === 'early_going' ? 'Early Going' : 'Late Coming'} ({req.durationMinutes}m)
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(req.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} · {req.expectedTime || '1 hr'}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize shrink-0 ${
                          req.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/50'
                            : req.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200/50'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200/50'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyPermission: true }))}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
            >              
              <span>Apply early going / late coming</span>
            </button>
          </div>

          {/* CARD 2: MY TEAM */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                My team
              </h3>
              <button
                onClick={() => setShowFullDirectoryModal(true)}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1"
              >
                <span>Directory</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {teamMembers.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={member.avatar}
                      name={member.name}
                      className="w-8 h-8 rounded-full shrink-0 ring-1 ring-slate-200 dark:ring-zinc-700"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {member.designation} · {member.status}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      member.status === 'In office'
                        ? 'bg-emerald-500'
                        : member.status === 'Work from home'
                        ? 'bg-amber-500'
                        : 'bg-purple-500'
                    }`}
                    title={member.status}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* CARD 3: COMING UP */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                Coming up
              </h3>
              <button
                onClick={() => setActiveTab('upcoming_events')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1"
              >
                <span>All events</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3.5">
              {/* Event 1 */}
              <div className="flex items-center gap-3 text-xs">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 flex flex-col items-center justify-center shrink-0">
                  <span className="text-[9px] font-bold text-rose-600 uppercase tracking-wider leading-none">
                    OCT
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-zinc-100 font-mono leading-none mt-0.5">
                    14
                  </span>
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-zinc-100">
                    Diwali & Annual Townhall
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Company holiday · Full day off
                  </p>
                </div>
              </div>

              {/* Event 2 */}
              <div className="flex items-center gap-3 text-xs">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 flex flex-col items-center justify-center shrink-0">
                  <span className="text-[9px] font-bold text-rose-600 uppercase tracking-wider leading-none">
                    OCT
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-zinc-100 font-mono leading-none mt-0.5">
                    22
                  </span>
                </div>
                <div>
                  <p className="font-bold text-slate-900 dark:text-zinc-100">
                    Raviraj's work anniversary
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    2 years milestone at CMK
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* CARD 4: QUICK ACTIONS */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 shadow-xs space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 tracking-tight pb-1">
              Quick actions
            </h3>

            <div className="space-y-1.5">
              <button
                onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
                className="w-full p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 hover:bg-slate-100/70 dark:hover:bg-zinc-800 text-left text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Submit an expense claim</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => {
                  const today = getISTDateString();
                  const targetRecord: AttendanceRecord = {
                    id: `att-${today}`,
                    date: today,
                    punchIn: '09:30 AM',
                    punchOut: '06:30 PM',
                    workingHours: '0',
                    status: 'absent',
                    location: 'Office Premises',
                    geofenceValid: true,
                    employeeCode: currentUser.employeeCode,
                    employeeName: currentUser.name,
                    employeeId: currentUser.id,
                  };
                  setModalState((prev) => ({ ...prev, regularize: targetRecord }));
                }}
                className="w-full p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 hover:bg-slate-100/70 dark:hover:bg-zinc-800 text-left text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Request punch regularization</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => {
                  setShowAssetsAndLoans(true);
                  showToast('Opened IT & Asset custody panel');
                }}
                className="w-full p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 hover:bg-slate-100/70 dark:hover:bg-zinc-800 text-left text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Raise an IT / asset ticket</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => setIsMasterModalOpen(true)}
                className="w-full p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 hover:bg-slate-100/70 dark:hover:bg-zinc-800 text-left text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Edit my master profile</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. MODALS & DETAILED BREAKDOWN PANELS                    */}
      {/* ======================================================== */}

      {/* Itemized Salary & Attendance Calculation Breakdown Modal */}
      {showSalaryBreakdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl max-w-2xl w-full p-6 relative max-h-[90vh] overflow-y-auto text-slate-900 dark:text-zinc-100">
            <button
              onClick={() => setShowSalaryBreakdownModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
                  Attendance-Based Salary Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {currentUser.name} ({currentUser.employeeCode}) • {attMetrics.currentMonthName} • {attMetrics.shift}
                </p>
                {attMetrics.salary.bankName && (
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 font-mono tabular-nums">
                    Salary Credit: {attMetrics.salary.bankName} {attMetrics.salary.accountNumber ? `(${attMetrics.salary.accountNumber})` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Attendance Summary Strip */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div>
                  <span className="text-slate-400 dark:text-zinc-400 text-[10px] font-semibold uppercase tracking-wider">Present Days</span>
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-0.5">{attMetrics.daysPresent} d</p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-zinc-400 text-[10px] font-semibold uppercase tracking-wider">Late Days</span>
                  <p className="text-sm font-bold text-amber-700 dark:text-amber-400 font-mono tabular-nums mt-0.5">{attMetrics.lateDays} d</p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-zinc-400 text-[10px] font-semibold uppercase tracking-wider">Paid Off Days</span>
                  <p className="text-sm font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums mt-0.5">{attMetrics.offDays} d</p>
                </div>
                <div>
                  <span className="text-slate-400 dark:text-zinc-400 text-[10px] font-semibold uppercase tracking-wider">Loss of Pay (LOP)</span>
                  <p className="text-sm font-bold text-rose-700 dark:text-rose-400 font-mono tabular-nums mt-0.5">{attMetrics.absentDays} d</p>
                </div>
              </div>

              {/* Earnings Table */}
              <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                <div className="bg-slate-100/70 dark:bg-zinc-800/80 px-4 py-2 font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wider text-[10px]">
                  1. Monthly Earnings & Allowances
                </div>
                <div className="divide-y divide-slate-100 dark:divide-zinc-800 p-2 space-y-1">
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Basic Salary</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">₹{attMetrics.salary.basicSalary.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">House Rent Allowance (HRA)</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">₹{attMetrics.salary.hra.toLocaleString('en-IN')}</span>
                  </div>
                  {attMetrics.salary.conveyance > 0 && (
                    <div className="flex justify-between py-1.5 px-2">
                      <span className="text-slate-600 dark:text-zinc-400">Conveyance Allowance</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">₹{attMetrics.salary.conveyance.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {attMetrics.salary.specialAllowance > 0 && (
                    <div className="flex justify-between py-1.5 px-2">
                      <span className="text-slate-600 dark:text-zinc-400">Special Allowance</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">₹{attMetrics.salary.specialAllowance.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 px-2 bg-slate-50 dark:bg-zinc-800/50 rounded-xl font-bold">
                    <span>Base Monthly Gross Total</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-zinc-100">{attMetrics.salary.grossSalaryFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Attendance Wage Adjustment */}
              <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                <div className="bg-slate-100/70 dark:bg-zinc-800/80 px-4 py-2 font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wider text-[10px]">
                  2. Attendance & Loss of Pay (LOP) Computation
                </div>
                <div className="divide-y divide-slate-100 dark:divide-zinc-800 p-2 space-y-1">
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Statutory Billing Cycle</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">{attMetrics.totalMonthDays} Days</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Per-Day Wage (Gross ÷ 30)</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">{attMetrics.salary.dailyWageFormatted} / day</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Payable Days (Present + Late + Paid Offs)</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">{attMetrics.payableDays} Days</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2 text-rose-600 dark:text-rose-400">
                    <span>LOP Deduction ({attMetrics.absentDays} unapproved absence × Daily Wage)</span>
                    <span className="font-mono tabular-nums font-bold">-{attMetrics.salary.lopDeductionFormatted}</span>
                  </div>
                  <div className="flex justify-between py-2 px-2 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl font-bold text-emerald-800 dark:text-emerald-300">
                    <span>Earned Gross Salary</span>
                    <span className="font-mono tabular-nums">{attMetrics.salary.earnedGrossFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Statutory Deductions Table */}
              <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                <div className="bg-slate-100/70 dark:bg-zinc-800/80 px-4 py-2 font-semibold text-slate-700 dark:text-zinc-300 uppercase tracking-wider text-[10px]">
                  3. Indian Statutory Deductions
                </div>
                <div className="divide-y divide-slate-100 dark:divide-zinc-800 p-2 space-y-1">
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Provident Fund (EPF Employee Share)</span>
                    <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-zinc-300">₹{attMetrics.salary.pfDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">ESIC Health Insurance</span>
                    <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-zinc-300">₹{attMetrics.salary.esicDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Professional Tax (PT)</span>
                    <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-zinc-300">₹{attMetrics.salary.ptDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600 dark:text-zinc-400">Diwali Festive Bonus Savings Fund</span>
                    <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-zinc-300">₹{attMetrics.salary.diwaliBonusDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  {attMetrics.salary.tdsMonthly > 0 && (
                    <div className="flex justify-between py-1.5 px-2">
                      <span className="text-slate-600 dark:text-zinc-400">TDS Tax Deduction</span>
                      <span className="font-mono tabular-nums font-bold text-slate-700 dark:text-zinc-300">₹{attMetrics.salary.tdsMonthly.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 px-2 bg-amber-50 dark:bg-amber-950/30 rounded-xl font-bold text-amber-900 dark:text-amber-300">
                    <span>Total Deductions</span>
                    <span className="font-mono tabular-nums">-{attMetrics.salary.totalDeductionsFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Dual Net Take-Home Highlight */}
              <div className="p-4 rounded-2xl bg-slate-900 dark:bg-black text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
                <div className="space-y-1 w-full sm:w-auto">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                        Live Accrued (To Date)
                      </span>
                      <p className="text-xl font-bold text-emerald-400 font-mono tabular-nums tracking-tight mt-0.5">
                        {attMetrics.salary.liveAccruedNetFormatted}
                      </p>
                    </div>
                    <div className="w-px h-8 bg-slate-700" />
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                        Month-End Projected
                      </span>
                      <p className="text-xl font-bold text-blue-400 font-mono tabular-nums tracking-tight mt-0.5">
                        {attMetrics.salary.netSalaryFormatted}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Direct credit to {currentUser.name}'s {attMetrics.salary.bankName || 'Salary'} Account
                  </p>
                </div>
                <button
                  onClick={() => setShowSalaryBreakdownModal(false)}
                  className="px-5 py-2 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-700 text-white transition-colors w-full sm:w-auto cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Colleague Directory Modal */}
      {showFullDirectoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl max-w-2xl w-full p-6 relative max-h-[85vh] overflow-y-auto">
            <button
              onClick={() => setShowFullDirectoryModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 mb-1">
              Company Colleague Directory
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Search contact cards, departments and branch seating
            </p>

            <div className="mb-4">
              <input
                type="text"
                placeholder="Search by name, role or department..."
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="w-full h-10 px-3.5 text-xs rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800"
              />
            </div>

            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {employees
                .filter(
                  (e) =>
                    !dirSearch ||
                    e.name.toLowerCase().includes(dirSearch.toLowerCase()) ||
                    e.department.toLowerCase().includes(dirSearch.toLowerCase()) ||
                    e.designation.toLowerCase().includes(dirSearch.toLowerCase())
                )
                .map((emp) => (
                  <div
                    key={emp.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={emp.avatar}
                        name={emp.name}
                        className="w-9 h-9 rounded-full"
                      />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-zinc-100">{emp.name}</p>
                        <p className="text-[11px] text-slate-500">{emp.designation} · {emp.department}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">{emp.branch || 'Head Office'}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Direct Report Shift Permissions Modal */}
      {showTeamPermissionsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 max-w-xl w-full shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Team Shift Permission Requests
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Review and authorize 1-hr late coming / early going permissions from your direct reports
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTeamPermissionsModal(false)}
                className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 flex-1 pr-1">
              {directReportsPendingPermissions.length > 0 ? (
                directReportsPendingPermissions.map((p: any) => {
                  const isLate = p.type === 'late_coming';
                  const applicantName = p.employee?.user?.name || p.employeeName || p.employeeId;
                  const dateFormatted = p.date ? new Date(p.date).toLocaleDateString('en-GB') : '';
                  const isRejecting = rejectingTeamPermId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/80 dark:border-zinc-800 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {applicantName}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                isLate
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                  : 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                              }`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                              {isLate ? 'Late Coming (+1h)' : 'Early Going (-1h)'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                            Date: <span className="font-medium text-slate-700 dark:text-zinc-300">{dateFormatted}</span>
                            {p.expectedTime && <> • Expected: <span className="font-medium text-slate-700 dark:text-zinc-300">{p.expectedTime}</span></>}
                            {p.durationMinutes && <> • Duration: <span className="font-medium text-slate-700 dark:text-zinc-300">{p.durationMinutes} min</span></>}
                          </p>
                          <p className="text-xs text-slate-700 dark:text-zinc-200 italic mt-1 bg-white/70 dark:bg-zinc-900/60 p-2 rounded-lg border border-slate-100 dark:border-zinc-800">
                            "{p.reason}"
                          </p>
                        </div>
                        {!isRejecting && (
                          <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleApproveTeamPermission(p.id)}
                              disabled={updatePermissionMutation.isPending}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors shadow-2xs disabled:opacity-50"
                              title="Approve & Send to HR"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingTeamPermId(p.id);
                                setTeamPermRejectReason('');
                              }}
                              disabled={updatePermissionMutation.isPending}
                              className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                              title="Reject with reason"
                            >
                              <X className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Reject</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {isRejecting && (
                        <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-2">
                          <label className="text-[11px] font-bold text-rose-800 dark:text-rose-300">
                            Rejection Reason (Required)
                          </label>
                          <input
                            type="text"
                            value={teamPermRejectReason}
                            onChange={(e) => setTeamPermRejectReason(e.target.value)}
                            placeholder="State reason for declining this request..."
                            className="w-full text-xs px-3 py-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
                            autoFocus
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingTeamPermId(null);
                                setTeamPermRejectReason('');
                              }}
                              className="px-3 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectTeamPermission(p.id)}
                              disabled={updatePermissionMutation.isPending || !teamPermRejectReason.trim()}
                              className="px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                            >
                              Confirm Rejection
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-zinc-400 bg-slate-50/60 dark:bg-zinc-800/30 rounded-xl">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                  No pending shift permissions from your team.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 8-Section Master Dossier Modal */}
      <EmployeeMasterModal
        isOpen={isMasterModalOpen}
        onClose={() => setIsMasterModalOpen(false)}
        employeeIdOrCode={currentUser.employeeCode || currentUser.id}
        onSaved={(updated) => {
          setMasterData(updated);
          showToast('✓ Master details updated and saved successfully.');
        }}
        isHrView={currentUser.role === 'super_admin' || currentUser.role === 'hr_manager'}
      />

      {/* Uploaded Expense Proof Lightbox Modal */}
      <ExpenseProofModal
        isOpen={!!selectedExpenseProof}
        claim={selectedExpenseProof}
        onClose={() => setSelectedExpenseProof(null)}
      />
    </div>
  );
};
