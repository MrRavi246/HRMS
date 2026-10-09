import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useHRMS } from '../../context/HRMSContext';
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
  XCircle,
  GitFork,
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
} from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { PersonalTodoList } from '../common/PersonalTodoList';
import { normalizeDeptName } from '../../utils/employeeScoping';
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
import { EmployeeMasterData, ExpenseClaim } from '../../types/hrms';
import { EmployeeMasterModal } from '../modals/EmployeeMasterModal';
import { ExpenseProofModal } from '../modals/ExpenseProofModal';
import { calculateEmployeeAttendanceSalary } from '../../utils/employeeAttendanceSalary';

interface EmployeeDashboardProps {
  initialTab?: string;
}

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({ initialTab }) => {
  const {
    currentUser,
    isCheckedIn,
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
    dailyActivityReports,
    companyEvents,
    personalTodos,
  } = useHRMS();

  const [taskTab, setTaskTab] = useState<'personal_todos' | 'sprint_tasks'>('personal_todos');
  const [dirSearch, setDirSearch] = useState('');
  const [dirDept, setDirDept] = useState('all');
  const [colleagueScope, setColleagueScope] = useState<'my_department' | 'all'>('my_department');
  const [myStats, setMyStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [showSalaryBreakdownModal, setShowSalaryBreakdownModal] = useState(false);
  const [showAttendanceSheet, setShowAttendanceSheet] = useState(false);
  const [salaryViewMode, setSalaryViewMode] = useState<'accrued' | 'projected'>('accrued');

  // DAR 24-hour countdown timer logic till 11:59:59 PM of current day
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

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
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

  // Backend dynamic data stores for current employee
  const [customTasks, setCustomTasks] = useState<any[] | null>(null);
  const [customAssets, setCustomAssets] = useState<any[] | null>(null);
  const [customExpenses, setCustomExpenses] = useState<any[] | null>(null);
  const [customLeaves, setCustomLeaves] = useState<any[] | null>(null);
  const [customBalances, setCustomBalances] = useState<any[] | null>(null);
  const [customPayslips, setCustomPayslips] = useState<any[] | null>(null);
  const [myLoans, setMyLoans] = useState<any[]>([]);
  const [masterData, setMasterData] = useState<EmployeeMasterData | null>(null);
  const [isMasterModalOpen, setIsMasterModalOpen] = useState<boolean>(initialTab === 'master');
  const [selectedExpenseProof, setSelectedExpenseProof] = useState<ExpenseClaim | null>(null);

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
      if (leaveBalRes.status === 'fulfilled' && leaveBalRes.value?.data && leaveBalRes.value.data.length > 0) {
        setCustomBalances(leaveBalRes.value.data);
      }
      if (leaveReqRes.status === 'fulfilled' && leaveReqRes.value?.data && leaveReqRes.value.data.length > 0) {
        setCustomLeaves(leaveReqRes.value.data);
      }
      if (tasksRes.status === 'fulfilled' && tasksRes.value?.data && tasksRes.value.data.length > 0) {
        setCustomTasks(tasksRes.value.data);
      }
      if (assetsRes.status === 'fulfilled' && assetsRes.value?.data && assetsRes.value.data.length > 0) {
        setCustomAssets(assetsRes.value.data);
      }
      if (expensesRes.status === 'fulfilled' && expensesRes.value?.data && expensesRes.value.data.length > 0) {
        setCustomExpenses(expensesRes.value.data);
      }
      if (payslipsRes.status === 'fulfilled' && payslipsRes.value?.data && payslipsRes.value.data.length > 0) {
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

  const effectiveTasks = customTasks || tasks;
  const effectiveAssets = customAssets || assets;
  const effectiveExpenses = customExpenses || expenseClaims;
  const effectiveLeaves = customLeaves || leaveRequests;
  const effectiveBalances = customBalances || leaveBalances;
  const effectivePayslips = customPayslips || payslips;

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

  const myLeaves = useMemo(() => {
    const name = (currentUser.name || '').toLowerCase();
    const code = (currentUser.employeeCode || '').toLowerCase();
    const id = (currentUser.id || '').toLowerCase();
    return effectiveLeaves.filter((r) => {
      const empName = (r.employeeName || '').toLowerCase();
      const empId = (r.employeeId || '').toLowerCase();
      return (
        empName === name ||
        (code && (empId === code || empId === `emp-cmk-${code}`)) ||
        empId === id
      );
    });
  }, [effectiveLeaves, currentUser]);

  const directReportsPendingLeaves = useMemo(() => {
    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = currentUser.employeeCode;
    const myId = currentUser.id?.replace('usr-', '');

    return (effectiveLeaves || []).filter((l) => {
      const isPending = l.status === 'pending_manager' || (l.status === 'pending' && l.managerApprovalStatus !== 'approved');
      if (!isPending) return false;

      // Exclude employee's own requests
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
      if (
        (l as any).reporting_manager &&
        ((l as any).reporting_manager.toLowerCase().trim() === myName ||
          (l as any).reporting_manager.toLowerCase().includes(myName) ||
          myName.includes((l as any).reporting_manager.toLowerCase().trim()))
      ) {
        return true;
      }

      const emp = (employees || []).find(
        (e) => e.employee_code === l.employeeId || e.id === l.employeeId || e.name === l.employeeName
      );
      if (emp) {
        const empMgr = (emp.reporting_manager || emp.reportingManager || (emp as any).reportingManagerName || '').toLowerCase().trim();
        const empMgrId = emp.reportingManagerId || (emp as any).reporting_manager_id;
        if (empMgrId && (empMgrId === myId || empMgrId === myCode)) return true;
        if (empMgr && (empMgr === myName || empMgr.includes(myName) || myName.includes(empMgr))) return true;
      }

      return false;
    });
  }, [effectiveLeaves, currentUser, employees]);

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

  const myExpenses = useMemo(() => {
    const name = (currentUser.name || '').toLowerCase();
    const code = (currentUser.employeeCode || '').toLowerCase();
    const id = (currentUser.id || '').toLowerCase();
    return effectiveExpenses.filter((e) => {
      const subBy = (e.submittedBy || '').toLowerCase();
      const empId = ((e as any).employeeId || '').toLowerCase();
      return (
        subBy === name ||
        (code && (empId === code || empId === `emp-cmk-${code}`)) ||
        empId === id
      );
    });
  }, [effectiveExpenses, currentUser]);

  const totalExpensesClaimed = useMemo(() => {
    return myExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [myExpenses]);

  const myTasks = useMemo(() => {
    const name = (currentUser.name || '').toLowerCase();
    const code = (currentUser.employeeCode || '').toLowerCase();
    const id = (currentUser.id || '').toLowerCase();
    return effectiveTasks.filter((t) => {
      const assigned = (t.assignedTo || '').toLowerCase();
      const assignedId = ((t as any).assignedToId || '').toLowerCase();
      const created = (t.createdBy || '').toLowerCase();
      return (
        assigned === name ||
        (code && (assigned.includes(code) || assignedId === code || assignedId === `emp-cmk-${code}`)) ||
        assignedId === id ||
        created === name
      );
    });
  }, [effectiveTasks, currentUser]);

  const myAssets = useMemo(() => {
    const name = (currentUser.name || '').toLowerCase();
    const code = (currentUser.employeeCode || '').toLowerCase();
    const id = (currentUser.id || '').toLowerCase();
    return effectiveAssets.filter((asset) => {
      const assigned = (asset.assignedTo || '').toLowerCase();
      const assignedId = ((asset as any).assignedToId || (asset as any).employeeId || '').toLowerCase();
      const assetCode = ((asset as any).employeeCode || '').toLowerCase();
      return (
        assigned === name ||
        (code && (assigned.includes(code) || assetCode === code || assignedId === code || assignedId === `emp-cmk-${code}`)) ||
        assignedId === id
      );
    });
  }, [effectiveAssets, currentUser]);

  const myPayslips = useMemo(() => {
    const code = (currentUser.employeeCode || '').toLowerCase();
    const id = (currentUser.id || '').toLowerCase();
    const name = (currentUser.name || '').toLowerCase();
    return effectivePayslips.filter((p) => {
      const empCode = ((p as any).employeeCode || '').toLowerCase();
      const empId = ((p as any).employeeId || '').toLowerCase();
      const empName = ((p as any).employeeName || '').toLowerCase();
      return (
        empName === name ||
        (code && (empCode === code || empId === code || empId === `emp-cmk-${code}`)) ||
        empId === id
      );
    });
  }, [effectivePayslips, currentUser]);

  const personalRecentPunchLogs = useMemo(() => {
    if (attMetrics.attendanceLogs && attMetrics.attendanceLogs.length > 0) {
      return attMetrics.attendanceLogs.slice(0, 5);
    }
    const code = (currentUser.employeeCode || '').toLowerCase();
    const name = (currentUser.name || '').toLowerCase();
    return attendanceRecords
      .filter((r) => {
        return (
          (r.employeeCode && r.employeeCode.toLowerCase() === code) ||
          (r.employeeId && r.employeeId.toLowerCase() === code) ||
          (r.employeeName && r.employeeName.toLowerCase() === name)
        );
      })
      .slice(0, 5);
  }, [attMetrics.attendanceLogs, attendanceRecords, currentUser]);

  // Dynamic Colleagues Directory for Employee ESS View
  const dynamicColleagues = employees.map((emp, idx) => {
    const onLeave = leaveRequests.some(
      (l) =>
        (l.employeeId === emp.employee_code || l.employeeName === emp.name) &&
        l.status === 'approved' &&
        ((l.startDate <= todayStr && l.endDate >= todayStr) || l.appliedOn === todayStr)
    );
    const isSelf = emp.employee_code === currentUser.employeeCode || emp.name === currentUser.name;
    const status = onLeave ? 'On Leave' : idx % 7 === 5 ? 'Work From Home' : 'In Office';
    return {
      id: emp.id,
      name: isSelf ? `${emp.name} (You)` : emp.name,
      rawName: emp.name,
      employeeCode: emp.employee_code,
      designation: emp.designation,
      department: emp.department,
      email: emp.email,
      phone: emp.phone || '+91 98765 43210',
      location: `${emp.branch || 'Head Office'}${emp.branch === 'Head Office' ? ' (Floor 2)' : ' Branch'}`,
      avatar: emp.avatar,
      status,
      isSelf,
    };
  });

  const uniqueDepts = Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();

  const myDeptCount = dynamicColleagues.filter(
    (c) => normalizeDeptName(c.department) === normalizeDeptName(currentUser.department)
  ).length;

  const filteredColleagues = dynamicColleagues.filter((c) => {
    if (colleagueScope === 'my_department' && currentUser.department) {
      if (normalizeDeptName(c.department) !== normalizeDeptName(currentUser.department)) {
        return false;
      }
    }
    const s = dirSearch.toLowerCase().trim();
    const matchesSearch =
      !s ||
      c.name.toLowerCase().includes(s) ||
      c.designation.toLowerCase().includes(s) ||
      c.email.toLowerCase().includes(s) ||
      c.phone.toLowerCase().includes(s) ||
      c.department.toLowerCase().includes(s) ||
      c.employeeCode.toLowerCase().includes(s);
    const matchesDept = dirDept === 'all' || normalizeDeptName(c.department) === normalizeDeptName(dirDept);
    return matchesSearch && matchesDept;
  });

  const formatTimer = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes
      .toString()
      .padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12 px-2 sm:px-4">
      {/* ======================================================== */}
      {/* 0. HEADER: TITLE & TOP ACTIONS                           */}
      {/* ======================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 text-balance">
              Employee Portal
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 tabular-nums">
              {isCheckedIn ? 'Clocked In' : 'Active Staff'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 text-pretty leading-relaxed">
            Personal dashboard, attendance clocking, leave requests and statutory payslips
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setIsMasterModalOpen(true)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/60 transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <IdCard className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>Master Profile</span>
          </button>
          <button
            onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Apply Leave</span>
          </button>
        </div>
      </div>

      {/* 1. Employee Welcome & Quick Status Banner */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-14 h-14 rounded-full object-cover ring-2 ring-slate-200 dark:ring-zinc-700"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100 tracking-tight text-balance">{currentUser.name}</h2>
              <span className="text-[10px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 tracking-wider uppercase">
                {currentUser.employeeCode}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium mt-0.5 tracking-normal">
              {currentUser.designation} • {currentUser.department}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400 mt-1.5">
              <span>Manager: <strong className="text-slate-800 dark:text-zinc-200 font-medium">{currentUser.reportingManager || 'Management'}</strong></span>
              <span>•</span>
              <span>Shift: <strong className="text-slate-800 dark:text-zinc-200 font-medium">{(currentUser.shift || attMetrics.shift || '09:30 AM – 06:30 PM').replace('-', '–')}</strong></span>
              <span>•</span>
              <span>Branch: <strong className="text-slate-800 dark:text-zinc-200 font-medium">{currentUser.branch || 'Head Office'}</strong></span>
            </div>
          </div>
        </div>

        {/* Live Attendance Action Box */}
        <div className="bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/80 p-3.5 rounded-xl flex items-center gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[10px] font-semibold text-slate-400 dark:text-zinc-400 uppercase tracking-wider">
                Working Session
              </p>
              {statsLoading && (
                <RefreshCw className="w-3 h-3 animate-spin text-slate-400" />
              )}
            </div>
            <p className="text-lg font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight mt-0.5">
              {isCheckedIn ? formatTimer(workingSeconds) : 'Clocked Out'}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
              {isCheckedIn ? `● Geofence: ${currentUser.branch || 'Corporate Office'}` : 'Shift not started'}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => fetchDashboardData()}
              disabled={statsLoading}
              title="Refresh all dynamic employee metrics"
              className="p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleToggleCheckIn}
              className={`px-4 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${
                isCheckedIn
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white'
              }`}
            >
              {isCheckedIn ? 'Clock Out' : 'Clock In'}
            </button>
          </div>
        </div>
      </div>

      {/* 1.5 CMK Master Profile & Compliance Dossier Banner */}
      <div className="bg-zinc-950 dark:bg-zinc-900 rounded-xl border border-zinc-800 p-5 text-white shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-zinc-800 text-zinc-200 border border-zinc-700">
                <IdCard className="w-3.5 h-3.5 text-zinc-400" />
                Employee Master Dossier
              </span>
              <span className="text-[11px] text-zinc-400">
                CMK 8-Section Specification
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                  (masterData?.verificationStatus || 'pending') === 'verified'
                    ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/60'
                    : (masterData?.verificationStatus || 'pending') === 'in_review'
                    ? 'bg-blue-950/60 text-blue-400 border border-blue-800/60'
                    : 'bg-amber-950/60 text-amber-400 border border-amber-800/60'
                }`}
              >
                {(masterData?.verificationStatus || 'pending') === 'verified'
                  ? '✓ Verified by HR'
                  : (masterData?.verificationStatus || 'pending') === 'in_review'
                  ? 'In Review'
                  : 'Pending Verification'}
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2 text-balance">
                <span>Personal Master Profile & Statutory Compliance</span>
                <span className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                  ({masterData?.completionPercentage ?? 85}% Complete)
                </span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed text-pretty">
                Review and update your official record across all 8 sections: Identity, Addresses, Emergency Contacts, Employment, Hierarchy, Documents, Education, and Experience.
              </p>
            </div>

            {/* Checklist tags */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {(masterData?.pendingItems && masterData.pendingItems.length > 0) ? (
                <>
                  <span className="text-[11px] font-medium text-amber-300 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    Missing items:
                  </span>
                  {masterData.pendingItems.slice(0, 3).map((item, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-medium bg-amber-950/40 text-amber-300 border border-amber-800/50 px-2 py-0.5 rounded tracking-wide"
                    >
                      ! {item.split('(')[0]}
                    </span>
                  ))}
                  {masterData.pendingItems.length > 3 && (
                    <span className="text-[10px] text-zinc-400 font-mono tabular-nums">
                      +{masterData.pendingItems.length - 3} more
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  All 8 master sections are compliant and submitted.
                </span>
              )}
            </div>
          </div>

          <div className="shrink-0">
            <button
              onClick={() => setIsMasterModalOpen(true)}
              className="px-4 py-2 rounded-lg font-semibold text-xs flex items-center justify-center gap-2 bg-white text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Edit Master Details (8 Sections)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1.8 Daily Activity Report (DAR) 24-Hour Cutoff Tracker Banner */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-4 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300 shrink-0">
              <FileText className="w-4 h-4" />
            </div>

            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 tracking-tight">
                  Daily Activity Report (DAR)
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                    myTodayDAR
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40'
                  }`}
                >
                  {myTodayDAR ? '✓ Submitted Today' : '● Pending Submission'}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-zinc-500">
                  Cutoff: 11:59 PM (24h Window)
                </span>
              </div>

              {myTodayDAR ? (
                <div className="text-xs text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    Logged Hours:{' '}
                    <strong className="text-slate-800 dark:text-zinc-200 font-mono tabular-nums">
                      {myTodayDAR.totalHoursWorked}h
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Tasks Completed:{' '}
                    <strong className="text-slate-800 dark:text-zinc-200 font-medium tabular-nums">
                      {myTodayDAR.tasksCompleted?.length || 0} items
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Submitted At:{' '}
                    <strong className="text-slate-800 dark:text-zinc-200 font-mono tabular-nums">
                      {new Date(myTodayDAR.submittedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </strong>
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="leading-relaxed">
                    Upload your daily work and milestones before 11:59 PM today.
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-amber-600 dark:text-amber-400 font-semibold tabular-nums">
                    <Clock className="w-3 h-3" />
                    {darCountdown.hours.toString().padStart(2, '0')}h{' '}
                    {darCountdown.minutes.toString().padStart(2, '0')}m{' '}
                    {darCountdown.seconds.toString().padStart(2, '0')}s remaining
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="shrink-0">
            <button
              onClick={() => setActiveTab('dar')}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{myTodayDAR ? "View Today's DAR" : "Submit Today's DAR"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1.9 Upcoming Events & Celebrations Banner */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
            <PartyPopper className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-zinc-100 tracking-tight">Company Events & Celebrations Hub</h4>
              <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700">
                {companyEvents?.length || 5} Scheduled
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 text-pretty leading-relaxed">
              Holi celebrations, Annual Townhall, team birthdays, work anniversaries & recognition awards
            </p>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('upcoming_events')}
          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span>Explore Events</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
        </button>
      </div>

      {/* 2. Personal KPI Cards: Present, Late, Off Days, and Attendance-Calculated Salary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Present Days"
          value={`${attMetrics.daysPresent} Days`}
          subtitle={`${attMetrics.totalWorkingDays} working sessions logged • On-time`}
          icon={CheckCircle2}
          accentColor="brand"
        />
        <MetricCard
          title="Late Arrivals"
          value={`${attMetrics.lateDays} Days`}
          subtitle={`Shift: ${attMetrics.shiftStartTime} • Clocked in after grace period`}
          icon={Clock}
          accentColor="amber"
        />
        <MetricCard
          title="Monthly Off Days"
          value={`${attMetrics.offDays} Days Off`}
          subtitle={`${attMetrics.weeklyOffDays} Weekly Offs • ${attMetrics.leaveDays} Approved Leaves`}
          icon={Palmtree}
          accentColor="blue"
        />
        <MetricCard
          title={`${attMetrics.currentMonthName.split(' ')[0]} Net Salary`}
          value={attMetrics.salary.netSalaryFormatted}
          subtitle={`Calculated on ${attMetrics.payableDays}/30 Days • Gross ${attMetrics.salary.grossSalaryFormatted}`}
          icon={CreditCard}
          accentColor="purple"
          onClick={() => setShowSalaryBreakdownModal(true)}
        />
      </div>

      {/* 2.5 Live Attendance & Salary Accrual Section */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
                <Calculator className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    Current Month Attendance & Live Salary Accrual
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 px-2 py-0.2 rounded">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live Accrual
                  </span>
                  {statsLoading && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Syncing...
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  {attMetrics.currentMonthName} • Day {attMetrics.daysElapsed} of {attMetrics.daysInMonth} • Indian Statutory 30-Day Billing Cycle
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle Pill */}
            <div className="flex items-center bg-slate-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs">
              <button
                onClick={() => setSalaryViewMode('accrued')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors text-[11px] cursor-pointer ${
                  salaryViewMode === 'accrued'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                Live Accrued
              </button>
              <button
                onClick={() => setSalaryViewMode('projected')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors text-[11px] cursor-pointer ${
                  salaryViewMode === 'projected'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                Month Projected
              </button>
            </div>

            {/* Quick Refresh Button */}
            <button
              onClick={() => fetchDashboardData()}
              disabled={statsLoading}
              title="Refresh Live Attendance & Salary Calculations"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
            </button>

            {/* Inspect Modal Trigger */}
            <button
              onClick={() => setShowSalaryBreakdownModal(true)}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Inspect Formula →</span>
            </button>
          </div>
        </div>

        {/* 4 Attendance Pillars Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          {/* Present */}
          <div className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Present</span>
              <span className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">{attMetrics.daysPresent}</span>
                <span className="text-xs text-slate-400 dark:text-zinc-500 tabular-nums">/ 30 Days</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-1">
                Shift: {attMetrics.shiftStartTime}
              </p>
              {isCheckedIn && (
                <div className="mt-1.5 flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200/50 dark:border-emerald-800/40 w-fit">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Clocked In Now
                </div>
              )}
            </div>
          </div>

          {/* Late */}
          <div className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Late Arrivals</span>
              <span className="p-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">{attMetrics.lateDays}</span>
                <span className="text-xs text-slate-400 dark:text-zinc-500">Days</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-1">
                After grace cutoff
              </p>
              <div className="mt-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-400 tabular-nums">
                {attMetrics.lateDays > 0 ? `${attMetrics.lateDays} Late logged` : 'Zero late arrivals'}
              </div>
            </div>
          </div>

          {/* Off Days */}
          <div className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Paid Off Days</span>
              <span className="p-1 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                <Palmtree className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">{attMetrics.offDays}</span>
                <span className="text-xs text-slate-400 dark:text-zinc-500">Days</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
                {attMetrics.weeklyOffDays} Sundays + {attMetrics.leaveDays} Leaves
              </p>
              <div className="mt-1.5 text-[10px] font-medium text-blue-700 dark:text-blue-400">
                100% Paid entitlement
              </div>
            </div>
          </div>

          {/* Absent / LOP */}
          <div className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">Absent (LOP)</span>
              <span className="p-1 rounded-md bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">{attMetrics.absentDays}</span>
                <span className="text-xs text-slate-400 dark:text-zinc-500">Days</span>
              </div>
              <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1 tabular-nums font-mono">
                {attMetrics.absentDays > 0 ? `-${attMetrics.salary.lopDeductionFormatted}` : '0 LOP days'}
              </p>
              <div className="mt-1.5 text-[10px] font-medium text-rose-700 dark:text-rose-400">
                {attMetrics.absentDays > 0 ? `${attMetrics.absentDays} Unpaid LOP` : 'Full Attendance'}
              </div>
            </div>
          </div>
        </div>

        {/* Salary Calculation Bar */}
        <div className="bg-zinc-950 dark:bg-zinc-900 text-white rounded-xl p-4 border border-zinc-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-zinc-800">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                  Attendance-Based Formula
                </span>
                <span className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded font-mono tabular-nums border border-zinc-700">
                  Payable {attMetrics.payableDays} / 30 Days
                </span>
                <span className="text-[10px] bg-emerald-950/60 text-emerald-400 border border-emerald-800/60 px-2 py-0.5 rounded font-mono tabular-nums">
                  {attMetrics.attendanceRatePercent}% Eligible
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed text-pretty">
                Net Salary = (Gross Salary − LOP Deduction) − Statutory Deductions (PF + ESIC + PT + Bonus + TDS)
              </p>
            </div>

            {/* Dual Hero Stats: Live Accrued and Estimated Month-End Take-Home */}
            <div className="flex flex-wrap items-center gap-4 bg-zinc-900 dark:bg-zinc-800/60 border border-zinc-800 p-3 rounded-lg">
              <div>
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold block">
                  Live Accrued Net (Day 1-{attMetrics.daysElapsed})
                </span>
                <h4 className="text-lg font-bold text-emerald-400 font-mono tabular-nums tracking-tight mt-0.5">
                  {attMetrics.salary.liveAccruedNetFormatted}
                </h4>
                <span className="text-[10px] text-zinc-400 font-medium tabular-nums">
                  {attMetrics.salary.liveAccruedDays} active days
                </span>
              </div>

              <div className="w-px h-7 bg-zinc-800 hidden sm:block" />

              <div>
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-semibold block">
                  Projected Month-End (Net)
                </span>
                <h4 className="text-lg font-bold text-zinc-100 font-mono tabular-nums tracking-tight mt-0.5">
                  {attMetrics.salary.netSalaryFormatted}
                </h4>
                <span className="text-[10px] text-zinc-400 font-medium">
                  Credit on 30th
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 text-xs">
            <div>
              <span className="text-zinc-400 text-[10px] uppercase font-semibold tracking-wider">Monthly Gross</span>
              <p className="font-bold text-white font-mono tabular-nums mt-0.5">{attMetrics.salary.grossSalaryFormatted}</p>
              <span className="text-[10px] text-zinc-500 font-mono tabular-nums">{attMetrics.salary.dailyWageFormatted}/d</span>
            </div>
            <div>
              <span className="text-zinc-400 text-[10px] uppercase font-semibold tracking-wider">Payable Days</span>
              <p className="font-bold text-emerald-400 font-mono tabular-nums mt-0.5">{attMetrics.payableDays} / 30d</p>
              <span className="text-[10px] text-zinc-500 font-mono tabular-nums">{attMetrics.attendanceRatePercent}%</span>
            </div>
            <div>
              <span className="text-zinc-400 text-[10px] uppercase font-semibold tracking-wider">LOP Deduction</span>
              <p className="font-bold text-rose-400 font-mono tabular-nums mt-0.5">
                {attMetrics.absentDays > 0 ? `-${attMetrics.salary.lopDeductionFormatted}` : '₹0'}
              </p>
              <span className="text-[10px] text-zinc-500 tabular-nums">{attMetrics.absentDays} Unpaid</span>
            </div>
            <div>
              <span className="text-zinc-400 text-[10px] uppercase font-semibold tracking-wider">Earned Gross</span>
              <p className="font-bold text-white font-mono tabular-nums mt-0.5">
                {salaryViewMode === 'accrued'
                  ? attMetrics.salary.liveAccruedGrossFormatted
                  : attMetrics.salary.earnedGrossFormatted}
              </p>
              <span className="text-[10px] text-zinc-500">
                {salaryViewMode === 'accrued' ? 'To date' : 'Full month'}
              </span>
            </div>
            <div>
              <span className="text-zinc-400 text-[10px] uppercase font-semibold tracking-wider">Deductions</span>
              <p className="font-bold text-amber-400 font-mono tabular-nums mt-0.5">-{attMetrics.salary.totalDeductionsFormatted}</p>
              <span className="text-[10px] text-zinc-500">PF, PT, ESIC, Tax</span>
            </div>
            <div>
              <span className="text-zinc-400 text-[10px] uppercase font-semibold tracking-wider">In-Hand Salary</span>
              <p className="font-bold text-zinc-100 font-mono tabular-nums mt-0.5">
                {salaryViewMode === 'accrued'
                  ? attMetrics.salary.liveAccruedNetFormatted
                  : attMetrics.salary.netSalaryFormatted}
              </p>
              <span className="text-[10px] text-emerald-400 truncate block">
                {attMetrics.salary.bankName || 'Salary Bank'}
              </span>
            </div>
          </div>
        </div>

        {/* Expandable Current Month Daily Attendance Sheet Accordion */}
        <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowAttendanceSheet((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {showAttendanceSheet ? 'Hide' : 'View'} Current Month Daily Attendance Sheet ({attMetrics.attendanceLogs.length} Records)
              </span>
              {showAttendanceSheet ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <span className="text-[11px] text-slate-500 dark:text-zinc-400">
              Shift: <strong className="text-slate-800 dark:text-zinc-200 font-medium">{attMetrics.shift}</strong>
            </span>
          </div>

          {showAttendanceSheet && (
            <div className="bg-slate-50/70 dark:bg-zinc-800/40 rounded-lg border border-slate-200/80 dark:border-zinc-800 p-3 overflow-x-auto">
              {attMetrics.attendanceLogs.length === 0 ? (
                <div className="text-center py-6 text-slate-400 dark:text-zinc-500 text-xs">
                  No punch records logged yet for {attMetrics.currentMonthName}. Use the "Clock In" button above to start your shift session.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 font-medium uppercase text-[10px] tracking-wider">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Punch In</th>
                      <th className="py-2 px-3">Punch Out</th>
                      <th className="py-2 px-3">Hours</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {attMetrics.attendanceLogs.map((log: any, idx: number) => {
                      const isPresent = log.status === 'present';
                      const isLate = log.status === 'late';
                      const isAbsent = log.status === 'absent';
                      return (
                        <tr key={log.id || idx} className="hover:bg-white/60 dark:hover:bg-zinc-800/50 transition-colors">
                          <td className="py-2 px-3 font-mono tabular-nums font-medium text-slate-700 dark:text-zinc-300">{log.date}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-slate-600 dark:text-zinc-400">{log.punchIn || '--:--'}</td>
                          <td className="py-2 px-3 font-mono tabular-nums text-slate-600 dark:text-zinc-400">{log.punchOut || '--:--'}</td>
                          <td className="py-2 px-3 font-mono tabular-nums font-medium text-slate-700 dark:text-zinc-300">{log.workingHours || '--'}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded capitalize tracking-wide ${
                                isPresent
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : isLate
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                  : isAbsent
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-500 dark:text-zinc-400 text-[11px]">{log.location || 'Head Office'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Itemized Salary & Attendance Calculation Breakdown Modal */}
      {showSalaryBreakdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl max-w-2xl w-full p-6 relative max-h-[90vh] overflow-y-auto text-slate-900 dark:text-zinc-100">
            <button
              onClick={() => setShowSalaryBreakdownModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-2xl bg-[var(--accent-light)] border border-[var(--accent-muted)] flex items-center justify-center text-[var(--accent)] shrink-0">
                <Calculator className="w-5 h-5 text-[var(--accent)]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-zinc-100 tracking-tight">Attendance-Based Salary Breakdown</h3>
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

              {/* Deductions Table */}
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
              <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
                <div className="space-y-1 w-full sm:w-auto">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="text-slate-400 text-[10px] font-semibold uppercase tracking-wider block">
                        Live Accrued (To Date)
                      </span>
                      <p className="text-xl font-bold text-emerald-400 font-mono tabular-nums tracking-tight mt-0.5">
                        {attMetrics.salary.liveAccruedNetFormatted}
                      </p>
                    </div>
                    <div className="w-px h-8 bg-slate-700" />
                    <div>
                      <span className="text-slate-400 text-[10px] font-semibold uppercase tracking-wider block">
                        Month-End Projected
                      </span>
                      <p className="text-xl font-bold text-sky-400 font-mono tabular-nums tracking-tight mt-0.5">
                        {attMetrics.salary.netSalaryFormatted}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Direct Credit to {currentUser.name}'s {attMetrics.salary.bankName || 'Salary'} Account {attMetrics.salary.accountNumber ? `(${attMetrics.salary.accountNumber})` : ''}
                  </p>
                </div>
                <button
                  onClick={() => setShowSalaryBreakdownModal(false)}
                  className="px-5 py-2 rounded-full font-bold text-xs transition-colors hover:opacity-90 w-full sm:w-auto cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. COMPANY-WIDE COLLEAGUES & EMPLOYEE DIRECTORY */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
                <Users className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {colleagueScope === 'my_department' ? 'My Department Colleagues' : 'Company Colleagues & Directory'}
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 px-2 py-0.5 rounded">
                  {filteredColleagues.length} Teammates
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              {colleagueScope === 'my_department'
                ? `Direct teammates in ${currentUser.department || 'your department'} • Check in-office status and desk contacts`
                : 'Browse colleagues across all 107 enterprise personnel and company branches'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Switcher: My Department vs All Colleagues */}
            <div className="flex items-center bg-slate-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs">
              <button
                type="button"
                onClick={() => {
                  setColleagueScope('my_department');
                  setDirDept('all');
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  colleagueScope === 'my_department'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                My Department ({myDeptCount})
              </button>
              <button
                type="button"
                onClick={() => setColleagueScope('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  colleagueScope === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                All Company ({dynamicColleagues.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('hierarchy')}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 text-xs font-medium transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
              title="View your reporting chain and team hierarchy"
            >
              <GitFork className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
              <span>Team Hierarchy Tree ↗</span>
            </button>

            <div className="relative w-48 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, code, role..."
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="w-full bg-slate-50 dark:bg-zinc-800 text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 focus:border-zinc-900 dark:focus:border-zinc-100 text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 outline-none"
              />
            </div>

            {colleagueScope === 'all' && (
              <select
                value={dirDept}
                onChange={(e) => setDirDept(e.target.value)}
                className="bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs px-2.5 py-1.5 rounded-lg text-slate-700 dark:text-zinc-300 outline-none"
              >
                <option value="all">All Departments</option>
                {uniqueDepts.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Directory Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredColleagues.map((colleague) => (
            <div
              key={colleague.id}
              className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between hover:bg-slate-100/60 dark:hover:bg-zinc-800/70 transition-all"
            >
              <div className="flex items-start gap-3">
                <img
                  src={colleague.avatar}
                  alt={colleague.name}
                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-zinc-700"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">{colleague.name}</h4>
                    <span
                      className={`text-[9px] font-medium px-2 py-0.5 rounded capitalize ${
                        colleague.status === 'In Office'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                          : colleague.status === 'Work From Home'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                      }`}
                    >
                      {colleague.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                    {colleague.designation}
                  </p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono">
                    {colleague.employeeCode} • {colleague.department}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-zinc-800 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{colleague.email}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{colleague.location}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => showToast(`Initiating direct chat message with ${colleague.name}`)}
                  className="flex-1 py-1 px-2.5 rounded-lg bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-medium text-[11px] border border-slate-200 dark:border-zinc-700 text-center transition-colors cursor-pointer"
                >
                  Message
                </button>
                <button
                  onClick={() => showToast(`Dialing corporate extension for ${colleague.name}`)}
                  className="py-1 px-2.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-medium text-[11px] text-center transition-colors cursor-pointer"
                >
                  Call
                </button>
              </div>
            </div>
          ))}

          {filteredColleagues.length === 0 && (
            <div className="col-span-full py-12 text-center text-xs text-slate-400 bg-slate-50 dark:bg-zinc-800/30 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
              <Users className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
              <p className="font-semibold text-slate-600 dark:text-zinc-300">No colleagues match your search.</p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                Try searching by partial name or employee code, or switch to All Company.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 4. Personal To-Do List & Sprint Deliverables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* Tab Switcher: Personal To-Do vs Sprint Deliverables */}
          <div className="flex items-center justify-between bg-slate-100 dark:bg-zinc-800 p-1 rounded-lg border border-slate-200 dark:border-zinc-700">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTaskTab('personal_todos')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${
                  taskTab === 'personal_todos'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>My Personal To-Do List</span>
                {personalTodos.filter((t) => !t.completed).length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-[9px] font-bold flex items-center justify-center">
                    {personalTodos.filter((t) => !t.completed).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setTaskTab('sprint_tasks')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${
                  taskTab === 'sprint_tasks'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xs font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <span>Sprint Deliverables</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-zinc-700 font-mono font-medium text-slate-700 dark:text-zinc-300">
                  {myTasks.length}
                </span>
              </button>
            </div>

            {taskTab === 'sprint_tasks' && currentUser.role !== 'employee' && (
              <button
                onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                className="px-3 py-1.5 rounded-lg text-white font-medium text-xs flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Task</span>
              </button>
            )}
          </div>

          {taskTab === 'personal_todos' ? (
            <PersonalTodoList />
          ) : (
            /* Sprint Task Board */
            <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">My Sprint Deliverables</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">Active sprint checklist and project deliverables</p>
                </div>
                {currentUser.role !== 'employee' && (
                  <button
                    onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                    className="px-3 py-1.5 rounded-lg text-white font-medium text-xs flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Task</span>
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {myTasks.length > 0 ? (
                  myTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 space-y-2.5 hover:bg-slate-100/60 dark:hover:bg-zinc-800/70 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">{task.title}</h4>
                            <span
                              className={`text-[9px] font-semibold uppercase px-2 py-0.2 rounded ${
                                task.priority === 'urgent'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/40'
                                  : task.priority === 'high'
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40'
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
                        <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 shrink-0 bg-white dark:bg-zinc-800 px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-700">
                          Due: {task.dueDate}
                        </span>
                      </div>

                      {/* Subtask Checkboxes */}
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
                                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-zinc-700 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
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
                  <div className="text-center py-8 text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-800/30 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
                    <CheckSquare className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
                    <p className="font-semibold text-slate-600 dark:text-zinc-300 text-xs">No active sprint deliverables assigned</p>
                    <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                      {currentUser.role !== 'employee'
                        ? 'Click "+ New Task" above to log deliverables or create a task checklist.'
                        : 'Sprint deliverables assigned to you by leadership will appear here.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Company Assets Assigned to Me */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
                  <Laptop className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">My Allocated Hardware</h3>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 px-2 py-0.5 rounded">
                {myAssets.length} Devices
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-4">
              Corporate equipment currently in your custody
            </p>

            <div className="space-y-2.5">
              {myAssets.length > 0 ? (
                myAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="p-3 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 space-y-1 text-xs"
                  >
                    <div className="flex justify-between items-center">
                      <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate">{asset.name}</p>
                      <span className="text-[10px] font-semibold px-2 py-0.2 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">Active</span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                      Tag: {asset.assetCode} • S/N: {asset.serialNumber}
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                      Handover: {asset.assignedDate || 'Issued'} • Warranty: {asset.warrantyExpiry || 'Corporate Lifetime'}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-800/30 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
                  <Laptop className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
                  <p className="font-semibold text-slate-600 dark:text-zinc-300 text-xs">No corporate hardware allocated</p>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">IT equipment (laptops, monitors, SIMs) allocated to you will appear here.</p>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400 mt-4">
            <p className="font-medium text-slate-900 dark:text-zinc-200">Need Hardware Service?</p>
            <p className="text-[11px] mt-0.5">Contact IT Helpdesk or raise an asset repair ticket.</p>
          </div>
        </div>
      </div>

      {/* 5. My Leave Applications & Two-Stage Approval Pipeline */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">My Leave Applications & Accrual</h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 px-2 py-0.2 rounded">
                  +{primaryLeaveBalance.monthlyAccrual || 1.5} Days/Mo Accrual
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Unused quota rolls over monthly • Approval: Reporting Manager → HR Authorization
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('leaves')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              View Full Leave Matrix →
            </button>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white font-medium text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>+ Apply Leave</span>
            </button>
          </div>
        </div>

        {/* Direct Reports Pending Review Banner */}
        {directReportsPendingLeaves.length > 0 && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Users className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  {directReportsPendingLeaves.length} Leave Application{directReportsPendingLeaves.length > 1 ? 's' : ''} Awaiting Your Stage 1 Approval
                </p>
                <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80">
                  Team members reporting to you have submitted leaves that require your approval before forwarding to HR.
                </p>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('leaves')}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors cursor-pointer shadow-xs"
            >
              Review & Forward →
            </button>
          </div>
        )}

        {/* Dynamic Leave Balance KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800">
          <div>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Annual Quota</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">{primaryLeaveBalance.allocated || 18}</span>
              <span className="text-[10px] text-slate-400 dark:text-zinc-500">Days / Yr</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Accrued YTD</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-bold text-sky-600 dark:text-sky-400 font-mono tabular-nums">
                {primaryLeaveBalance.accruedYTD || Math.round((new Date().getMonth() + 1) * 1.5 * 10) / 10}
              </span>
              <span className="text-[10px] text-sky-600 dark:text-sky-400">Days</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Approved Used</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums">{primaryLeaveBalance.used || 0}</span>
              <span className="text-[10px] text-amber-600 dark:text-amber-400">Days</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 uppercase tracking-wider">Available Balance</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">{totalAvailableLeaves}</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Days Available</span>
            </div>
          </div>
        </div>

        {myLeaves.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 uppercase text-[10px] font-medium tracking-wider">
                  <th className="py-2.5 px-3">Leave Type</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Days</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Stage 1 (Reporting Mgr)</th>
                  <th className="py-2.5 px-3">Stage 2 (HR)</th>
                  <th className="py-2.5 px-3 text-right">Overall Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {myLeaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-zinc-100">{leave.type}</td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-zinc-400">{leave.startDate} to {leave.endDate}</td>
                    <td className="py-3 px-3 font-semibold font-mono text-slate-900 dark:text-zinc-100">{leave.days} d</td>
                    <td className="py-3 px-3 text-slate-500 dark:text-zinc-400 italic max-w-xs truncate">"{leave.reason}"</td>
                    <td className="py-3 px-3">
                      {leave.status === 'approved' || leave.status === 'pending_hr' || leave.managerApprovalStatus === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/40">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Approved
                        </span>
                      ) : leave.status === 'rejected' && leave.managerApprovalStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/60 dark:border-rose-800/40">
                          <XCircle className="w-3 h-3 text-rose-600" /> Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200/60 dark:border-amber-800/40">
                          <Clock className="w-3 h-3 text-amber-600" /> In Review
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {leave.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/40">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" /> Authorized
                        </span>
                      ) : leave.status === 'pending_hr' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded border border-sky-200/60 dark:border-sky-800/40">
                          <Clock className="w-3 h-3 text-sky-600" /> Pending Sign-off
                        </span>
                      ) : leave.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/60 dark:border-rose-800/40">
                          <XCircle className="w-3 h-3 text-rose-600" /> Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
                          Waiting for Mgr
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex flex-col items-end">
                        <span
                          className={`inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded uppercase ${
                            leave.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : leave.status === 'pending_hr'
                              ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                              : leave.status === 'pending_manager' || leave.status === 'pending'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          }`}
                        >
                          {leave.status === 'pending_manager'
                            ? 'PENDING MGR'
                            : leave.status === 'pending_hr'
                            ? 'PENDING HR'
                            : leave.status.toUpperCase()}
                        </span>
                        {leave.status === 'rejected' && leave.rejectionReason && (
                          <div
                            className="mt-1.5 flex items-start gap-1 text-[10px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/80 dark:border-rose-800/60 max-w-[220px] text-left"
                            title={`Rejection Remarks: ${leave.rejectionReason}`}
                          >
                            <span className="font-semibold shrink-0 text-rose-800 dark:text-rose-200">Remarks:</span>
                            <span className="truncate italic">{leave.rejectionReason}</span>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/30 border border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-slate-400" />
              <p>
                You have not submitted any active leave applications yet. Your balance is accumulating 1.5 days every month.
              </p>
            </div>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="font-medium text-slate-900 dark:text-zinc-100 hover:underline cursor-pointer"
            >
              Apply now →
            </button>
          </div>
        )}
      </div>

      {/* 6. Expense Claims & Recent Attendance Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Recent History Table */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">My Recent Punch History</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Last 5 recorded check-ins and regularization status</p>
              </div>
            </div>
            {personalRecentPunchLogs.length > 0 && (
              <button
                onClick={() => {
                  const irregularRecord = personalRecentPunchLogs.find(
                    (r: any) => r.status === 'late' || r.status === 'absent'
                  ) || personalRecentPunchLogs[0];
                  setModalState((prev) => ({ ...prev, regularize: irregularRecord as any }));
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-medium text-xs transition-colors cursor-pointer"
              >
                Request Regularization
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            {personalRecentPunchLogs.length > 0 ? (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400 uppercase text-[10px] font-medium tracking-wider">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Clock In</th>
                    <th className="py-2.5 px-3">Clock Out</th>
                    <th className="py-2.5 px-3">Hours</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Regularization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {personalRecentPunchLogs.map((rec: any, idx: number) => (
                    <tr key={rec.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-3 font-medium text-slate-900 dark:text-zinc-100">{rec.date}</td>
                      <td className="py-3 px-3 font-mono font-medium text-slate-900 dark:text-zinc-100">{rec.punchIn || '--:--'}</td>
                      <td className="py-3 px-3 font-mono text-slate-500 dark:text-zinc-400">{rec.punchOut || '--:--'}</td>
                      <td className="py-3 px-3 font-mono font-medium text-slate-900 dark:text-zinc-100">{rec.workingHours || '--'}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center text-[10px] font-medium px-2 py-0.2 rounded uppercase ${
                            rec.status === 'present'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : rec.status === 'late'
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          }`}
                        >
                          {String(rec.status).toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {rec.regularizationStatus === 'pending' ? (
                          <span className="inline-flex items-center text-[10px] font-medium px-2 py-0.2 rounded bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                            Pending Review
                          </span>
                        ) : rec.regularizationStatus === 'approved' ? (
                          <span className="inline-flex items-center text-[10px] font-medium px-2 py-0.2 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                            Regularized
                          </span>
                        ) : rec.status === 'absent' || rec.status === 'late' ? (
                          <button
                            onClick={() => setModalState((prev) => ({ ...prev, regularize: rec }))}
                            className="text-slate-900 dark:text-zinc-100 hover:underline font-medium text-[11px] cursor-pointer"
                          >
                            Fix Punch
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-zinc-500 text-[11px]">Valid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-8 text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-800/30 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
                <Clock className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
                <p className="font-semibold text-slate-600 dark:text-zinc-300 text-xs">No check-in logs recorded yet this month</p>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">Use the "Clock In" button above to start your daily working session.</p>
              </div>
            )}
          </div>
        </div>

        {/* My Expense Claims Tracker */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
                  <Receipt className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">My Expenses</h3>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
                className="px-3 py-1.5 rounded-lg text-white font-medium text-xs bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white cursor-pointer transition-colors shadow-2xs"
              >
                + Claim
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mb-4">
              Track business reimbursements and settlements
            </p>

            <div className="space-y-2.5">
              {myExpenses.length > 0 ? (
                myExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-3 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 hover:bg-slate-100/60 dark:hover:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-800 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {/* Attached Proof Thumbnail or Icon */}
                      {exp.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setSelectedExpenseProof(exp)}
                          className="relative w-10 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-zinc-700 shrink-0 group/thumb cursor-pointer bg-white dark:bg-zinc-800"
                          title="Click to view attached proof document"
                        >
                          <img
                            src={exp.receiptUrl}
                            alt="Receipt proof"
                            className="w-full h-full object-cover transition-transform group-hover/thumb:scale-110"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Eye className="w-3.5 h-3.5" />
                          </div>
                        </button>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-400 dark:text-zinc-500 shrink-0">
                          <Receipt className="w-4 h-4" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate">{exp.title}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-slate-500 dark:text-zinc-400">{exp.category} • {exp.date}</span>
                          {exp.receiptUrl ? (
                            <button
                              type="button"
                              onClick={() => setSelectedExpenseProof(exp)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/60 dark:border-emerald-800/40 px-2 py-0.2 rounded transition-colors cursor-pointer"
                            >
                              <Paperclip className="w-2.5 h-2.5" />
                              <span>View Proof</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-zinc-800 px-2 py-0.2 rounded">
                              No proof attached
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center">
                      <p className="font-bold text-slate-900 dark:text-zinc-100 font-mono">₹{Number(exp.amount).toLocaleString('en-IN')}</p>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.2 rounded uppercase mt-0.5 ${
                          exp.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : exp.status === 'approved'
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {String(exp.status).toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-zinc-800/30 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800">
                  <Receipt className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
                  <p className="font-semibold text-slate-600 dark:text-zinc-300 text-xs">No expense claims submitted</p>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">Click "+ Claim" above to submit travel, food or utility vouchers.</p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3.5 border-t border-slate-200/80 dark:border-zinc-800 text-xs text-slate-500 dark:text-zinc-400 flex justify-between items-center">
            <span>Total Claimed This Month:</span>
            <span className="font-bold text-slate-900 dark:text-zinc-100 font-mono">₹{totalExpensesClaimed.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* 6.5 Company Loan & Advances (Employee View - HR Administered) */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Company Loans & Advances</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 px-2 py-0.2 rounded">
                  HR Administered
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Corporate loan facility & monthly salary deduction records
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 px-3 py-1.5 rounded-lg font-medium">
            <Info className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
            <span>Direct application disabled. Loans are issued & deduction configured exclusively by HR.</span>
          </div>
        </div>

        {myLoans.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myLoans.map((loan) => {
              const paidAmount = Math.max(0, Number(loan.amount || 0) - Number(loan.remainingAmount || 0));
              const progressPct = Number(loan.amount) > 0 ? Math.min(100, Math.round((paidAmount / Number(loan.amount)) * 100)) : 0;

              return (
                <div key={loan.id} className="p-4 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100 uppercase tracking-wider">
                        {loan.loanType ? loan.loanType.replace('_', ' ') : 'Company Loan'}
                      </span>
                      <span className={`text-[10px] font-medium px-2 py-0.2 rounded uppercase ${
                        loan.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : loan.status === 'completed'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}>
                        {loan.status || 'Active'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 my-3 p-3 bg-white dark:bg-zinc-800 rounded-lg border border-slate-200/80 dark:border-zinc-700">
                      <div>
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500 block font-medium">Total Sanctioned</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">
                          ₹{Number(loan.amount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-600 dark:text-zinc-400 block font-medium">Monthly Deduction (EMI)</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">
                          ₹{Number(loan.monthlyEmi || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500 block font-medium">Remaining Principal</span>
                        <span className="text-xs font-bold text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                          ₹{Number(loan.remainingAmount ?? loan.amount ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500 block font-medium">Tenure</span>
                        <span className="text-xs font-medium text-slate-700 dark:text-zinc-300 font-mono tabular-nums">
                          {loan.tenureMonths || 12} Months
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-500 dark:text-zinc-400 font-medium">
                        <span>Repayment Progress</span>
                        <span className="tabular-nums font-mono">{progressPct}% ({paidAmount > 0 ? `₹${paidAmount.toLocaleString('en-IN')} repaid` : 'Started'})</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                        <div className="h-full bg-zinc-900 dark:bg-zinc-100 rounded-full transition-all duration-500" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] text-slate-500 dark:text-zinc-400 pt-2 border-t border-slate-200/80 dark:border-zinc-800">
                    Monthly EMI is deducted automatically from your certified salary slip by HR.
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/30 border border-slate-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-200/60 dark:bg-zinc-700 flex items-center justify-center text-slate-500 dark:text-zinc-300">
                <Coins className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-semibold text-slate-900 dark:text-zinc-100 block">No Active Loans or Salary Advances</span>
                <span className="text-slate-500 dark:text-zinc-400 text-[11px]">
                  You currently have no active company loan deductions. Loans are granted and administered solely by HR.
                </span>
              </div>
            </div>
            <span className="text-[10px] font-medium text-slate-400 dark:text-zinc-400 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-2.5 py-1 rounded-md whitespace-nowrap self-start sm:self-auto">
              Self-Apply Disabled
            </span>
          </div>
        )}
      </div>

      {/* 7. Recent Certified Payslips & Salary Statements */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-slate-700 dark:text-zinc-300">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">My Certified Payslips & Salary Slips</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 px-2 py-0.2 rounded">
                  Digitally Verified
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Official monthly salary slips with statutory PF, ESIC & tax breakdowns
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSalaryBreakdownModal(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              View Current Month Accrual Formula →
            </button>
          </div>
        </div>

        {myPayslips.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {myPayslips.map((slip: any) => (
              <div
                key={slip.id}
                className="p-4 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-100/60 dark:hover:bg-zinc-800/70 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">{slip.month} {slip.year}</span>
                    <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 px-2 py-0.2 rounded">
                      Disbursed
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mb-2">
                    <span className="text-lg font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
                      ₹{Number(slip.netSalary).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-zinc-400">Net Pay</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 space-y-0.5 pt-2 border-t border-slate-200/80 dark:border-zinc-800">
                    <div className="flex justify-between">
                      <span>Gross Earnings:</span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-zinc-300">₹{Number(slip.grossSalary).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Deductions:</span>
                      <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">-₹{Number(slip.totalDeductions || (slip.grossSalary - slip.netSalary)).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payable Days:</span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-zinc-300">{slip.payableDays || slip.workingDays || 30} Days</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-zinc-800 flex items-center gap-2">
                  <button
                    onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-medium text-xs border border-slate-200 dark:border-zinc-700 text-center transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span>View Slip</span>
                  </button>
                  <button
                    onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-xs transition-colors flex items-center justify-center cursor-pointer shadow-2xs"
                    title="Download Payslip PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/30 border border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
            <span>Current month ({attMetrics.currentMonthName}) certified payslip will be generated and credited on the 30th.</span>
            <button
              onClick={() => setShowSalaryBreakdownModal(true)}
              className="font-medium text-slate-900 dark:text-zinc-100 hover:underline cursor-pointer"
            >
              Inspect Live Accrual →
            </button>
          </div>
        )}
      </div>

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
