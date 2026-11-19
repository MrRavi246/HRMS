import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { MyInterviewsCard } from './MyInterviewsCard';
import {
  Users,
  CheckSquare,
  Clock,
  CalendarCheck,
  CreditCard,
  Plus,
  Check,
  X,
  MapPin,
  GitFork,
  CheckCircle2,
  Search,
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp,
  ChevronRight,
  CalendarDays,
  UserCheck,
  AlertCircle,
  FileText
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
} from 'recharts';
import {
  useEmployeesQuery,
  useAttendanceQuery,
  useManagerDashboardQuery,
  useLeaveRequestsQuery,
  useTasksQuery,
  useExpenseClaimsQuery,
  useAttendancePermissionsQuery,
  useUpdatePermissionStatusMutation,
} from '../../hooks/useHRMSQueries';
import { getEmployeesUnderManager, normalizeDeptName, isAlwaysPresentEmployee } from '../../utils/employeeScoping';
import { calculateDailyWorkforceMetrics } from '../../utils/dashboardPayrollMetrics';
import { useISTDate } from '../../utils/istDate';
import { DailyWorkforcePayrollCards } from './DailyWorkforcePayrollCards';
import { Avatar } from '../common/Avatar';

const ChartTooltip: React.FC<any> = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-lg p-2.5 shadow-md text-xs space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.payload.color }} />
          <span className="font-semibold text-slate-900 dark:text-white">{data.name}</span>
        </div>
        <p className="font-mono text-slate-600 dark:text-zinc-300">
          <strong className="text-slate-900 dark:text-white">{data.value}</strong> Staff ({data.payload.pct}%)
        </p>
      </div>
    );
  }
  return null;
};

export const DeptManagerDashboard: React.FC = () => {
  const {
    currentUser,
    tasks: contextTasks = [],
    leaveRequests: contextLeaves = [],
    attendanceRecords: contextAttendance = [],
    employees: contextEmployees = [],
    expenseClaims: contextExpenses = [],
    dailyActivityReports = [],
    approveLeaveRequest,
    openRejectLeaveModal,
    toggleTaskCompletion,
    updateTaskReviewStatus,
    deleteTask,
    setModalState,
    showToast,
    setActiveTab,
    viewEmployeeDetail,
  } = useHRMS();

  const todayStr = useISTDate();
  const department = currentUser?.department;

  // Dynamic Backend Queries (Scoped to Department / Today)
  const { data: dbEmployees = [] } = useEmployeesQuery();
  const { data: managerData, isLoading: isLoadingManager, error: managerError } = useManagerDashboardQuery(department, true, todayStr);
  const { data: dbTodayAttendance = [] } = useAttendanceQuery({
    startDate: todayStr,
    endDate: todayStr,
    department,
  });
  const { data: dbLeaves = [] } = useLeaveRequestsQuery();
  const { data: dbTasks = [] } = useTasksQuery();
  const { data: dbExpenses = [] } = useExpenseClaimsQuery();

  // Consolidate with Context
  const employeesList = dbEmployees.length > 0 ? dbEmployees : contextEmployees;
  const leavesList = dbLeaves.length > 0 ? dbLeaves : contextLeaves;
  const tasksList = dbTasks.length > 0 ? dbTasks : contextTasks;
  const expensesList = dbExpenses.length > 0 ? dbExpenses : contextExpenses;

  const [squadSearch, setSquadSearch] = useState('');
  const [squadFilter, setSquadFilter] = useState<'all' | 'present' | 'remote' | 'late' | 'leave' | 'absent'>('all');

  const { data: dbPermissions = [], refetch: refetchPermissions } = useAttendancePermissionsQuery({
    scope: 'team',
    status: 'pending',
  });
  const updatePermissionMutation = useUpdatePermissionStatusMutation();
  const [approvalQueueTab, setApprovalQueueTab] = useState<'leaves' | 'permissions'>('leaves');
  const [rejectingPermId, setRejectingPermId] = useState<string | null>(null);
  const [permissionRejectReason, setPermissionRejectReason] = useState('');

  // Dynamic Squad Team Members under this Department Manager
  const squadEmployees = useMemo(() => {
    return getEmployeesUnderManager(employeesList, currentUser);
  }, [employeesList, currentUser]);

  // Squad DARs submitted today
  const squadTodayDARs = useMemo(() => {
    const squadEmpCodes = new Set<string>();
    const squadEmpIds = new Set<string>();

    squadEmployees.forEach((emp) => {
      const isSelf = emp.id === currentUser.id || emp.employee_code === currentUser.employeeCode;
      if (!isSelf) {
        if (emp.id) squadEmpIds.add(String(emp.id).toLowerCase());
        const code = emp.employee_code || (emp as any).employeeCode;
        if (code) squadEmpCodes.add(String(code).toLowerCase());
      }
    });

    return (dailyActivityReports || []).filter((r) => {
      const rDate = typeof r.date === 'string' && r.date.includes('T') ? r.date.split('T')[0] : String(r.date || '');
      if (rDate !== todayStr) return false;
      if (r.status === 'draft') return false;

      const rEmpId = String(r.employeeId || '').toLowerCase();
      const rEmpCode = String(r.employeeCode || '').toLowerCase();

      return squadEmpCodes.has(rEmpCode) || squadEmpIds.has(rEmpId);
    });
  }, [dailyActivityReports, squadEmployees, currentUser, todayStr]);

  // Squad Metrics dynamically calculated from backend snapshot and approved leaves
  const squadMetrics = useMemo(() => {
    return calculateDailyWorkforceMetrics(squadEmployees, dbTodayAttendance, managerData?.workforce, leavesList);
  }, [squadEmployees, dbTodayAttendance, managerData?.workforce, leavesList]);

  // Map squad attendance dynamically from real backend logs & approved leaves
  const squadAttendance = useMemo(() => {
    const breakdownMap = new Map<string, any>();
    squadMetrics.breakdown.forEach((item) => {
      const code = item.employee.employee_code || (item.employee as any).employeeCode;
      if (code) breakdownMap.set(code, item);
      if (item.employee.id) breakdownMap.set(item.employee.id, item);
      if (item.employee.name) breakdownMap.set(item.employee.name.toLowerCase().trim(), item);
    });

    return squadEmployees.map((member) => {
      const bItem =
        breakdownMap.get(member.employee_code) ||
        breakdownMap.get(member.id) ||
        breakdownMap.get(member.name?.toLowerCase().trim());

      let status: 'In Office' | 'Remote WFH' | 'Late Arrival' | 'On Leave' | 'Absent' = 'Absent';
      let checkIn = '--:--';
      let statusKey: 'present' | 'remote' | 'late' | 'leave' | 'absent' = 'absent';

      if (isAlwaysPresentEmployee(member)) {
        status = 'In Office';
        checkIn = (bItem && bItem.punchIn && bItem.punchIn !== '--:--' && bItem.punchIn !== '—') ? bItem.punchIn : '09:30 AM';
        statusKey = 'present';
      } else if (bItem) {
        const isOD =
          Boolean((bItem.location || '').toLowerCase().includes('outdoor') ||
          (bItem.leaveReason || '').toLowerCase().includes('outdoor duty'));

        if (isOD) {
          status = 'In Office';
          checkIn = 'Gone for Outdoor Duty';
          statusKey = 'present';
        } else if (bItem.status === 'on_leave') {
          status = 'On Leave';
          checkIn = 'Approved Leave';
          statusKey = 'leave';
        } else if (bItem.status === 'late') {
          status = 'Late Arrival';
          checkIn = bItem.punchIn || '--:--';
          statusKey = 'late';
        } else if (bItem.status === 'present' || bItem.status === 'half_day') {
          const isRemote =
            bItem.location?.toLowerCase().includes('remote') ||
            bItem.location?.toLowerCase().includes('wfh');
          status = isRemote ? 'Remote WFH' : 'In Office';
          checkIn = bItem.punchIn || '--:--';
          statusKey = isRemote ? 'remote' : 'present';
        } else {
          status = 'Absent';
          checkIn = 'Not Checked In';
          statusKey = 'absent';
        }
      }

      return {
        id: member.id || `sq-${member.employee_code}`,
        employeeCode: member.employee_code,
        name: member.name,
        role: member.designation || 'Team Member',
        department: member.department,
        branch: member.branch || 'Head Office',
        location: `${member.branch || 'Head Office'}${member.branch === 'Head Office' ? ', Floor 2' : ' Unit'}`,
        status,
        statusKey,
        checkIn,
        avatar: member.avatar,
        email: member.email || `${member.employee_code.toLowerCase()}@company.com`,
      };
    });
  }, [squadEmployees, squadMetrics]);

  // Dynamic counts derived purely from backend calculations
  const presentCount = squadAttendance.filter((s) => s.status === 'In Office').length;
  const remoteCount = squadAttendance.filter((s) => s.status === 'Remote WFH').length;
  const lateCount = squadAttendance.filter((s) => s.status === 'Late Arrival').length;
  const onLeaveCount = squadAttendance.filter((s) => s.status === 'On Leave').length;
  const absentCount = squadAttendance.filter((s) => s.status === 'Absent').length;
  const totalSquad = squadAttendance.length;
  const workingCount = presentCount + remoteCount + lateCount;
  const activePercent = totalSquad > 0 ? Math.round((workingCount / totalSquad) * 100) : 0;

  // Round Chart Data for Recharts
  const chartData = useMemo(() => {
    const rawData = [
      { name: 'In-Office', value: presentCount, color: '#10B981' }, // emerald
      { name: 'Remote WFH', value: remoteCount, color: '#0EA5E9' }, // sky
      { name: 'Late', value: lateCount, color: '#F59E0B' }, // amber
      { name: 'On Leave', value: onLeaveCount, color: '#8B5CF6' }, // violet
      { name: 'Absent', value: absentCount, color: '#94A3B8' }, // slate
    ];

    const totalVal = totalSquad || 1;
    return rawData
      .filter((item) => item.value > 0)
      .map((item) => ({
        ...item,
        pct: Math.round((item.value / totalVal) * 100),
      }));
  }, [presentCount, remoteCount, lateCount, onLeaveCount, absentCount, totalSquad]);

  // Filtered squad list for roster view
  const filteredSquad = squadAttendance.filter((member) => {
    const matchesSearch =
      member.name.toLowerCase().includes(squadSearch.toLowerCase()) ||
      member.employeeCode.toLowerCase().includes(squadSearch.toLowerCase()) ||
      member.role.toLowerCase().includes(squadSearch.toLowerCase());

    if (!matchesSearch) return false;
    if (squadFilter === 'present') return member.status === 'In Office';
    if (squadFilter === 'remote') return member.status === 'Remote WFH';
    if (squadFilter === 'late') return member.status === 'Late Arrival';
    if (squadFilter === 'leave') return member.status === 'On Leave';
    if (squadFilter === 'absent') return member.status === 'Absent';
    return true;
  });

  // Dynamic Pending Squad Leaves from Backend Query (Strictly Department Scoped)
  const pendingSquadLeaves = leavesList.filter((l: any) => {
    const isPending = l.status === 'pending_manager' || l.status === 'pending';
    if (!isPending) return false;
    const matchesEmp = squadEmployees.some(
      (e) => e.employee_code === l.employeeId || e.id === l.employeeId || e.name === l.employeeName
    );
    const matchesDept = Boolean(
      currentUser.department &&
      l.department &&
      normalizeDeptName(l.department) === normalizeDeptName(currentUser.department)
    );
    return matchesEmp || matchesDept;
  });

  // Dynamic Pending Squad Permissions (Late Coming / Early Going)
  const pendingSquadPermissions = useMemo(() => {
    const backendPerms = (managerData as any)?.permissions?.latestRequests;
    const source = (dbPermissions && dbPermissions.length > 0) ? dbPermissions : (backendPerms || []);
    return (source || []).filter((p: any) => {
      const isPending = p.status === 'pending_manager' || p.status === 'pending';
      return isPending;
    });
  }, [dbPermissions, managerData]);

  const handleApprovePermission = async (id: string) => {
    try {
      await updatePermissionMutation.mutateAsync({
        id,
        status: 'pending_hr',
        action: 'manager_approve',
        remarks: 'Approved by Reporting Manager',
      });
      showToast('Shift permission approved & forwarded to HR');
      refetchPermissions();
    } catch (err: any) {
      showToast(err?.message || 'Failed to approve permission');
    }
  };

  const handleRejectPermission = async (id: string) => {
    if (!permissionRejectReason.trim()) {
      showToast('Please enter a rejection reason');
      return;
    }
    try {
      await updatePermissionMutation.mutateAsync({
        id,
        status: 'rejected',
        action: 'reject',
        rejectionReason: permissionRejectReason.trim(),
      });
      showToast('Shift permission rejected');
      setRejectingPermId(null);
      setPermissionRejectReason('');
      refetchPermissions();
    } catch (err: any) {
      showToast(err?.message || 'Failed to reject permission');
    }
  };

  // Dynamic Sprint Tasks for Squad (Strictly Department Scoped)
  const squadTasks = tasksList.filter((t: any) => {
    const matchesAssignee = squadEmployees.some(
      (e) => e.name === t.assignedTo || e.employee_code === t.assignedTo
    );
    const matchesCreator = t.createdBy === currentUser.name || t.assignedTo === currentUser.name;
    const matchesDept = Boolean(
      currentUser.department &&
      t.department &&
      normalizeDeptName(t.department) === normalizeDeptName(currentUser.department)
    );
    return matchesAssignee || matchesCreator || matchesDept;
  });
  const displayTasks = squadTasks;
  const completedTasksCount = displayTasks.filter((t: any) => t.completed || t.status === 'completed').length;
  const taskCompletionRate = displayTasks.length > 0 ? Math.round((completedTasksCount / displayTasks.length) * 100) : 0;

  // Pending Squad Expenses (Strictly Department Scoped)
  const pendingSquadExpenses = expensesList.filter((ex: any) => {
    const isPending = ex.status === 'pending' || ex.status === 'pending_manager';
    if (!isPending) return false;
    const matchesEmp = squadEmployees.some(
      (e) => e.employee_code === ex.employeeId || e.id === ex.employeeId || e.name === ex.employeeName
    );
    const matchesDept = Boolean(
      currentUser.department &&
      ex.department &&
      normalizeDeptName(ex.department) === normalizeDeptName(currentUser.department)
    );
    return matchesEmp || matchesDept;
  });
  const totalPendingExpenseAmount = pendingSquadExpenses.reduce((sum: number, ex: any) => sum + (Number(ex.amount) || 0), 0);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12 px-2 sm:px-4">
      {/* ======================================================== */}
      {/* 0. HEADER: CLEAN SHADCN HR DASHBOARD STYLE               */}
      {/* ======================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-zinc-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Dashboard</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
              {currentUser.department || 'Department'} Operations
            </span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {currentUser.department || 'Department'} Manager Cockpit
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {activePercent}% Workforce Active
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Real-time backend telemetry for {currentUser.department || 'your department'}: attendance punches, sprint milestones, and approval queues.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-slate-600 dark:text-zinc-300 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono tabular-nums">{todayFormatted}</span>
          </div>

          <button
            onClick={() => setActiveTab('hierarchy')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/60 transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
            title="View Org Chart"
          >
            <GitFork className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>Org Tree</span>
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/60 transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>Sprint Board</span>
          </button>

          <button
            onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Assign Task</span>
          </button>
        </div>
      </div>

      {/* Assigned Interviews Hero Widget (shown only if manager has interview assignments) */}
      <MyInterviewsCard />

      {/* ======================================================== */}
      {/* 1. TOP 4 DYNAMIC SHADCN STAT CARDS                       */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Squad Staff */}
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Total Squad Staff</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
              {totalSquad}
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">Direct reports</span>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                <TrendingUp className="w-3 h-3" /> 100% Enrolled
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Attendance Rate (Dynamic from backend) */}
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Attendance Rate</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
              {activePercent}%
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                {workingCount} Working • {absentCount} Absent
              </span>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {onLeaveCount} on leave
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Pending Approvals (Dynamic from backend) */}
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Pending Approvals</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <CalendarCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
              {pendingSquadLeaves.length + pendingSquadPermissions.length}
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                {pendingSquadLeaves.length} Leaves • {pendingSquadPermissions.length} Shift Perms
              </span>
              <button
                onClick={() => {
                  if (pendingSquadLeaves.length === 0 && pendingSquadPermissions.length > 0) {
                    setApprovalQueueTab('permissions');
                  } else {
                    setActiveTab('leaves');
                  }
                }}
                className="text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                Review queue →
              </button>
            </div>
          </div>
        </div>

        {/* Card 4: Sprint Tasks Completion (Dynamic from backend) */}
        <div className="rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Sprint Progress</span>
            <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <CheckSquare className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
              {taskCompletionRate}%
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                {completedTasksCount} of {displayTasks.length} deliverables
              </span>
              <button
                onClick={() => setActiveTab('tasks')}
                className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Manage →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SQUAD LIVE DAILY ATTENDANCE & THAT DAY PAYROLL (100% Dynamic) */}
      <DailyWorkforcePayrollCards
        metrics={squadMetrics}
        isLoading={isLoadingManager}
        error={managerError}
        scopeTitle={`${currentUser.department || 'Department'} Squad Daily Attendance & That Day Payroll`}
        onViewEmployeeDetail={viewEmployeeDetail}
        onNavigateTab={setActiveTab}
      />

      {/* ======================================================== */}
      {/* 2. SQUAD WORKFORCE DISTRIBUTION & PRESENCE ROSTER        */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Recharts Round Donut Chart for Staff Distribution (Col 5) */}
        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <UserCheck className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Staff Distribution Breakdown</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Dynamic presence status ratio</p>
                </div>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                {totalSquad} Total Staff
              </span>
            </div>

            {/* Recharts Round Donut Chart */}
            <div className="relative my-4 flex items-center justify-center">
              <div className="w-full h-56 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <RechartsTooltip content={<ChartTooltip />} />
                    <Pie
                      data={chartData.length > 0 ? chartData : [{ name: 'No Punches', value: 1, color: '#E2E8F0', pct: 100 }]}
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={82}
                      paddingAngle={chartData.length > 1 ? 3 : 0}
                      dataKey="value"
                      strokeWidth={1}
                      stroke="rgba(255,255,255,0.2)"
                    >
                      {(chartData.length > 0 ? chartData : [{ color: '#E2E8F0' }]).map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Center Donut Metric */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {workingCount}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-medium uppercase tracking-wider">
                  Active On Duty
                </span>
              </div>
            </div>

            {/* Segment Legend with Precise Counts and Percentages */}
            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="p-2 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-slate-600 dark:text-zinc-300 text-[11px]">In-Office</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums text-[11px]">
                  {presentCount} ({totalSquad > 0 ? Math.round((presentCount / totalSquad) * 100) : 0}%)
                </span>
              </div>

              <div className="p-2 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-sky-500" />
                  <span className="text-slate-600 dark:text-zinc-300 text-[11px]">Remote WFH</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums text-[11px]">
                  {remoteCount} ({totalSquad > 0 ? Math.round((remoteCount / totalSquad) * 100) : 0}%)
                </span>
              </div>

              <div className="p-2 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span className="text-slate-600 dark:text-zinc-300 text-[11px]">Late Arrivals</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums text-[11px]">
                  {lateCount} ({totalSquad > 0 ? Math.round((lateCount / totalSquad) * 100) : 0}%)
                </span>
              </div>

              <div className="p-2 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-violet-500" />
                  <span className="text-slate-600 dark:text-zinc-300 text-[11px]">On Leave</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums text-[11px]">
                  {onLeaveCount} ({totalSquad > 0 ? Math.round((onLeaveCount / totalSquad) * 100) : 0}%)
                </span>
              </div>

              <div className="p-2 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between col-span-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-zinc-500" />
                  <span className="text-slate-600 dark:text-zinc-300 text-[11px]">Absent / Not Punched</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums text-[11px]">
                  {absentCount} ({totalSquad > 0 ? Math.round((absentCount / totalSquad) * 100) : 0}%)
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">
              Live IST Telemetry Sync
            </span>
            <button
              onClick={() => setActiveTab('attendance')}
              className="font-medium text-slate-900 dark:text-white hover:underline cursor-pointer flex items-center gap-1"
            >
              Attendance Logs <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Right: Squad Live Presence Roster with Search and Filters (Col 7) */}
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Squad Presence Roster</h3>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400">Real-time check-in status from biometric & mobile punches</p>
              </div>

              {/* Dynamic Filter Pills */}
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-zinc-800 rounded-lg self-start sm:self-auto overflow-x-auto max-w-full">
                <button
                  onClick={() => setSquadFilter('all')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    squadFilter === 'all'
                      ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  All ({totalSquad})
                </button>
                <button
                  onClick={() => setSquadFilter('present')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    squadFilter === 'present'
                      ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  Present ({presentCount})
                </button>
                <button
                  onClick={() => setSquadFilter('late')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    squadFilter === 'late'
                      ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  Late ({lateCount})
                </button>
                <button
                  onClick={() => setSquadFilter('leave')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    squadFilter === 'leave'
                      ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  Leave ({onLeaveCount})
                </button>
                <button
                  onClick={() => setSquadFilter('absent')}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    squadFilter === 'absent'
                      ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                  }`}
                >
                  Absent ({absentCount})
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative my-3">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search squad by name, employee code, or role..."
                value={squadSearch}
                onChange={(e) => setSquadSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 dark:focus:ring-zinc-600"
              />
            </div>

            {/* Squad Members Roster */}
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredSquad.map((member) => (
                <div
                  key={member.id}
                  onClick={() => {
                    const target = contextEmployees.find((e) => e.id === member.id || e.employee_code === member.employeeCode);
                    if (target) viewEmployeeDetail(target);
                  }}
                  className="p-3 rounded-lg bg-slate-50/60 dark:bg-zinc-800/30 border border-slate-100 dark:border-zinc-800/70 hover:bg-slate-100/70 dark:hover:bg-zinc-800/60 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={member.avatar}
                      name={member.name}
                      className="w-9 h-9 rounded-full ring-1 ring-slate-200 dark:ring-zinc-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                          {member.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 bg-white dark:bg-zinc-800 px-1 py-0.2 rounded border border-slate-200/80 dark:border-zinc-700">
                          {member.employeeCode}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">{member.role}</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-2.5 h-2.5 text-slate-400 dark:text-zinc-500" />
                        {member.location}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex items-center gap-3">
                    <div>
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                          member.status === 'In Office'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40'
                            : member.status === 'Remote WFH'
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border border-sky-200/50 dark:border-sky-800/40'
                            : member.status === 'Late Arrival'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/50 dark:border-amber-800/40'
                            : member.status === 'On Leave'
                            ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300 border border-violet-200/50 dark:border-violet-800/40'
                            : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 border border-slate-200/60 dark:border-zinc-700'
                        }`}
                      >
                        {member.status}
                      </span>
                      <span className="text-[10px] font-mono font-medium text-slate-500 dark:text-zinc-400 block mt-1">
                        {member.checkIn}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-zinc-200 transition-colors" />
                  </div>
                </div>
              ))}

              {filteredSquad.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500">
                  No squad members found matching the selected filter or query.
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">
              Showing {filteredSquad.length} of {totalSquad} squad staff
            </span>
            <button
              onClick={() => setActiveTab('employees')}
              className="font-medium text-slate-900 dark:text-white hover:underline cursor-pointer flex items-center gap-1"
            >
              Full Staff Directory <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. SPRINT DELIVERABLES (SHADCN HR STYLING FROM IMG4)     */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Sprint Deliverables Card (Col 7) */}
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <CheckSquare className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Sprint Deliverables</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                    Active tasks and milestones assigned to squad
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                className="text-xs font-semibold py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" /> Assign Task
              </button>
            </div>

            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {displayTasks.slice(0, 6).map((t: any) => {
                const isUrgent = t.priority === 'urgent';
                const isHigh = t.priority === 'high';
                const isMedium = t.priority === 'medium';
                const subtasks = Array.isArray(t.subtasks) ? t.subtasks : [];
                const doneSubtasks = subtasks.filter((s: any) => s.done).length;

                return (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-xl bg-slate-50/60 dark:bg-zinc-800/30 border border-slate-200/60 dark:border-zinc-800/80 hover:bg-white dark:hover:bg-zinc-800/60 transition-all shadow-2xs group"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                            isUrgent
                              ? 'bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/40'
                              : isHigh
                              ? 'bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/40'
                              : isMedium
                              ? 'bg-sky-50 text-sky-700 border-sky-200/60 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/40'
                              : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                          }`}
                        >
                          {t.priority || 'Normal'}
                        </span>
                        <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                          {t.title}
                        </h4>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 shrink-0">
                        Due {t.dueDate || t.deadline || 'This Sprint'}
                      </span>
                    </div>

                    {t.description && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mb-2.5 leading-relaxed line-clamp-2">
                        {t.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs pt-1 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Assignee: <strong className="text-slate-800 dark:text-zinc-200">{t.assignedTo || 'Squad'}</strong>
                        </span>
                        <span className="text-[11px] text-slate-300 dark:text-zinc-600">•</span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                          {doneSubtasks}/{subtasks.length} Subtasks
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => toggleTaskCompletion(t.id)}
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                            t.completed || t.status === 'completed'
                              ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                              : 'bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700'
                          }`}
                        >
                          {t.completed || t.status === 'completed' ? '✓ Completed' : 'Mark Done'}
                        </button>

                        {(t.completed || t.status === 'completed') && (
                          <button
                            type="button"
                            onClick={() => deleteTask(t.id)}
                            className="text-[11px] font-semibold px-2 py-1 rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
                            title="Remove completed task"
                          >
                            Remove
                          </button>
                        )}

                        {t.taskType === 'review_request' && (
                          <button
                            onClick={() => {
                              updateTaskReviewStatus(t.id, 'approved');
                              showToast(`Deliverable "${t.title}" approved!`);
                            }}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-900 text-white hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                          >
                            Sign-Off ↗
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-1.5 bg-slate-200/80 dark:bg-zinc-700/60 rounded-full mt-2.5 overflow-hidden">
                      <div
                        className="h-full bg-slate-900 dark:bg-zinc-100 rounded-full transition-all"
                        style={{ width: `${t.progress ?? (t.completed ? 100 : 25)}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {displayTasks.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400 dark:text-zinc-500">
                  No active deliverables assigned to this department yet.
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">
              {completedTasksCount} of {displayTasks.length} Completed ({taskCompletionRate}%)
            </span>
            <button
              onClick={() => setActiveTab('tasks')}
              className="text-xs font-semibold text-slate-900 dark:text-white hover:underline cursor-pointer flex items-center gap-1"
            >
              Full Kanban Board <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Squad Approvals & Expense Claims (Col 5) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pending Squad Approvals (Leaves & Shift Permissions) */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <CalendarCheck className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Squad Approval Queue</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Direct reports requiring manager approval</p>
                </div>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-mono border border-amber-200/50 dark:border-amber-800/40">
                {pendingSquadLeaves.length + pendingSquadPermissions.length} Pending
              </span>
            </div>

            {/* Segmented Queue Switcher */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-zinc-800/70 rounded-lg mb-3 text-xs">
              <button
                type="button"
                onClick={() => setApprovalQueueTab('leaves')}
                className={`flex-1 py-1 px-2.5 rounded-md font-medium transition-all text-center cursor-pointer ${
                  approvalQueueTab === 'leaves'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Leaves ({pendingSquadLeaves.length})
              </button>
              <button
                type="button"
                onClick={() => setApprovalQueueTab('permissions')}
                className={`flex-1 py-1 px-2.5 rounded-md font-medium transition-all text-center cursor-pointer flex items-center justify-center gap-1.5 ${
                  approvalQueueTab === 'permissions'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Shift Perms</span>
                {pendingSquadPermissions.length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {pendingSquadPermissions.length}
                  </span>
                )}
              </button>
            </div>

            {/* Leaves Queue Tab */}
            {approvalQueueTab === 'leaves' && (
              <div className="space-y-2">
                {pendingSquadLeaves.length > 0 ? (
                  pendingSquadLeaves.map((l: any) => (
                    <div
                      key={l.id}
                      className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{l.employeeName}</p>
                        <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                          {l.type} • {l.days}d • "{l.reason}"
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => approveLeaveRequest(l.id)}
                          className="w-6 h-6 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer transition-colors"
                          title="Approve"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                        <button
                          onClick={() => openRejectLeaveModal(l)}
                          className="w-6 h-6 rounded-md bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center justify-center cursor-pointer transition-colors"
                          title="Reject with remarks"
                        >
                          <X className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-xs text-slate-500 dark:text-zinc-400 bg-slate-50/60 dark:bg-zinc-800/30 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
                    No pending squad leave requests.
                  </div>
                )}
              </div>
            )}

            {/* Shift Permissions Queue Tab */}
            {approvalQueueTab === 'permissions' && (
              <div className="space-y-2">
                {pendingSquadPermissions.length > 0 ? (
                  pendingSquadPermissions.map((p: any) => {
                    const isLate = p.type === 'late_coming';
                    const applicantName = p.employee?.user?.name || p.employeeName || p.employeeId;
                    const dateFormatted = p.date ? new Date(p.date).toLocaleDateString('en-GB') : '';
                    const isRejecting = rejectingPermId === p.id;

                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {applicantName}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                                  isLate
                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                    : 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                                }`}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                {isLate ? 'Late Coming (+1h)' : 'Early Going (-1h)'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                              {dateFormatted} {p.expectedTime ? `• Expected: ${p.expectedTime}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-zinc-300 italic mt-0.5">
                              "{p.reason}"
                            </p>
                          </div>
                          {!isRejecting && (
                            <div className="flex items-center gap-1 shrink-0 pt-0.5">
                              <button
                                type="button"
                                onClick={() => handleApprovePermission(p.id)}
                                disabled={updatePermissionMutation.isPending}
                                className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                                title="Approve & Send to HR"
                              >
                                <Check className="w-3 h-3 stroke-[2.5]" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingPermId(p.id);
                                  setPermissionRejectReason('');
                                }}
                                disabled={updatePermissionMutation.isPending}
                                className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                                title="Reject with reason"
                              >
                                <X className="w-3 h-3 stroke-[2.5]" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {isRejecting && (
                          <div className="p-2 rounded-lg bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-2">
                            <input
                              type="text"
                              value={permissionRejectReason}
                              onChange={(e) => setPermissionRejectReason(e.target.value)}
                              placeholder="Reason for declining this permission..."
                              className="w-full text-xs px-2.5 py-1.5 rounded-md border border-rose-200 dark:border-rose-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-rose-500"
                              autoFocus
                            />
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingPermId(null);
                                  setPermissionRejectReason('');
                                }}
                                className="px-2 py-1 rounded text-[11px] font-medium text-slate-600 dark:text-zinc-400 hover:bg-slate-200 dark:hover:bg-zinc-800"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRejectPermission(p.id)}
                                disabled={updatePermissionMutation.isPending || !permissionRejectReason.trim()}
                                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                              >
                                Confirm Decline
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-4 text-center text-xs text-slate-500 dark:text-zinc-400 bg-slate-50/60 dark:bg-zinc-800/30 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
                    No pending squad shift permission requests.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Squad Expense Claims */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <CreditCard className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Squad Expense Claims</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Reimbursement submissions from squad</p>
                </div>
              </div>
              <span className="text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/40">
                {pendingSquadExpenses.length} Pending
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/30 border border-slate-100 dark:border-zinc-800 mb-3 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-600 dark:text-zinc-400">Pending Review Amount</span>
                <span className="text-slate-900 dark:text-white font-mono text-sm tabular-nums">
                  ₹{totalPendingExpenseAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Direct submissions requiring manager review before accounts disbursement.
              </p>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 text-slate-500 dark:text-zinc-400">
              <span>Direct voucher validation</span>
              <button
                onClick={() => setActiveTab('expenses')}
                className="text-xs font-medium text-slate-900 dark:text-white hover:underline cursor-pointer flex items-center gap-1"
              >
                Review Claims <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Squad Daily Activity Reports (DAR) */}
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Squad Activity Reports (DAR)</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Daily submissions from squad</p>
                </div>
              </div>
              <span className="text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded border border-blue-200/60 dark:border-blue-800/40 font-mono">
                {squadTodayDARs.length} / {squadEmployees.length} Filed
              </span>
            </div>

            <div className="space-y-2 mb-3">
              {squadTodayDARs.length > 0 ? (
                squadTodayDARs.slice(0, 4).map((dar) => (
                  <div
                    key={dar.id}
                    className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {dar.employeeName}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                        {dar.totalHoursWorked}h logged • {dar.summary || 'Daily activities filed'}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                        dar.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : dar.status === 'reviewed'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                          : dar.status === 'rejected'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {dar.status}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-slate-500 dark:text-zinc-400 bg-slate-50/60 dark:bg-zinc-800/30 rounded-lg">
                  <FileText className="w-4 h-4 text-slate-400 mx-auto mb-1" />
                  No squad DARs filed yet today. Staff have until 11:59 PM cutoff.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-zinc-800 text-slate-500 dark:text-zinc-400">
              <span className="font-mono text-[11px]">{squadTodayDARs.length} reports logged today</span>
              <button
                onClick={() => setActiveTab('dar')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer flex items-center gap-1 font-semibold"
              >
                Open DAR Hub <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeptManagerDashboard;


