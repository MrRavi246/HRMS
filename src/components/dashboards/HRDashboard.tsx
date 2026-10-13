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
  ArrowRight,
} from 'lucide-react';
import {
  useEmployeesQuery,
  useAttendanceQuery,
  useLeaveRequestsQuery,
  useExpenseClaimsQuery,
  useTasksQuery,
  useFaceSummaryQuery,
  useAttendancePermissionsQuery,
  useUpdatePermissionStatusMutation,
} from '../../hooks/useHRMSQueries';
import { calculateDailyWorkforceMetrics } from '../../utils/dashboardPayrollMetrics';
import { DailyWorkforcePayrollCards } from './DailyWorkforcePayrollCards';
import { HRWorkforceAnalytics } from './HRWorkforceAnalytics';
import { AttendanceTrendChart } from './AttendanceTrendChart';
import { ExpenseProofModal } from '../modals/ExpenseProofModal';

export const HRDashboard: React.FC = () => {
  const {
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

  // Queries
  const { data: dbEmployees = [] } = useEmployeesQuery();
  const { data: dbAttendance = [] } = useAttendanceQuery();
  const { data: dbLeaves = [] } = useLeaveRequestsQuery();
  const { data: dbExpenses = [] } = useExpenseClaimsQuery();
  const { data: dbTasks = [] } = useTasksQuery();
  const { data: faceSummary } = useFaceSummaryQuery();
  const { data: dbPermissions = [] } = useAttendancePermissionsQuery();
  const updatePermissionMutation = useUpdatePermissionStatusMutation();

  const [approvalTab, setApprovalTab] = useState<'leaves' | 'regularizations' | 'expenses' | 'permissions'>('leaves');
  const [selectedExpenseForProof, setSelectedExpenseForProof] = useState<any | null>(null);

  // Consolidate Data
  const employeesList = dbEmployees.length > 0 ? dbEmployees : contextEmployees;
  const attendanceList = dbAttendance.length > 0 ? dbAttendance : contextAttendance;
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

  const totalStaffCount = employeesList.length > 0 ? employeesList.length : 106;

  // Calculate Today's Metrics
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const dailyMetrics = useMemo(() => {
    return calculateDailyWorkforceMetrics(employeesList, attendanceList);
  }, [employeesList, attendanceList]);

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
    return attendanceList.filter(
      (a: any) => a.regularizationStatus === 'pending' || a.regularizationStatus === 'PENDING'
    );
  }, [attendanceList]);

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

  // Department Breakdown
  const departmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    employeesList.forEach((emp: any) => {
      const dept = emp.department || 'General';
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
              Company ID: CMK-PROJ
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

      {/* Face-Kiosk Biometric Status Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-500/[0.08] via-white to-blue-500/[0.05] dark:from-emerald-950/30 dark:via-zinc-900 dark:to-blue-950/20 border border-emerald-500/20 dark:border-emerald-500/20 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20 shadow-xs">
            <ScanFace className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 dark:text-white text-sm">
                Face-Kiosk Biometric Attendance
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Office Kiosk Sync
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              <strong className="text-emerald-600 dark:text-emerald-400">{faceSummary?.enrolledCount ?? 26} Enrolled</strong> in tablet kiosk •{' '}
              <strong className="text-amber-600 dark:text-amber-400">{faceSummary?.unenrolledCount ?? Math.max(0, totalStaffCount - 26)} Pending Enrollment</strong>
            </p>
          </div>
        </div>

        {/* Captured Profile Avatars Preview Strip & Action */}
        <div className="flex items-center gap-3 self-end md:self-auto">
          {faceSummary?.recentEnrollments && faceSummary.recentEnrollments.length > 0 && (
            <div className="hidden lg:flex items-center -space-x-2 mr-2">
              {faceSummary.recentEnrollments.slice(0, 4).map((rec) => (
                <div
                  key={rec.enrollmentId}
                  className="w-8 h-8 rounded-full ring-2 ring-white dark:ring-zinc-900 overflow-hidden shadow-xs"
                  title={`${rec.name} (Face Enrolled)`}
                >
                  {rec.avatar || rec.facePhotoUrl ? (
                    <img src={rec.facePhotoUrl || rec.avatar || ''} alt={rec.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-slate-300 flex items-center justify-center text-[10px] font-bold">
                      {rec.name.charAt(0)}
                    </div>
                  )}
                </div>
              ))}
              <span className="text-[11px] font-bold text-slate-400 ml-3">
                +{Math.max(0, (faceSummary.enrolledCount || 0) - 4)} more
              </span>
            </div>
          )}

          <button
            onClick={() => setActiveTab('face_auth')}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span>View Face-Kiosk Roster</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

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
            </p>
          </div>
        </div>
      </div>

      {/* Attendance Trend Chart (Last 7 / 30 Days) */}
      <AttendanceTrendChart />

      {/* 3. Daily Workforce & Analytics Component Strips */}
      <DailyWorkforcePayrollCards metrics={dailyMetrics} onNavigateTab={setActiveTab} hideTotalEmployees />
      <HRWorkforceAnalytics
        employees={employeesList}
        attendanceRecords={attendanceList}
        leaveRequests={leavesList}
        viewEmployeeDetail={viewEmployeeDetail}
        showToast={showToast}
        setActiveTab={setActiveTab}
      />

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
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                          Punch Fix
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Date: {reg.date} • Check In: {reg.checkIn || '--'} | Check Out: {reg.checkOut || '--'}
                      </p>
                      {reg.regularizationReason && (
                        <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                          "{reg.regularizationReason}"
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          approveRegularization(reg.id);
                          showToast('Punch regularization approved');
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        onClick={() => {
                          rejectRegularization(reg.id, 'Information incomplete');
                          showToast('Punch regularization rejected');
                        }}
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
