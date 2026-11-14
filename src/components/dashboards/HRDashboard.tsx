import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Users,
  Clock,
  CalendarCheck,
  FileText,
  UserPlus,
  GitFork,
  Check,
  X,
  TrendingUp,
  Paperclip,
  CheckCircle2,
  Building,
  CheckSquare,
  ScanFace,
  Award,
  ArrowRight,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { Avatar } from '../common/Avatar';
import {
  useEmployeesQuery,
  useAttendanceQuery,
  useAttendanceStatsQuery,
  useDashboardOverviewQuery,
  useLeaveRequestsQuery,
  useExpenseClaimsQuery,
  useTasksQuery,
  useAttendancePermissionsQuery,
  useUpdatePermissionStatusMutation,
  useUpdateRegularizationMutation,
  useProbationEmployeesQuery,
} from '../../hooks/useHRMSQueries';
import { calculateDailyWorkforceMetrics } from '../../utils/dashboardPayrollMetrics';
import { getActiveEmployees } from '../../utils/employeeScoping';
import { useISTDate } from '../../utils/istDate';
import { DailyWorkforcePayrollCards } from './DailyWorkforcePayrollCards';
import { HRWorkforceAnalytics } from './HRWorkforceAnalytics';
import { AttendanceTrendChart } from './AttendanceTrendChart';
import { ExpenseProofModal } from '../modals/ExpenseProofModal';
import { MyInterviewsCard } from './MyInterviewsCard';
import type { BackendEmployee } from '../../services/api';

export const HRDashboard: React.FC = () => {
  const {
    currentUser,
    activeRole,
    setModalState,
    showToast,
    leaveRequests: contextLeaves,
    attendanceRecords: contextAttendance,
    expenseClaims: contextExpenses,
    hrApproveLeave,
    openRejectLeaveModal,
    approveExpenseClaim,
    approveRegularization,
    rejectRegularization,
    viewEmployeeDetail,
    employees: contextEmployees,
    tasks: contextTasks = [],
    setActiveTab,
    dailyActivityReports = [],
  } = useHRMS();

  const todayStr = useISTDate();

  // Queries
  const { data: dbEmployees = [] } = useEmployeesQuery();
  const { data: overview, isLoading: isLoadingOverview, error: overviewError } = useDashboardOverviewQuery(true, todayStr);
  const { data: dbAttendanceStats } = useAttendanceStatsQuery(todayStr);
  const { data: dbTodayAttendance = [] } = useAttendanceQuery({
    startDate: todayStr,
    endDate: todayStr,
  });
  const { data: dbPendingRegularizations = [] } = useAttendanceQuery({
    regularizationStatus: 'pending',
  });
  const updateRegularizationMutation = useUpdateRegularizationMutation();
  const { data: dbLeaves = [] } = useLeaveRequestsQuery();
  const { data: dbExpenses = [] } = useExpenseClaimsQuery();
  const { data: dbTasks = [] } = useTasksQuery();
  const { data: dbPermissions = [] } = useAttendancePermissionsQuery();
  const { data: probationEmployees = [] } = useProbationEmployeesQuery();
  const updatePermissionMutation = useUpdatePermissionStatusMutation();

  const probationEndingSoon = useMemo(() => {
    return probationEmployees.filter((p: any) => p.daysLeft !== undefined && p.daysLeft <= 30);
  }, [probationEmployees]);

  const [approvalTab, setApprovalTab] = useState<'leaves' | 'regularizations' | 'expenses' | 'permissions'>('leaves');
  const [selectedExpenseForProof, setSelectedExpenseForProof] = useState<any | null>(null);

  // Consolidate Data (strictly active, reportable workforce - excludes terminated, resigned, and always-present)
  const rawEmployeesList = dbEmployees.length > 0 ? dbEmployees : contextEmployees;
  const employeesList = useMemo(() => getActiveEmployees<BackendEmployee>(rawEmployeesList as any), [rawEmployeesList]);
  const leavesList = dbLeaves.length > 0 ? dbLeaves : contextLeaves;
  const expensesList = dbExpenses.length > 0 ? dbExpenses : contextExpenses;
  const tasksList = dbTasks.length > 0 ? dbTasks : contextTasks;

  const pendingTasks = useMemo(() => {
    return tasksList.filter(
      (t: any) => t.status !== 'completed' && t.status !== 'closed' && !t.completed
    );
  }, [tasksList]);

  const completedTasks = useMemo(() => {
    return tasksList.filter(
      (t: any) => t.status === 'completed' || t.status === 'closed' || t.completed
    );
  }, [tasksList]);

  const totalStaffCount = employeesList.length > 0 ? employeesList.length : 114;

  // Calculate Today's Metrics directly bound to backend snapshot
  const snapshot = overview?.workforce || dbAttendanceStats;
  const dailyMetrics = useMemo(() => {
    return calculateDailyWorkforceMetrics(employeesList, dbTodayAttendance, snapshot, leavesList);
  }, [employeesList, dbTodayAttendance, snapshot, leavesList]);

  const presentPercentage = totalStaffCount > 0
    ? Math.round((dailyMetrics.presentEmployees / totalStaffCount) * 100)
    : 0;

  // Filter Pending HR Items: leaves forwarded from reporting managers awaiting HR sign-off
  const pendingLeaves = useMemo(() => {
    return leavesList.filter((l: any) => l.status === 'pending_hr' || l.status === 'pending');
  }, [leavesList]);

  const pendingExpenses = useMemo(() => {
    return expensesList.filter((e: any) => e.status === 'pending' || e.status === 'PENDING');
  }, [expensesList]);

  const pendingRegularizations = useMemo(() => {
    // 1. Direct server records with regularizationStatus: pending
    const directPending = (dbPendingRegularizations || []).filter(
      (a: any) => a.regularizationStatus === 'pending' || a.regularizationStatus === 'PENDING'
    );
    if (directPending.length > 0) return directPending;

    // 2. Fallback to today's records or context
    const fallbackList = dbTodayAttendance.length > 0 ? dbTodayAttendance : contextAttendance;
    return fallbackList.filter(
      (a: any) => a.regularizationStatus === 'pending' || a.regularizationStatus === 'PENDING'
    );
  }, [dbPendingRegularizations, dbTodayAttendance, contextAttendance]);

  const pendingPermissions = useMemo(() => {
    return (dbPermissions || []).filter((p: any) => p.status === 'pending');
  }, [dbPermissions]);

  const totalPendingApprovals =
    pendingLeaves.length + pendingExpenses.length + pendingRegularizations.length + pendingPermissions.length;

  // DAR Submissions count today
  const todayDARs = useMemo(() => {
    return dailyActivityReports.filter((d: any) => d.date && d.date.startsWith(todayStr));
  }, [dailyActivityReports, todayStr]);

  const darComplianceRate = totalStaffCount > 0
    ? Math.round((todayDARs.length / totalStaffCount) * 100)
    : 0;

  // Department Breakdown (normalized to avoid casing duplicates like Account vs ACCOUNT)
  const departmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    employeesList.forEach((emp: any) => {
      let dept = emp.department || 'General';
      const upper = dept.trim().toUpperCase();
      if (upper === 'ACCOUNT') dept = 'ACCOUNT';
      else if (upper === 'HR_ADMIN' || upper === 'HR & ADMIN' || upper === 'HR_ ADMIN') dept = 'HR _ADMIN';
      else if (upper === 'SALES' || upper === 'SALES & MARKETING' || upper === 'SALES_MARKETING') dept = 'SALES_MARKETING';
      else if (upper === 'QC' || upper === 'QA' || upper === 'QC / QA' || upper === 'QCQA') dept = 'QC_QA';
      else dept = upper;
      counts[dept] = (counts[dept] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [employeesList]);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Bar with Quick HR Operations */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
              HR Operations Console
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              Company ID: {currentUser?.companyId || 'comp-cmk-01'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 mt-1">
            People Management & Operations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('dar')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>DAR Reports</span>
          </button>

          <button
            onClick={() => setActiveTab('hierarchy')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <GitFork className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
            <span>Org Hierarchy</span>
          </button>

          <button
            onClick={() => setActiveTab('face_auth')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Face-Kiosk Roster</span>
          </button>

          {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
            <button
              onClick={() => setModalState((prev: any) => ({ ...prev, addEmployee: true }))}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-slate-800 dark:hover:bg-zinc-200 flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* Assigned Interviews Hero Widget (shown only if HR has interview assignments) */}
      <MyInterviewsCard />

      {/* 2. Top Metric Cards Row (3 Core HR KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Total Workforce */}
        <div
          onClick={() => setActiveTab('employees')}
          className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view Staff Directory"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Total Workforce</span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">
              {totalStaffCount}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-slate-600 dark:text-zinc-400" />
              <span>Across {departmentCounts.length} active departments</span>
            </p>
          </div>
        </div>

        {/* Card 2: Task Management (Replaced Today's Attendance) */}
        <div
          onClick={() => setActiveTab('tasks')}
          className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to open Task Management"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Task Management</span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <CheckSquare className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">
              {pendingTasks.length}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 flex items-center gap-1.5">
              <span>{completedTasks.length} completed</span>
              <span>•</span>
              <span>{tasksList.length} total tasks</span>
            </p>
          </div>
        </div>

        {/* Card 3: Pending HR Approvals */}
        <div
          onClick={() => setApprovalTab('leaves')}
          className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200/80 dark:border-zinc-800 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view HR Approvals Queue"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Pending HR Approvals</span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-bold text-slate-900 dark:text-zinc-100 font-mono tabular-nums">
              {totalPendingApprovals}
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              {pendingLeaves.length} leaves • {pendingRegularizations.length} punches • {pendingExpenses.length} claims
              {pendingPermissions.length > 0 ? ` • ${pendingPermissions.length} permissions` : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Probation Evaluations & Confirmation Alert Card */}
      {probationEmployees.length > 0 && (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-amber-200 dark:border-amber-900/50 shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">
                    Probation Review & Confirmation Tracker
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {probationEmployees.length} on probation
                  </span>
                  {probationEndingSoon.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 animate-pulse">
                      {probationEndingSoon.length} due soon (≤ 30d)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Employees on 3-month probation with zero leave entitlement. Confirm to unlock 18 days annual leave.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('employees')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer self-start sm:self-auto inline-flex items-center gap-1.5 shrink-0"
            >
              <span>View Employee Directory</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {probationEmployees.slice(0, 6).map((emp: any) => {
              const days = emp.daysLeft;
              const isUrgent = days !== undefined && days <= 7;
              return (
                <div
                  key={emp.id}
                  onClick={() => {
                    const targetEmp =
                      (dbEmployees.length > 0 ? dbEmployees : contextEmployees).find(
                        (e: any) => e.id === emp.id
                      ) || ({
                        id: emp.id,
                        employee_code: emp.employeeCode || emp.id,
                        name: emp.name,
                        email: emp.email || '',
                        avatar: '',
                        department: emp.department || '',
                        designation: emp.designation || '',
                        branch: '',
                        reporting_manager: '',
                        joining_date: '',
                        phone: '',
                        shift: '',
                        status: 'active',
                        role: 'employee',
                      } as unknown as BackendEmployee);
                    viewEmployeeDetail(targetEmp);
                  }}
                  className="p-3 rounded-xl border border-slate-100 dark:border-zinc-800 hover:border-amber-300 dark:hover:border-amber-700/60 bg-slate-50/50 dark:bg-zinc-800/40 hover:bg-amber-50/30 transition-all cursor-pointer group flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 transition-colors">
                      {emp.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                      {emp.designation || 'Staff'} • {emp.department}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                      Ends: {emp.probationEndDate ? String(emp.probationEndDate).split('T')[0] : 'N/A'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        days === undefined
                          ? 'bg-slate-100 text-slate-600'
                          : days < 0
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300/60'
                          : days === 0
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 animate-pulse'
                          : isUrgent
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60'
                          : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      <span>
                        {days === undefined
                          ? 'Probation'
                          : days < 0
                          ? 'Overdue'
                          : days === 0
                          ? 'Due Today'
                          : `${days}d left`}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Attendance Trend Chart (Last 7 / 30 Days) */}
      <AttendanceTrendChart />

      {/* 3. Daily Workforce & Analytics Component Strips */}
      <DailyWorkforcePayrollCards
        metrics={dailyMetrics}
        isLoading={isLoadingOverview}
        error={overviewError}
        onNavigateTab={setActiveTab}
        hideTotalEmployees
      />
      <HRWorkforceAnalytics
        employees={employeesList}
        attendanceRecords={dbTodayAttendance}
        leaveRequests={leavesList}
        viewEmployeeDetail={viewEmployeeDetail}
        showToast={showToast}
        setActiveTab={setActiveTab}
      />

      {/* Dedicated Daily Activity Reports (DAR) Tracking Section */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                <FileText className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Daily Activity Reports (DAR) Tracking & Compliance
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100/80 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                Cutoff: 11:59 PM
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              Individual employee filings, verification status, supervisor reviews, and departmental submission rates
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('dar')}
              className="text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Open DAR Console & Pending List</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 4 DAR Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div
            onClick={() => setActiveTab('dar')}
            className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-800/50 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-800 dark:text-blue-300">SUBMITTED TODAY</span>
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {overview?.dar?.submittedToday ?? todayDARs.length}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                / {overview?.dar?.expectedToday ?? totalStaffCount}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-blue-700 dark:text-blue-400 font-semibold">
              {overview?.dar?.complianceRate ?? darComplianceRate}% on-time submission rate
            </div>
          </div>

          <div
            onClick={() => setActiveTab('dar')}
            className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">PENDING (MISSING)</span>
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {overview?.dar?.notSubmitted ?? Math.max(0, totalStaffCount - todayDARs.length)}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                employees
              </span>
            </div>
            <div className="mt-2 text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
              Awaiting 11:59 PM cutoff
            </div>
          </div>

          <div
            onClick={() => setActiveTab('dar')}
            className="p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-800 dark:text-rose-300">LATE SUBMISSIONS</span>
              <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform">
                <AlertCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {overview?.dar?.late ?? 0}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                past cutoff
              </span>
            </div>
            <div className="mt-2 text-[11px] text-rose-700 dark:text-rose-400 font-semibold">
              Submitted past cutoff
            </div>
          </div>

          <div
            onClick={() => setActiveTab('dar')}
            className="p-4 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-800/50 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-800 dark:text-purple-300">REJECTED / REVISION</span>
              <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform">
                <XCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {overview?.dar?.rejected ?? 0}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                reports
              </span>
            </div>
            <div className="mt-2 text-[11px] text-purple-700 dark:text-purple-400 font-semibold">
              Awaiting revision
            </div>
          </div>
        </div>

        {/* Recent Submissions Strip */}
        {overview?.dar?.latestSubmissions && overview.dar.latestSubmissions.length > 0 && (
          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-800/20 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">Recent Employee Submissions</span>
              <button
                onClick={() => setActiveTab('dar')}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                View all in DAR Console
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {overview.dar.latestSubmissions.slice(0, 4).map((sub: any) => (
                <div key={sub.id} className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 flex items-center gap-2">
                  <Avatar src={sub.avatar} name={sub.employeeName} className="w-7 h-7 rounded-full shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{sub.employeeName}</p>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">{sub.department} • {sub.totalHoursWorked || 8}h</p>
                  </div>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                    sub.status === 'approved' || sub.status === 'reviewed' ? 'bg-emerald-100 text-emerald-800' :
                    sub.status === 'late' ? 'bg-rose-100 text-rose-800' :
                    sub.status === 'rejected' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                  }`}>
                    {sub.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Core HR Action Center: Approvals & Department Headcount */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: HR Approvals Queue */}
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800/80 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <span>HR Approvals Queue</span>
                {totalPendingApprovals > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                    {totalPendingApprovals} pending
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Action pending leave applications, punch regularizations, and expense reimbursements.
              </p>
            </div>

            {/* Approval Filter Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
              <button
                onClick={() => setApprovalTab('leaves')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  approvalTab === 'leaves'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                }`}
              >
                Leaves ({pendingLeaves.length})
              </button>

              <button
                onClick={() => setApprovalTab('regularizations')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  approvalTab === 'regularizations'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                }`}
              >
                Punches ({pendingRegularizations.length})
              </button>

              <button
                onClick={() => setApprovalTab('expenses')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  approvalTab === 'expenses'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                }`}
              >
                Expenses ({pendingExpenses.length})
              </button>

              <button
                onClick={() => setApprovalTab('permissions')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  approvalTab === 'permissions'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
                }`}
              >
                1-Hr Permissions ({pendingPermissions.length})
              </button>
            </div>
          </div>

          {/* TAB 1: PENDING LEAVES */}
          {approvalTab === 'leaves' && (
            <div className="space-y-3">
              {pendingLeaves.length === 0 ? (
                <div className="py-12 text-center text-slate-500 dark:text-zinc-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-xs font-medium">All leave applications processed!</p>
                </div>
              ) : (
                pendingLeaves.map((leave: any) => (
                  <div
                    key={leave.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-zinc-100">
                          {leave.employeeName || leave.employeeId}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
                          {leave.type || 'Leave'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        {leave.startDate} to {leave.endDate} • {leave.days || 1} day(s)
                      </p>
                      {leave.reason && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                          "{leave.reason}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => hrApproveLeave(leave.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        onClick={() => openRejectLeaveModal(leave)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 dark:hover:bg-zinc-600 text-slate-700 dark:text-zinc-200 flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: PENDING REGULARIZATIONS */}
          {approvalTab === 'regularizations' && (
            <div className="space-y-3">
              {pendingRegularizations.length === 0 ? (
                <div className="py-12 text-center text-slate-500 dark:text-zinc-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-xs font-medium">No pending punch regularization requests!</p>
                </div>
              ) : (
                pendingRegularizations.map((reg: any) => (
                  <div
                    key={reg.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-zinc-100">
                          {reg.employeeName || reg.employeeId}
                        </span>
                        {reg.employeeCode && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            ({reg.employeeCode})
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                          Punch Fix
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Date: <strong>{reg.date}</strong> • Check In: <strong>{reg.punchIn || reg.checkIn || '--'}</strong> | Check Out: <strong>{reg.punchOut || reg.checkOut || '--'}</strong>
                      </p>
                      {reg.regularizationReason && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                          "{reg.regularizationReason}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          try {
                            await updateRegularizationMutation.mutateAsync({ id: reg.id, status: 'approved' });
                            approveRegularization(reg.id);
                            showToast('Punch regularization approved');
                          } catch (err: any) {
                            showToast(err?.message || 'Failed to approve regularization');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        onClick={async () => {
                          try {
                            await updateRegularizationMutation.mutateAsync({ id: reg.id, status: 'rejected' });
                            rejectRegularization(reg.id, 'Information incomplete');
                            showToast('Punch regularization rejected');
                          } catch (err: any) {
                            showToast(err?.message || 'Failed to reject regularization');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 dark:hover:bg-zinc-600 text-slate-700 dark:text-zinc-200 flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: PENDING EXPENSES */}
          {approvalTab === 'expenses' && (
            <div className="space-y-3">
              {pendingExpenses.length === 0 ? (
                <div className="py-12 text-center text-slate-500 dark:text-zinc-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-xs font-medium">All expense claims processed!</p>
                </div>
              ) : (
                pendingExpenses.map((exp: any) => (
                  <div
                    key={exp.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-zinc-100">
                          {exp.employeeName || exp.employeeId}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                          ₹{exp.amount}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Category: {exp.category} • Date: {exp.date}
                      </p>
                      {exp.description && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                          "{exp.description}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {exp.proofUrl && (
                        <button
                          onClick={() => setSelectedExpenseForProof(exp)}
                          className="p-1.5 rounded-lg bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-300 cursor-pointer"
                          title="View Proof Receipt"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        onClick={() => {
                          approveExpenseClaim(exp.id);
                          showToast('Expense claim approved');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: PENDING 1-HR SHIFT PERMISSIONS */}
          {approvalTab === 'permissions' && (
            <div className="space-y-3">
              {pendingPermissions.length === 0 ? (
                <div className="py-12 text-center text-slate-500 dark:text-zinc-400 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-xs font-medium">All Early Going & Late Coming permissions processed!</p>
                </div>
              ) : (
                pendingPermissions.map((perm: any) => (
                  <div
                    key={perm.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-zinc-100">
                          {perm.employee?.user?.name || perm.employee?.employeeCode || 'Employee'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            perm.type === 'early_going'
                              ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                              : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {perm.type === 'early_going' ? 'Early Going (-1h)' : 'Late Coming (+1h)'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          ({perm.durationMinutes} min)
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Date: <strong>{new Date(perm.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</strong> • Expected: <strong>{perm.expectedTime || '1 hr'}</strong>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Shift: {perm.shiftTiming || perm.employee?.shift || '09:30 AM - 06:30 PM'}
                      </p>
                      {perm.reason && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                          "{perm.reason}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={async () => {
                          try {
                            await updatePermissionMutation.mutateAsync({ id: perm.id, status: 'approved' });
                            showToast('Shift permission approved');
                          } catch (e: any) {
                            showToast('Failed to approve permission');
                          }
                        }}
                        disabled={updatePermissionMutation.isPending}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        onClick={async () => {
                          try {
                            await updatePermissionMutation.mutateAsync({
                              id: perm.id,
                              status: 'rejected',
                              rejectionReason: 'Declined by HR',
                            });
                            showToast('Shift permission rejected');
                          } catch (e: any) {
                            showToast('Failed to reject permission');
                          }
                        }}
                        disabled={updatePermissionMutation.isPending}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 dark:hover:bg-zinc-600 text-slate-700 dark:text-zinc-200 flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Col: Department Distribution */}
        <div className="bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80 pb-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
              <Building className="w-4 h-4 text-blue-600" />
              <span>Department Headcount</span>
            </h2>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              {departmentCounts.length} Depts
            </span>
          </div>

          <div className="space-y-3">
            {departmentCounts.slice(0, 6).map(([dept, count]) => {
              const pct = Math.round((count / totalStaffCount) * 100);
              return (
                <div key={dept} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-zinc-200">{dept}</span>
                    <span className="text-slate-500 dark:text-zinc-400">{count} staff ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-600 dark:bg-blue-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={() => setActiveTab('employees')}
            className="w-full py-2.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700 transition-all cursor-pointer text-center"
          >
            View All Employees Directory ↗
          </button>
        </div>
      </div>

      {/* Lightbox for Expense Proof Uploads */}
      {selectedExpenseForProof && (
        <ExpenseProofModal
          isOpen={Boolean(selectedExpenseForProof)}
          claim={selectedExpenseForProof}
          onClose={() => setSelectedExpenseForProof(null)}
        />
      )}
    </div>
  );
};
