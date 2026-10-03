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
  getBackendMediaUrl,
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
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Employee Welcome & Quick Status Banner */}
      <div className="bg-white rounded-3xl border border-border p-6 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="flex items-center gap-4 z-10">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-16 h-16 rounded-3xl object-cover ring-4 ring-slate-100 border border-slate-200"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-primaryText">{currentUser.name}</h2>
              <Badge variant="purple" className="text-[11px] font-mono">{currentUser.employeeCode}</Badge>
            </div>
            <p className="text-xs text-secondaryText font-medium mt-0.5">
              {currentUser.designation} • {currentUser.department}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2">
              <span>Manager: <strong className="text-primaryText">{currentUser.reportingManager || 'Management'}</strong></span>
              <span>•</span>
              <span>Shift: <strong className="text-primaryText">{currentUser.shift || attMetrics.shift || '09:30 AM - 06:30 PM'}</strong></span>
              <span>•</span>
              <span>Branch: <strong className="text-primaryText">{currentUser.branch || 'Head Office'}</strong></span>
            </div>
          </div>
        </div>

        {/* Live Attendance Action Box */}
        <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-center gap-4 z-10">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">
                Today's Working Session
              </p>
              {statsLoading && (
                <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
              )}
            </div>
            <p className="text-xl font-bold text-primaryText font-mono mt-0.5">
              {isCheckedIn ? formatTimer(workingSeconds) : 'Clocked Out'}
            </p>
            <p className="text-[11px] text-brandGreen-600 font-medium">
              {isCheckedIn ? `● Geofence Verified: ${currentUser.branch || 'Corporate Office'}` : 'Ready to begin shift'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchDashboardData()}
              disabled={statsLoading}
              title="Refresh all dynamic employee metrics"
              className="p-2 rounded-full border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin text-[var(--accent)]' : ''}`} />
            </button>
            <button
              onClick={handleToggleCheckIn}
              className="px-4 py-2 rounded-full font-black text-xs transition-all shadow-xs cursor-pointer"
              style={
                isCheckedIn
                  ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                  : { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
              }
            >
              {isCheckedIn ? 'Clock Out' : 'Clock In'}
            </button>
          </div>
        </div>
      </div>

      {/* 1.5 CMK Master Profile & Compliance Dossier Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-[#18191E] to-slate-900 rounded-3xl border border-slate-200/10 dark:border-white/10 p-6 text-white shadow-soft relative overflow-hidden">
        {/* Glow orb */}
        <div
          className="absolute -right-16 -top-16 w-64 h-64 rounded-full pointer-events-none opacity-20 blur-3xl"
          style={{ backgroundColor: 'var(--accent, #A3E635)' }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-white/10 text-white border border-white/15">
                <IdCard className="w-3.5 h-3.5 text-[var(--accent, #A3E635)]" />
                Employee Master Dossier
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                CMK 8-Section Master Specification
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  (masterData?.verificationStatus || 'pending') === 'verified'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : (masterData?.verificationStatus || 'pending') === 'in_review'
                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {(masterData?.verificationStatus || 'pending') === 'verified'
                  ? '✓ Verified by HR'
                  : (masterData?.verificationStatus || 'pending') === 'in_review'
                  ? 'In Review Queue'
                  : 'Pending Verification'}
              </span>
            </div>

            <div>
              <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
                <span>Personal Master Profile & Statutory Compliance</span>
                <span className="text-xs font-bold text-[var(--accent, #A3E635)]">
                  ({masterData?.completionPercentage ?? 85}% Complete)
                </span>
              </h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                You can review and update your official master record across all 8 sections: Identity & Basic Info,
                Permanent/Current Addresses, Emergency Contacts (up to 2), Employment Details, Organizational
                Hierarchy, Joining Documents, Education & Certifications, and Previous Experience.
              </p>
            </div>

            {/* Checklist tags */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {(masterData?.pendingItems && masterData.pendingItems.length > 0) ? (
                <>
                  <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    Missing items:
                  </span>
                  {masterData.pendingItems.slice(0, 3).map((item, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-bold bg-amber-400/10 text-amber-300 border border-amber-400/20 px-2 py-0.5 rounded-md"
                    >
                      ! {item.split('(')[0]}
                    </span>
                  ))}
                  {masterData.pendingItems.length > 3 && (
                    <span className="text-[10px] font-bold text-slate-400">
                      +{masterData.pendingItems.length - 3} more
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  All 8 master sections are compliant and submitted.
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              onClick={() => setIsMasterModalOpen(true)}
              className="px-5 py-3 rounded-2xl font-black text-xs flex items-center justify-center gap-2 shadow-lg hover:scale-105 transition-all cursor-pointer"
              style={{ backgroundColor: 'var(--accent, #A3E635)', color: '#111214' }}
            >
              <Sparkles className="w-4 h-4 fill-current" />
              <span>Edit Master Details (8 Sections)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1.8 Daily Activity Report (DAR) 24-Hour Cutoff Tracker Banner */}
      <div
        className={`rounded-3xl border p-5 shadow-soft transition-all relative overflow-hidden ${
          myTodayDAR
            ? 'bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-950 border-emerald-500/30 text-white'
            : 'bg-gradient-to-r from-slate-900 via-amber-950/20 to-slate-900 border-amber-500/30 text-white'
        }`}
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                myTodayDAR
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
              }`}
            >
              <FileText className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-slate-300">
                  Daily Activity Report (DAR)
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                    myTodayDAR
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
                  }`}
                >
                  {myTodayDAR ? '✓ Submitted for Today' : '● Pending Submission'}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Cutoff: 11:59:59 PM (24-Hour Window)
                </span>
              </div>

              {myTodayDAR ? (
                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    Logged Hours:{' '}
                    <strong className="text-emerald-400 font-mono">
                      {myTodayDAR.totalHoursWorked}h
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Tasks Completed:{' '}
                    <strong className="text-emerald-400">
                      {myTodayDAR.tasksCompleted?.length || 0} items
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Submitted At:{' '}
                    <strong className="text-slate-200">
                      {new Date(myTodayDAR.submittedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </strong>
                  </span>
                  {myTodayDAR.reviewRemarks && (
                    <>
                      <span>•</span>
                      <span className="text-slate-300">
                        Review:{' '}
                        <em className="text-emerald-300 font-medium">
                          "{myTodayDAR.reviewRemarks}"
                        </em>
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-amber-200 font-medium">
                    Upload your daily completed work, hours spent, and milestones before 11:59 PM today.
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-amber-300 font-bold bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    <Clock className="w-3.5 h-3.5" />
                    {darCountdown.hours.toString().padStart(2, '0')}h{' '}
                    {darCountdown.minutes.toString().padStart(2, '0')}m{' '}
                    {darCountdown.seconds.toString().padStart(2, '0')}s remaining
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setActiveTab('dar')}
              className="px-5 py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-md hover:scale-105 transition-all cursor-pointer"
              style={{
                backgroundColor: myTodayDAR ? '#10B981' : 'var(--accent, #A3E635)',
                color: myTodayDAR ? '#FFFFFF' : '#111214',
              }}
            >
              <FileText className="w-4 h-4" />
              <span>{myTodayDAR ? "View / Update Today's DAR" : "Submit Today's DAR (Due 11:59 PM)"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1.9 Upcoming Events & Celebrations Banner */}
      <div className="bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-amber-500/10 border border-pink-500/20 rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-pink-500 to-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <PartyPopper className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-black text-primaryText">Upcoming Events & Celebrations Hub</h4>
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-pink-100 text-pink-700">
                {companyEvents?.length || 5} Scheduled Events
              </span>
            </div>
            <p className="text-xs text-secondaryText mt-0.5">
              Holi Rangotsav 2026, Annual Townhall, employee birthdays, marriage anniversaries & service awards.
            </p>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('upcoming_events')}
          className="px-4 py-2 rounded-xl text-xs font-black bg-[#111214] text-white hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 shrink-0 shadow-xs cursor-pointer active:scale-95"
        >
          <span>Explore All Events & Celebrations</span>
          <ArrowRight className="w-3.5 h-3.5 text-pink-400" />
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
      <Card className="border-border bg-gradient-to-br from-white via-slate-50/50 to-white relative overflow-hidden shadow-soft">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[var(--accent-light)] border border-[var(--accent-muted)] flex items-center justify-center text-[var(--accent)]">
                <Calculator className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-primaryText">
                    Current Month Attendance & Live Salary Accrual
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live Accrual Active
                  </span>
                  {statsLoading && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                      <RefreshCw className="w-3 h-3 animate-spin text-[var(--accent)]" />
                      Syncing...
                    </span>
                  )}
                </div>
                <p className="text-xs text-secondaryText mt-0.5">
                  {attMetrics.currentMonthName} • Day {attMetrics.daysElapsed} of {attMetrics.daysInMonth} • Indian Statutory 30-Day Billing Cycle
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle Pill */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              <button
                onClick={() => setSalaryViewMode('accrued')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all text-[11px] ${
                  salaryViewMode === 'accrued'
                    ? 'bg-white text-primaryText shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Live Accrued
              </button>
              <button
                onClick={() => setSalaryViewMode('projected')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all text-[11px] ${
                  salaryViewMode === 'projected'
                    ? 'bg-white text-primaryText shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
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
              className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin text-[var(--accent)]' : ''}`} />
            </button>

            {/* Inspect Modal Trigger */}
            <button
              onClick={() => setShowSalaryBreakdownModal(true)}
              className="px-3.5 py-1.5 rounded-full bg-[#111214] hover:bg-slate-800 text-[var(--accent)] font-black text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Inspect Salary Calculation →</span>
            </button>
          </div>
        </div>

        {/* 4 Attendance Pillars Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {/* Present */}
          <div className="p-4 rounded-2xl bg-white border border-emerald-100/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Present Days</span>
              <span className="p-1 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-emerald-700 font-mono">{attMetrics.daysPresent}</span>
                <span className="text-xs font-bold text-slate-400">/ 30 Days</span>
              </div>
              <p className="text-[10px] text-emerald-600 font-medium mt-1">
                ● On-time punch within shift ({attMetrics.shiftStartTime})
              </p>
              {isCheckedIn && (
                <div className="mt-2 flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/50 w-fit">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Clocked In Now
                </div>
              )}
            </div>
          </div>

          {/* Late */}
          <div className="p-4 rounded-2xl bg-white border border-amber-100/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Late Days</span>
              <span className="p-1 rounded-lg bg-amber-50 text-amber-600">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-amber-700 font-mono">{attMetrics.lateDays}</span>
                <span className="text-xs font-bold text-slate-400">Days</span>
              </div>
              <p className="text-[10px] text-amber-600 font-medium mt-1">
                ● Clocked in after {attMetrics.shiftStartTime}
              </p>
              <div className="mt-2 text-[10px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/50 w-fit">
                {attMetrics.lateDays > 0 ? `${attMetrics.lateDays} Late punch logged` : 'Zero late arrivals'}
              </div>
            </div>
          </div>

          {/* Off Days */}
          <div className="p-4 rounded-2xl bg-white border border-blue-100/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Off Days (Paid)</span>
              <span className="p-1 rounded-lg bg-blue-50 text-blue-600">
                <Palmtree className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-blue-700 font-mono">{attMetrics.offDays}</span>
                <span className="text-xs font-bold text-slate-400">Days</span>
              </div>
              <p className="text-[10px] text-blue-600 font-medium mt-1">
                ● {attMetrics.weeklyOffDays} Sundays + {attMetrics.leaveDays} Leaves
              </p>
              <div className="mt-2 text-[10px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/50 w-fit">
                100% Paid statutory entitlement
              </div>
            </div>
          </div>

          {/* Absent / LOP */}
          <div className="p-4 rounded-2xl bg-white border border-rose-100/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Absent (LOP)</span>
              <span className="p-1 rounded-lg bg-rose-50 text-rose-600">
                <AlertCircle className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-black text-rose-700 font-mono">{attMetrics.absentDays}</span>
                <span className="text-xs font-bold text-slate-400">Days</span>
              </div>
              <p className="text-[10px] text-rose-600 font-medium mt-1">
                {attMetrics.absentDays > 0
                  ? `● -${attMetrics.salary.lopDeductionFormatted} deducted`
                  : '● 0 Loss of Pay days'}
              </p>
              <div className="mt-2 text-[10px] font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/50 w-fit">
                {attMetrics.absentDays > 0 ? `${attMetrics.absentDays} Unpaid LOP Day(s)` : 'Full Attendance Record'}
              </div>
            </div>
          </div>
        </div>

        {/* Salary Calculation Bar */}
        <div className="bg-gradient-to-r from-slate-900 via-[#111214] to-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-sky-400 uppercase tracking-wider">
                  Attendance-Based Salary Formula
                </span>
                <span className="text-[10px] bg-white/10 text-slate-300 px-2 py-0.5 rounded-full font-mono">
                  Payable = {attMetrics.payableDays} / 30 Days
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono">
                  {attMetrics.attendanceRatePercent}% Eligible
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Net Salary = (Gross Salary − LOP Deduction) − Statutory Deductions (PF + ESIC + PT + Bonus + TDS)
              </p>
            </div>

            {/* Dual Hero Stats: Live Accrued (To Date) and Estimated Month-End Take-Home */}
            <div className="flex flex-wrap items-center gap-4 lg:gap-6 bg-white/5 border border-white/10 p-3 rounded-2xl">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold block">
                  Live Accrued Net (Day 1-{attMetrics.daysElapsed})
                </span>
                <h4 className="text-xl sm:text-2xl font-black text-emerald-400 font-mono tracking-tight">
                  {attMetrics.salary.liveAccruedNetFormatted}
                </h4>
                <span className="text-[10px] text-emerald-500/90 font-medium">
                  Earned for {attMetrics.salary.liveAccruedDays} active days
                </span>
              </div>

              <div className="w-px h-8 bg-slate-700 hidden sm:block" />

              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold block">
                  Projected Month-End (Net)
                </span>
                <h4 className="text-xl sm:text-2xl font-black text-sky-400 font-mono tracking-tight">
                  {attMetrics.salary.netSalaryFormatted}
                </h4>
                <span className="text-[10px] text-slate-400 font-medium">
                  Estimated credit on 30th
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 text-xs">
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">Monthly Gross</span>
              <p className="font-bold text-white font-mono mt-0.5">{attMetrics.salary.grossSalaryFormatted}</p>
              <span className="text-[10px] text-slate-400">Rate: {attMetrics.salary.dailyWageFormatted}/day</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">Payable Days</span>
              <p className="font-bold text-emerald-400 font-mono mt-0.5">{attMetrics.payableDays} / 30 d</p>
              <span className="text-[10px] text-emerald-500/80">{attMetrics.attendanceRatePercent}% Eligible</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">LOP Deduction</span>
              <p className="font-bold text-rose-400 font-mono mt-0.5">
                {attMetrics.absentDays > 0 ? `-${attMetrics.salary.lopDeductionFormatted}` : '₹0'}
              </p>
              <span className="text-[10px] text-slate-400">{attMetrics.absentDays} Unpaid Day(s)</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">Earned Gross</span>
              <p className="font-bold text-white font-mono mt-0.5">
                {salaryViewMode === 'accrued'
                  ? attMetrics.salary.liveAccruedGrossFormatted
                  : attMetrics.salary.earnedGrossFormatted}
              </p>
              <span className="text-[10px] text-slate-400">
                {salaryViewMode === 'accrued' ? 'Earned to date' : 'Full month gross'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">Total Deductions</span>
              <p className="font-bold text-amber-400 font-mono mt-0.5">-{attMetrics.salary.totalDeductionsFormatted}</p>
              <span className="text-[10px] text-slate-400">PF, PT, ESIC, Bonus, TDS</span>
            </div>
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">In-Hand Salary</span>
              <p className="font-black text-sky-400 font-mono mt-0.5">
                {salaryViewMode === 'accrued'
                  ? attMetrics.salary.liveAccruedNetFormatted
                  : attMetrics.salary.netSalaryFormatted}
              </p>
              <span className="text-[10px] text-emerald-400 truncate block">
                {attMetrics.salary.bankName ? `${attMetrics.salary.bankName}` : 'Accrued to Bank'}
              </span>
            </div>
          </div>
        </div>

        {/* Expandable Current Month Daily Attendance Sheet Accordion */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowAttendanceSheet((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-primaryText transition-colors cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-[var(--accent)]" />
              <span>
                {showAttendanceSheet ? 'Hide' : 'View'} Current Month Daily Attendance Sheet ({attMetrics.attendanceLogs.length} Records)
              </span>
              {showAttendanceSheet ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <span className="text-[11px] text-slate-400 font-medium">
              Shift: <strong className="text-slate-700">{attMetrics.shift}</strong>
            </span>
          </div>

          {showAttendanceSheet && (
            <div className="bg-slate-50/80 rounded-2xl border border-slate-200/80 p-3 overflow-x-auto animate-fade-in">
              {attMetrics.attendanceLogs.length === 0 ? (
                <div className="text-center py-6 text-slate-400 text-xs">
                  No punch records logged yet for {attMetrics.currentMonthName}. Use the "Clock In" button above to start your shift session.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Punch In</th>
                      <th className="py-2 px-3">Punch Out</th>
                      <th className="py-2 px-3">Working Hours</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Location / Geofence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attMetrics.attendanceLogs.map((log: any, idx: number) => {
                      const isPresent = log.status === 'present';
                      const isLate = log.status === 'late';
                      const isAbsent = log.status === 'absent';
                      return (
                        <tr key={log.id || idx} className="hover:bg-white/60 transition-colors">
                          <td className="py-2 px-3 font-mono font-bold text-slate-700">{log.date}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">{log.punchIn || '--:--'}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">{log.punchOut || '--:--'}</td>
                          <td className="py-2 px-3 font-mono font-medium text-slate-700">{log.workingHours || '--'}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                                isPresent
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : isLate
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : isAbsent
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isPresent ? 'bg-emerald-500' : isLate ? 'bg-amber-500' : isAbsent ? 'bg-rose-500' : 'bg-blue-500'
                                }`}
                              />
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-500 text-[11px]">{log.location || 'Head Office'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Itemized Salary & Attendance Calculation Breakdown Modal */}
      {showSalaryBreakdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowSalaryBreakdownModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-2xl bg-[var(--accent-light)] border border-[var(--accent-muted)] flex items-center justify-center text-[var(--accent)]">
                <Calculator className="w-5 h-5 text-[var(--accent)]" />
              </div>
              <div>
                <h3 className="text-lg font-black text-primaryText">Attendance-Based Salary Breakdown</h3>
                <p className="text-xs text-secondaryText">
                  {currentUser.name} ({currentUser.employeeCode}) • {attMetrics.currentMonthName} • {attMetrics.shift}
                </p>
                {attMetrics.salary.bankName && (
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Salary Credit: {attMetrics.salary.bankName} {attMetrics.salary.accountNumber ? `(${attMetrics.salary.accountNumber})` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Attendance Summary Strip */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Present Days</span>
                  <p className="text-sm font-black text-emerald-700 font-mono mt-0.5">{attMetrics.daysPresent} d</p>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Late Days</span>
                  <p className="text-sm font-black text-amber-700 font-mono mt-0.5">{attMetrics.lateDays} d</p>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Paid Off Days</span>
                  <p className="text-sm font-black text-blue-700 font-mono mt-0.5">{attMetrics.offDays} d</p>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Loss of Pay (LOP)</span>
                  <p className="text-sm font-black text-rose-700 font-mono mt-0.5">{attMetrics.absentDays} d</p>
                </div>
              </div>

              {/* Earnings Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-100/70 px-4 py-2 font-black text-slate-700 uppercase tracking-wider text-[10px]">
                  1. Monthly Earnings & Allowances
                </div>
                <div className="divide-y divide-slate-100 p-2 space-y-1">
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Basic Salary</span>
                    <span className="font-mono font-bold text-primaryText">₹{attMetrics.salary.basicSalary.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">House Rent Allowance (HRA)</span>
                    <span className="font-mono font-bold text-primaryText">₹{attMetrics.salary.hra.toLocaleString('en-IN')}</span>
                  </div>
                  {attMetrics.salary.conveyance > 0 && (
                    <div className="flex justify-between py-1.5 px-2">
                      <span className="text-slate-600">Conveyance Allowance</span>
                      <span className="font-mono font-bold text-primaryText">₹{attMetrics.salary.conveyance.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {attMetrics.salary.specialAllowance > 0 && (
                    <div className="flex justify-between py-1.5 px-2">
                      <span className="text-slate-600">Special Allowance</span>
                      <span className="font-mono font-bold text-primaryText">₹{attMetrics.salary.specialAllowance.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 px-2 bg-slate-50 rounded-xl font-bold">
                    <span>Base Monthly Gross Total</span>
                    <span className="font-mono text-primaryText">{attMetrics.salary.grossSalaryFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Attendance Wage Adjustment */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-100/70 px-4 py-2 font-black text-slate-700 uppercase tracking-wider text-[10px]">
                  2. Attendance & Loss of Pay (LOP) Computation
                </div>
                <div className="divide-y divide-slate-100 p-2 space-y-1">
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Statutory Billing Cycle</span>
                    <span className="font-mono font-bold text-primaryText">{attMetrics.totalMonthDays} Days</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Per-Day Wage (Gross ÷ 30)</span>
                    <span className="font-mono font-bold text-primaryText">{attMetrics.salary.dailyWageFormatted} / day</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Payable Days (Present + Late + Paid Offs)</span>
                    <span className="font-mono font-bold text-emerald-700">{attMetrics.payableDays} Days</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2 text-rose-600">
                    <span>LOP Deduction ({attMetrics.absentDays} unapproved absence × Daily Wage)</span>
                    <span className="font-mono font-bold">-{attMetrics.salary.lopDeductionFormatted}</span>
                  </div>
                  <div className="flex justify-between py-2 px-2 bg-emerald-50 rounded-xl font-bold text-emerald-800">
                    <span>Earned Gross Salary</span>
                    <span className="font-mono">{attMetrics.salary.earnedGrossFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Deductions Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-100/70 px-4 py-2 font-black text-slate-700 uppercase tracking-wider text-[10px]">
                  3. Indian Statutory Deductions
                </div>
                <div className="divide-y divide-slate-100 p-2 space-y-1">
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Provident Fund (EPF Employee Share)</span>
                    <span className="font-mono font-bold text-slate-700">₹{attMetrics.salary.pfDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">ESIC Health Insurance</span>
                    <span className="font-mono font-bold text-slate-700">₹{attMetrics.salary.esicDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Professional Tax (PT)</span>
                    <span className="font-mono font-bold text-slate-700">₹{attMetrics.salary.ptDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-2">
                    <span className="text-slate-600">Diwali Festive Bonus Savings Fund</span>
                    <span className="font-mono font-bold text-slate-700">₹{attMetrics.salary.diwaliBonusDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  {attMetrics.salary.tdsMonthly > 0 && (
                    <div className="flex justify-between py-1.5 px-2">
                      <span className="text-slate-600">TDS Tax Deduction</span>
                      <span className="font-mono font-bold text-slate-700">₹{attMetrics.salary.tdsMonthly.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 px-2 bg-amber-50 rounded-xl font-bold text-amber-900">
                    <span>Total Deductions</span>
                    <span className="font-mono">-{attMetrics.salary.totalDeductionsFormatted}</span>
                  </div>
                </div>
              </div>

              {/* Dual Net Take-Home Highlight */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
                <div className="space-y-1 w-full sm:w-auto">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                        Live Accrued (To Date)
                      </span>
                      <p className="text-xl font-black text-emerald-400 font-mono tracking-tight mt-0.5">
                        {attMetrics.salary.liveAccruedNetFormatted}
                      </p>
                    </div>
                    <div className="w-px h-8 bg-slate-700" />
                    <div>
                      <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">
                        Month-End Projected
                      </span>
                      <p className="text-xl font-black text-sky-400 font-mono tracking-tight mt-0.5">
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
                  className="px-5 py-2 rounded-full font-black text-xs transition-colors hover:opacity-90 w-full sm:w-auto cursor-pointer"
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
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[var(--accent)]" />
              <h3 className="text-base font-extrabold text-primaryText">
                {colleagueScope === 'my_department' ? 'My Department Colleagues' : 'Company Colleagues & Directory'}
              </h3>
              <span
                className="text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {filteredColleagues.length} Teammates
              </span>
            </div>
            <p className="text-xs text-secondaryText mt-0.5">
              {colleagueScope === 'my_department'
                ? `Direct teammates in ${currentUser.department || 'your department'} • Check in-office status and desk contacts`
                : 'Browse colleagues across all 107 enterprise personnel and company branches'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Switcher: My Department vs All Colleagues */}
            <div className="flex items-center p-1 bg-slate-100 rounded-2xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  setColleagueScope('my_department');
                  setDirDept('all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  colleagueScope === 'my_department'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                My Department ({myDeptCount})
              </button>
              <button
                type="button"
                onClick={() => setColleagueScope('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  colleagueScope === 'all'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Company ({dynamicColleagues.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('hierarchy')}
              className="px-3 py-1.5 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-[#111214] text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs shrink-0"
              title="View your reporting chain and team hierarchy"
            >
              <GitFork className="w-3.5 h-3.5 text-[#65A30D]" />
              <span>Team Hierarchy Tree ↗</span>
            </button>

            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, code, role..."
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
              />
            </div>

            {colleagueScope === 'all' && (
              <select
                value={dirDept}
                onChange={(e) => setDirDept(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none focus:bg-white"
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredColleagues.map((colleague) => (
            <div
              key={colleague.id}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between hover:bg-slate-100/70 transition-all group"
            >
              <div className="flex items-start gap-3">
                <img
                  src={colleague.avatar}
                  alt={colleague.name}
                  className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white shadow-2xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-primaryText truncate">{colleague.name}</h4>
                    <span
                      className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                        colleague.status === 'In Office'
                          ? 'bg-emerald-50 text-brandGreen-700 border border-emerald-200/60'
                          : colleague.status === 'Work From Home'
                          ? 'bg-blue-50 text-brandBlue-700 border border-blue-200/60'
                          : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                      }`}
                    >
                      ● {colleague.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-secondaryText font-medium truncate mt-0.5">
                    {colleague.designation}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {colleague.employeeCode} • {colleague.department}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-200/60 space-y-1 text-xs text-secondaryText">
                <div className="flex items-center gap-1.5 text-[11px] truncate">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{colleague.email}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] truncate">
                  <MapPin className="w-3 h-3 text-[#65A30D] shrink-0" />
                  <span className="truncate">{colleague.location}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => showToast(`Initiating direct chat message with ${colleague.name}`)}
                  className="flex-1 py-1.5 px-3 rounded-full bg-white hover:bg-slate-200 text-primaryText font-bold text-[11px] border border-slate-200 text-center transition-colors"
                >
                  Message
                </button>
                <button
                  onClick={() => showToast(`Dialing corporate extension for ${colleague.name}`)}
                  className="py-1.5 px-3 rounded-full bg-slate-200/80 hover:bg-slate-300 text-primaryText font-bold text-[11px] text-center transition-colors"
                >
                  Call
                </button>
              </div>
            </div>
          ))}

          {filteredColleagues.length === 0 && (
            <div className="col-span-full py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-3xl border border-slate-100">
              <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-bold text-slate-600">No colleagues match your search.</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Try searching by partial name or employee code, or switch to All Company.
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* 4. Personal To-Do List & Sprint Deliverables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* Tab Switcher: Personal To-Do vs Sprint Deliverables */}
          <div className="flex items-center justify-between bg-white dark:bg-white/5 p-1.5 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-2xs">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTaskTab('personal_todos')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                  taskTab === 'personal_todos'
                    ? 'bg-[#111214] text-white dark:bg-white dark:text-black shadow-xs'
                    : 'text-secondaryText hover:text-primaryText hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>My Personal To-Do List</span>
                {personalTodos.filter((t) => !t.completed).length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-[#A3E635] text-[#111214] text-[9px] font-black flex items-center justify-center">
                    {personalTodos.filter((t) => !t.completed).length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setTaskTab('sprint_tasks')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                  taskTab === 'sprint_tasks'
                    ? 'bg-[#111214] text-white dark:bg-white dark:text-black shadow-xs'
                    : 'text-secondaryText hover:text-primaryText hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                <span>Sprint Deliverables</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 font-mono font-bold">
                  {myTasks.length}
                </span>
              </button>
            </div>

            {taskTab === 'sprint_tasks' && (
              <button
                onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                className="px-3 py-1.5 rounded-full text-white font-bold text-xs flex items-center gap-1 hover:bg-slate-800"
                style={{ backgroundColor: '#111214' }}
              >
                <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>New Task</span>
              </button>
            )}
          </div>

          {taskTab === 'personal_todos' ? (
            <PersonalTodoList />
          ) : (
            /* Sprint Task Board */
            <Card>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-extrabold text-primaryText">My Sprint Deliverables</h3>
                  <p className="text-xs text-secondaryText">Active sprint checklist and project deliverables</p>
                </div>
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                  className="px-3 py-1.5 rounded-full text-white font-bold text-xs flex items-center gap-1 hover:bg-slate-800"
                  style={{ backgroundColor: '#111214' }}
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>New Task</span>
                </button>
              </div>

              <div className="space-y-3">
                {myTasks.length > 0 ? (
                  myTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3 hover:bg-slate-100/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-primaryText">{task.title}</h4>
                            <Badge
                              variant={
                                task.priority === 'urgent'
                                  ? 'error'
                                  : task.priority === 'high'
                                  ? 'warning'
                                  : 'neutral'
                              }
                              className="text-[10px] py-0 uppercase"
                            >
                              {task.priority}
                            </Badge>
                          </div>
                          <p className="text-xs text-secondaryText mt-1 leading-relaxed">
                            {task.description}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-secondaryText shrink-0 bg-white px-2 py-0.5 rounded border border-slate-200">
                          Due: {task.dueDate}
                        </span>
                      </div>

                      {/* Subtask Checkboxes */}
                      {task.subtasks && task.subtasks.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-200/60">
                          {task.subtasks.map((st: any) => (
                            <label
                              key={st.id}
                              className="flex items-center gap-2 text-xs text-primaryText cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={st.done}
                                onChange={() => toggleSubtask(task.id, st.id)}
                                className="w-4 h-4 rounded-md border-slate-300 text-[#111214] focus:ring-[#111214] cursor-pointer"
                              />
                              <span className={st.done ? 'line-through text-slate-400' : ''}>
                                {st.title}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                    <CheckSquare className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-slate-600 text-xs">No active sprint deliverables assigned</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Click "+ New Task" above to log deliverables or create a task checklist.</p>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Company Assets Assigned to Me */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-[#65A30D]" />
                <h3 className="text-base font-extrabold text-primaryText">My Allocated Hardware</h3>
              </div>
              <Badge variant="neutral">{myAssets.length} Devices</Badge>
            </div>
            <p className="text-xs text-secondaryText mb-4">
              Corporate equipment currently in your custody
            </p>

            <div className="space-y-3">
              {myAssets.length > 0 ? (
                myAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 text-xs"
                  >
                    <div className="flex justify-between items-center">
                      <p className="font-bold text-primaryText truncate">{asset.name}</p>
                      <Badge variant="success" className="text-[10px] py-0">Active</Badge>
                    </div>
                    <p className="text-[11px] font-mono text-secondaryText">
                      Tag: {asset.assetCode} • S/N: {asset.serialNumber}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Handover: {asset.assignedDate || 'Issued'} • Warranty: {asset.warrantyExpiry || 'Corporate Lifetime'}
                    </p>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                  <Laptop className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-600 text-xs">No corporate hardware allocated</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">IT equipment (laptops, monitors, SIMs) allocated to you will appear here.</p>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-secondaryText mt-4">
            <p className="font-semibold text-primaryText">Need Hardware Service?</p>
            <p className="text-[11px] mt-0.5">Contact IT Helpdesk or raise an asset repair ticket.</p>
          </div>
        </Card>
      </div>

      {/* 5. My Leave Applications & Two-Stage Approval Pipeline */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--accent-light)] text-[var(--accent)] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-primaryText">My Leave Applications & Accrual</h3>
                <span className="text-[10px] font-black uppercase tracking-wider bg-[var(--accent-light)] text-[var(--accent)] px-2 py-0.5 rounded-full">
                  +{primaryLeaveBalance.monthlyAccrual || 1.5} Days/Mo Accrual
                </span>
              </div>
              <p className="text-xs text-secondaryText">
                Unused quota rolls over monthly • Approval: Dept Manager → HR Authorization
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('leaves')}
              className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              View Full Leave Matrix →
            </button>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="px-3.5 py-1.5 rounded-full bg-[#111214] hover:bg-slate-800 text-[var(--accent)] font-black text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>+ Apply Leave</span>
            </button>
          </div>
        </div>

        {/* Dynamic Leave Balance KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Annual Quota</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-black text-primaryText font-mono">{primaryLeaveBalance.allocated || 18}</span>
              <span className="text-[10px] text-slate-400">Days / Yr</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Accrued YTD</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-black text-sky-700 font-mono">
                {primaryLeaveBalance.accruedYTD || Math.round((new Date().getMonth() + 1) * 1.5 * 10) / 10}
              </span>
              <span className="text-[10px] text-sky-600">Days</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Approved Used</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-black text-amber-700 font-mono">{primaryLeaveBalance.used || 0}</span>
              <span className="text-[10px] text-amber-600">Days</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Available Balance</span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-base font-black text-emerald-700 font-mono">{totalAvailableLeaves}</span>
              <span className="text-[10px] text-emerald-600">Days Available</span>
            </div>
          </div>
        </div>

        {myLeaves.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-2.5">Leave Type</th>
                  <th className="pb-2.5">Duration</th>
                  <th className="pb-2.5">Days</th>
                  <th className="pb-2.5">Reason</th>
                  <th className="pb-2.5">Stage 1 (Dept Mgr)</th>
                  <th className="pb-2.5">Stage 2 (HR)</th>
                  <th className="pb-2.5 text-right">Overall Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myLeaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 font-bold text-primaryText">{leave.type}</td>
                    <td className="py-3 font-mono text-secondaryText">{leave.startDate} to {leave.endDate}</td>
                    <td className="py-3 font-bold font-mono text-primaryText">{leave.days} d</td>
                    <td className="py-3 text-secondaryText italic max-w-xs truncate">"{leave.reason}"</td>
                    <td className="py-3">
                      {leave.status === 'approved' || leave.status === 'pending_hr' || leave.managerApprovalStatus === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Approved
                        </span>
                      ) : leave.status === 'rejected' && leave.managerApprovalStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" /> Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          <Clock className="w-3 h-3 text-amber-600" /> In Review
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      {leave.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" /> Authorized
                        </span>
                      ) : leave.status === 'pending_hr' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                          <Clock className="w-3 h-3 text-sky-600" /> Pending Sign-off
                        </span>
                      ) : leave.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" /> Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md">
                          Waiting for Mgr
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex flex-col items-end">
                        <Badge
                          variant={
                            leave.status === 'approved'
                              ? 'success'
                              : leave.status === 'pending_hr'
                              ? 'info'
                              : leave.status === 'pending_manager' || leave.status === 'pending'
                              ? 'warning'
                              : 'error'
                          }
                          dot
                        >
                          {leave.status === 'pending_manager'
                            ? 'PENDING MGR'
                            : leave.status === 'pending_hr'
                            ? 'PENDING HR'
                            : leave.status.toUpperCase()}
                        </Badge>
                        {leave.status === 'rejected' && leave.rejectionReason && (
                          <div
                            className="mt-1.5 flex items-start gap-1 text-[10px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80 max-w-[220px] text-left shadow-2xs"
                            title={`Rejection Remarks: ${leave.rejectionReason}`}
                          >
                            <span className="font-bold shrink-0 text-rose-800">Remarks:</span>
                            <span className="truncate italic text-rose-700">{leave.rejectionReason}</span>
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
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#65A30D]" />
              <p className="text-xs text-secondaryText">
                You have not submitted any active leave applications yet. Your balance is accumulating 1.5 days every month.
              </p>
            </div>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="text-xs font-bold text-[#65A30D] hover:underline cursor-pointer"
            >
              Apply now →
            </button>
          </div>
        )}
      </Card>

      {/* 6. Expense Claims & Recent Attendance Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Recent History Table */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold text-primaryText">My Recent Punch History</h3>
              <p className="text-xs text-secondaryText">Last 5 recorded check-ins and regularization status</p>
            </div>
            {personalRecentPunchLogs.length > 0 && (
              <button
                onClick={() => {
                  const irregularRecord = personalRecentPunchLogs.find(
                    (r: any) => r.status === 'late' || r.status === 'absent'
                  ) || personalRecentPunchLogs[0];
                  setModalState((prev) => ({ ...prev, regularize: irregularRecord as any }));
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-primaryText font-bold text-xs transition-colors cursor-pointer"
              >
                Request Regularization
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            {personalRecentPunchLogs.length > 0 ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                    <th className="pb-2.5">Date</th>
                    <th className="pb-2.5">Clock In</th>
                    <th className="pb-2.5">Clock Out</th>
                    <th className="pb-2.5">Hours</th>
                    <th className="pb-2.5">Status</th>
                    <th className="pb-2.5 text-right">Regularization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {personalRecentPunchLogs.map((rec: any, idx: number) => (
                    <tr key={rec.id || idx} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 font-semibold text-primaryText">{rec.date}</td>
                      <td className="py-3 font-mono font-bold text-primaryText">{rec.punchIn || '--:--'}</td>
                      <td className="py-3 font-mono text-secondaryText">{rec.punchOut || '--:--'}</td>
                      <td className="py-3 font-bold text-primaryText">{rec.workingHours || '--'}</td>
                      <td className="py-3">
                        <Badge
                          variant={
                            rec.status === 'present'
                              ? 'success'
                              : rec.status === 'late'
                              ? 'warning'
                              : 'error'
                          }
                          dot
                        >
                          {String(rec.status).toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        {rec.regularizationStatus === 'pending' ? (
                          <Badge variant="pending">Pending Review</Badge>
                        ) : rec.regularizationStatus === 'approved' ? (
                          <Badge variant="success">Regularized</Badge>
                        ) : rec.status === 'absent' || rec.status === 'late' ? (
                          <button
                            onClick={() => setModalState((prev) => ({ ...prev, regularize: rec }))}
                            className="text-[#65A30D] hover:underline font-bold text-[11px] cursor-pointer"
                          >
                            Fix Punch
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Valid</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-8 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                <Clock className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-bold text-slate-600 text-xs">No check-in logs recorded yet this month</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Use the "Clock In" button above to start your daily working session.</p>
              </div>
            )}
          </div>
        </Card>

        {/* My Expense Claims Tracker */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#65A30D]" />
                <h3 className="text-base font-extrabold text-primaryText">My Expenses</h3>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
                className="px-3 py-1 rounded-full text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
                style={{ backgroundColor: '#111214' }}
              >
                + Claim
              </button>
            </div>
            <p className="text-xs text-secondaryText mb-4">
              Track business reimbursements and settlements
            </p>

            <div className="space-y-3">
              {myExpenses.length > 0 ? (
                myExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/70 border border-slate-100 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs group"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {/* Attached Proof Thumbnail or Icon */}
                      {exp.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() => setSelectedExpenseProof(exp)}
                          className="relative w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shadow-2xs shrink-0 group/thumb cursor-pointer bg-white"
                          title="Click to view attached proof document"
                        >
                          <img
                            src={getBackendMediaUrl(exp.receiptUrl)}
                            alt="Receipt proof"
                            className="w-full h-full object-cover transition-transform group-hover/thumb:scale-110"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center text-slate-400 -z-10">
                            <Receipt className="w-5 h-5" />
                          </div>
                          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Eye className="w-3.5 h-3.5" />
                          </div>
                        </button>
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                          <Receipt className="w-5 h-5" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="font-bold text-primaryText truncate">{exp.title}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="text-[11px] text-secondaryText">{exp.category} • {exp.date}</span>
                          {exp.receiptUrl ? (
                            <button
                              type="button"
                              onClick={() => setSelectedExpenseProof(exp)}
                              className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 px-2 py-0.5 rounded-full transition-colors cursor-pointer"
                            >
                              <Paperclip className="w-2.5 h-2.5" />
                              <span>View Proof</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                              No proof attached
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center">
                      <p className="font-bold text-primaryText font-mono">₹{Number(exp.amount).toLocaleString('en-IN')}</p>
                      <Badge
                        variant={
                          exp.status === 'paid'
                            ? 'success'
                            : exp.status === 'approved'
                            ? 'info'
                            : 'pending'
                        }
                        className="text-[10px] mt-0.5"
                      >
                        {String(exp.status).toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
                  <Receipt className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-bold text-slate-600 text-xs">No expense claims submitted</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Click "+ Claim" above to submit travel, food or utility vouchers.</p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-secondaryText flex justify-between items-center">
            <span>Total Claimed This Month:</span>
            <span className="font-bold text-primaryText font-mono">₹{totalExpensesClaimed.toLocaleString('en-IN')}</span>
          </div>
        </Card>
      </div>

      {/* 6.5 Company Loan & Advances (Employee View - HR Administered) */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-primaryText">Company Loans & Advances</h3>
                <span className="text-[10px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200/60 px-2 py-0.5 rounded-full">
                  HR Administered
                </span>
              </div>
              <p className="text-xs text-secondaryText">
                Corporate loan facility & monthly salary deduction records
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200/80 px-3 py-1.5 rounded-xl font-medium">
            <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Direct application disabled. Loans are issued & deduction configured exclusively by HR.</span>
          </div>
        </div>

        {myLoans.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myLoans.map((loan) => {
              const paidAmount = Math.max(0, Number(loan.amount || 0) - Number(loan.remainingAmount || 0));
              const progressPct = Number(loan.amount) > 0 ? Math.min(100, Math.round((paidAmount / Number(loan.amount)) * 100)) : 0;

              return (
                <div key={loan.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                        {loan.loanType ? loan.loanType.replace('_', ' ') : 'Company Loan'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        loan.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : loan.status === 'completed'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        ● {loan.status || 'Active'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 my-3 p-3 bg-white rounded-xl border border-slate-200/60">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Total Sanctioned</span>
                        <span className="text-base font-black text-slate-900 font-mono">
                          ₹{Number(loan.amount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-purple-600 block font-bold">Monthly Deduction (EMI)</span>
                        <span className="text-base font-black text-purple-700 font-mono">
                          ₹{Number(loan.monthlyEmi || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Remaining Principal</span>
                        <span className="text-xs font-bold text-rose-600 font-mono">
                          ₹{Number(loan.remainingAmount ?? loan.amount ?? 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Tenure</span>
                        <span className="text-xs font-bold text-slate-700 font-mono">
                          {loan.tenureMonths || 12} Months
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                        <span>Repayment Progress</span>
                        <span>{progressPct}% ({paidAmount > 0 ? `₹${paidAmount.toLocaleString('en-IN')} repaid` : 'Started'})</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div className="h-full bg-purple-600 rounded-full transition-all duration-500" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] text-slate-500 pt-2 border-t border-slate-200/60">
                    Monthly EMI is deducted automatically from your certified salary slip by HR.
                  </p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-slate-200/60 flex items-center justify-center text-slate-500">
                <Coins className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-bold text-slate-700 block">No Active Loans or Salary Advances</span>
                <span className="text-slate-500 text-[11px]">
                  You currently have no active company loan deductions. Loans are granted and administered solely by HR.
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold text-slate-400 bg-white border border-slate-200 px-2.5 py-1 rounded-full whitespace-nowrap self-start sm:self-auto">
              Self-Apply Disabled
            </span>
          </div>
        )}
      </Card>

      {/* 7. Recent Certified Payslips & Salary Statements */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--accent-light)] text-[var(--accent)] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-primaryText">My Certified Payslips & Salary Slips</h3>
                <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                  Digitally Verified
                </span>
              </div>
              <p className="text-xs text-secondaryText">
                Official monthly salary slips with statutory PF, ESIC & tax breakdowns
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSalaryBreakdownModal(true)}
              className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              View Current Month Accrual Formula →
            </button>
          </div>
        </div>

        {myPayslips.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {myPayslips.map((slip: any) => (
              <div
                key={slip.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:bg-slate-100/70 transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-extrabold text-primaryText">{slip.month} {slip.year}</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      ● Disbursed
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mb-2">
                    <span className="text-lg font-black text-primaryText font-mono">
                      ₹{Number(slip.netSalary).toLocaleString('en-IN')}
                    </span>
                    <span className="text-[11px] text-secondaryText">Net Pay</span>
                  </div>
                  <div className="text-[11px] text-slate-500 space-y-0.5 pt-2 border-t border-slate-200/60">
                    <div className="flex justify-between">
                      <span>Gross Earnings:</span>
                      <span className="font-mono text-slate-700">₹{Number(slip.grossSalary).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Deductions:</span>
                      <span className="font-mono text-amber-700">-₹{Number(slip.totalDeductions || (slip.grossSalary - slip.netSalary)).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Payable Days:</span>
                      <span className="font-mono text-slate-700">{slip.payableDays || slip.workingDays || 30} Days</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center gap-2">
                  <button
                    onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                    className="flex-1 py-1.5 px-3 rounded-xl bg-white hover:bg-slate-200 text-primaryText font-bold text-xs border border-slate-200 text-center transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>View Slip</span>
                  </button>
                  <button
                    onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                    className="py-1.5 px-3 rounded-xl bg-[#111214] hover:bg-slate-800 text-[var(--accent)] font-bold text-xs text-center transition-colors flex items-center gap-1 cursor-pointer"
                    title="Download Payslip PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs text-secondaryText">
            <span>Current month ({attMetrics.currentMonthName}) certified payslip will be generated and credited on the 30th.</span>
            <button
              onClick={() => setShowSalaryBreakdownModal(true)}
              className="font-bold text-[#65A30D] hover:underline cursor-pointer"
            >
              Inspect Live Accrual →
            </button>
          </div>
        )}
      </Card>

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
