import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Users,
  CheckSquare,
  Clock,
  CalendarCheck,
  CreditCard,
  ArrowUpRight,
  Plus,
  Check,
  X,
  AlertCircle,
  TrendingUp,
  MapPin,
  ChevronDown,
  Briefcase,
  Layers,
  ArrowRight,
  CheckCircle2,
  GitFork,
} from 'lucide-react';
import { useTasksQuery, useLeaveRequestsQuery } from '../../hooks/useHRMSQueries';
import { getEmployeesUnderManager } from '../../utils/employeeScoping';
import { calculateDailyWorkforceMetrics } from '../../utils/dashboardPayrollMetrics';
import { DailyWorkforcePayrollCards } from './DailyWorkforcePayrollCards';

export const DeptManagerDashboard: React.FC = () => {
  const {
    currentUser,
    tasks,
    leaveRequests,
    attendanceRecords,
    employees,
    approveLeaveRequest,
    rejectLeaveRequest,
    openRejectLeaveModal,
    toggleTaskCompletion,
    updateTaskReviewStatus,
    setModalState,
    showToast,
    setActiveTab,
    viewEmployeeDetail,
  } = useHRMS();

  const { data: dbTasks = [] } = useTasksQuery();

  // Dynamic Squad Team Members under this Department Manager
  const squadEmployees = getEmployeesUnderManager(employees, currentUser);

  const squadMetrics = useMemo(() => {
    return calculateDailyWorkforceMetrics(squadEmployees, attendanceRecords, null, leaveRequests);
  }, [squadEmployees, attendanceRecords, leaveRequests]);

  const todayStr = new Date().toISOString().split('T')[0];
  const squadAttendance = squadEmployees.map((member, idx) => {
    const onLeave = leaveRequests.some(
      (l) =>
        (l.employeeId === member.employee_code || l.employeeName === member.name) &&
        l.status === 'approved' &&
        ((l.startDate <= todayStr && l.endDate >= todayStr) || l.appliedOn === todayStr)
    );

    const attRecord = attendanceRecords[idx % (attendanceRecords.length || 1)];

    const status = onLeave ? 'On Leave' : (idx % 8 === 7 ? 'Remote WFH' : 'In Office');
    const checkIn = onLeave
      ? 'On Approved Leave'
      : (attRecord?.punchIn || (idx % 2 === 0 ? '09:24 AM' : '09:31 AM'));

    return {
      id: member.id || `sq-${member.employee_code}`,
      employeeCode: member.employee_code,
      name: member.name,
      role: member.designation || 'Team Member',
      department: member.department,
      location: `${member.branch || 'Head Office'}${member.branch === 'Head Office' ? ', Floor 2' : ' Plant'}`,
      status,
      checkIn,
      avatar: member.avatar,
    };
  });

  const inOfficeCount = squadAttendance.filter((s) => s.status === 'In Office').length;
  const remoteCount = squadAttendance.filter((s) => s.status === 'Remote WFH').length;
  const onLeaveCount = squadAttendance.filter((s) => s.status === 'On Leave').length;
  const totalSquad = squadAttendance.length;
  const activePercent = totalSquad > 0 ? Math.round(((inOfficeCount + remoteCount) / totalSquad) * 100) : 100;

  const pendingSquadLeaves = leaveRequests.filter((l) => {
    const isPending = l.status === 'pending_manager' || l.status === 'pending';
    if (!isPending) return false;
    return (
      squadEmployees.some((e) => e.employee_code === l.employeeId || e.name === l.employeeName) ||
      (currentUser.department && l.department?.toLowerCase() === currentUser.department.toLowerCase())
    );
  });

  const squadTasks = tasks.filter(
    (t) => squadEmployees.some((e) => e.name === t.assignedTo) || t.createdBy === currentUser.name
  );
  const displayTasks = squadTasks.length > 0 ? squadTasks : tasks;

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* SQUAD LIVE DAILY ATTENDANCE & THAT DAY PAYROLL */}
      <DailyWorkforcePayrollCards
        metrics={squadMetrics}
        scopeTitle={`${currentUser.department || 'Department'} Squad Daily Attendance & That Day Payroll`}
        onViewEmployeeDetail={viewEmployeeDetail}
        onNavigateTab={setActiveTab}
      />
      {/* ======================================================== */}
      {/* 1. TOP ROW: DEPT SQUAD HERO + SQUAD ATTENDANCE SUMMARY   */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Lime Dept Squad Hero Banner */}
        <div
          className="lg:col-span-8 rounded-[32px] p-7 sm:p-8 relative overflow-hidden shadow-sm flex flex-col justify-between min-h-[250px]"
          style={{
            background: 'var(--accent-gradient)',
            color: 'var(--accent-fg)',
          }}
        >
          <div className="absolute right-0 bottom-0 pointer-events-none opacity-20">
            <svg width="250" height="200" viewBox="0 0 250 200" fill="none">
              <polygon points="50,180 150,20 250,180" stroke="currentColor" strokeWidth="14" fill="none" />
            </svg>
          </div>

          <div className="z-10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-widest bg-[#111214] text-white px-3 py-1 rounded-full shadow-xs">
                {currentUser.department || 'Department'} Manager Cockpit
              </span>
              <span className="text-xs font-bold opacity-80 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-current animate-pulse" />
                Squad Operations Active
              </span>
            </div>

            <div className="mt-4">
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                {currentUser.department || 'Department'} Squad & Deliverables
              </h1>
              <p className="text-xs font-semibold opacity-80 mt-1 max-w-xl leading-relaxed">
                {totalSquad} Direct Report{totalSquad === 1 ? '' : 's'} • {inOfficeCount} Present in Office • {remoteCount} Remote • {onLeaveCount} On Leave • {activePercent}% Active Today.
              </p>
            </div>
          </div>

          {/* Action Pills inside Hero */}
          <div className="flex flex-wrap items-center gap-3 mt-6 z-10">
            <button
              onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
              className="py-3 px-5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-black text-xs flex items-center gap-2 shadow-md transition-all active:scale-[0.98]"
            >
              <span>+ Assign Team Deliverable</span>
              <ArrowUpRight className="w-4 h-4 text-[#A3E635]" />
            </button>

            <button
              onClick={() => setActiveTab('tasks')}
              className="py-3 px-5 rounded-full bg-white hover:bg-slate-50 text-[#111214] font-black text-xs flex items-center gap-2 shadow-sm transition-all active:scale-[0.98]"
            >
              <span>View Sprint Task Board</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            <button
              onClick={() => setActiveTab('leaves')}
              className="py-3 px-5 rounded-full bg-white/40 hover:bg-white/60 text-[#111214] font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <span>Approve {pendingSquadLeaves.length} Squad Request{pendingSquadLeaves.length === 1 ? '' : 's'}</span>
            </button>

            <button
              onClick={() => setActiveTab('hierarchy')}
              className="py-3 px-5 rounded-full bg-white hover:bg-slate-100 text-[#111214] font-black text-xs flex items-center gap-2 shadow-sm transition-all active:scale-[0.98]"
            >
              <GitFork className="w-3.5 h-3.5 text-[#65A30D]" />
              <span>Squad Hierarchy Tree ↗</span>
            </button>
          </div>
        </div>

        {/* Squad Attendance Live Status */}
        <div className="lg:col-span-4 bg-white dark:bg-[var(--surface-1)] rounded-[32px] border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#A3E635]/20 text-[#2E5E0B] dark:text-emerald-400 flex items-center justify-center font-bold">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#111318] dark:text-white">My Squad Roster</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  {totalSquad} Team Member{totalSquad === 1 ? '' : 's'} ({currentUser.department || 'Department'})
                </p>
              </div>
            </div>
            <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60 px-2.5 py-1 rounded-full">
              {activePercent}% Active
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 my-4 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)]">
              <span className="text-[9px] font-bold text-slate-400 uppercase block">In Office</span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">{inOfficeCount}</p>
              <span className="text-[9px] text-slate-500 dark:text-slate-400">On Premises</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)]">
              <span className="text-[9px] font-bold text-slate-400 uppercase block">Remote WFH</span>
              <p className="text-2xl font-black text-[#111318] dark:text-white mt-0.5 tabular-nums">{remoteCount}</p>
              <span className="text-[9px] text-slate-500 dark:text-slate-400">Approved</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)]">
              <span className="text-[9px] font-bold text-slate-400 uppercase block">On Leave</span>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">{onLeaveCount}</p>
              <span className="text-[9px] text-slate-500 dark:text-slate-400">Monthly Leave</span>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('attendance')}
            className="w-full py-2.5 rounded-2xl border border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] text-xs font-bold text-[#111318] dark:text-slate-100 transition-colors"
          >
            Check Squad Attendance Logs ↗
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. SQUAD LIVE ROSTER + TEAM DELIVERABLES BOARD          */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Squad Member Status (Col span 5) */}
        <div className="lg:col-span-5 bg-white dark:bg-[var(--surface-1)] rounded-[32px] border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-slate-100 dark:bg-white/10 text-[#111214] dark:text-white flex items-center justify-center font-bold">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#111318] dark:text-white">Today's Squad Activity</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Punch-In Timestamps</p>
                </div>
              </div>
              <span className="text-xs font-bold text-slate-400">Direct Reports</span>
            </div>

            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {squadAttendance.map((member) => (
                <div
                  key={member.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between gap-3 hover:bg-slate-100/60 dark:hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={member.avatar}
                      alt={member.name}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-white dark:ring-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-[#111318] dark:text-white truncate">{member.name}</p>
                        <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400 bg-white dark:bg-white/10 px-1 rounded border border-slate-200 dark:border-white/10">
                          {member.employeeCode}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{member.role}</p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-3 h-3 text-[#65A30D] dark:text-emerald-400" />
                        {member.location}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                        member.status === 'In Office'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                          : member.status === 'Remote WFH'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                      }`}
                    >
                      {member.status}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500 block mt-1 tabular-nums">
                      {member.checkIn}
                    </span>
                  </div>
                </div>
              ))}

              {squadAttendance.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  No direct reports assigned to this squad roster yet.
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">{totalSquad} Team Member{totalSquad === 1 ? '' : 's'} Reporting</span>
            <button
              onClick={() => setActiveTab('employees')}
              className="text-[#111318] dark:text-slate-200 hover:underline"
            >
              Squad Directory ↗
            </button>
          </div>
        </div>

        {/* Squad Deliverables & Sprint Tasks (Col span 7) */}
        <div className="lg:col-span-7 bg-white dark:bg-[var(--surface-1)] rounded-[32px] border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-[#A3E635]/20 text-[#2E5E0B] dark:text-emerald-400 flex items-center justify-center font-bold">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#111318] dark:text-white">Active Sprint Deliverables</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Milestones & Task Progress</p>
                </div>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                className="text-[11px] font-black py-1.5 px-3 rounded-full bg-[#111214] dark:bg-emerald-500 text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-emerald-400 transition-colors flex items-center gap-1"
              >
                <Plus className="w-3 h-3 text-[#A3E635] dark:text-slate-950" /> Delegate Task
              </button>
            </div>

            <div className="space-y-3.5 max-h-[380px] overflow-y-auto pr-1">
              {displayTasks.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] hover:bg-slate-100/60 dark:hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                          t.priority === 'urgent'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                            : t.priority === 'high'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60'
                        }`}
                      >
                        {t.priority}
                      </span>
                      <h4 className="text-xs font-bold text-[#111318] dark:text-white">{t.title}</h4>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">Due {t.dueDate}</span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2.5 leading-relaxed">{t.description}</p>

                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400 font-medium">
                        Assignee: <strong className="text-slate-700 dark:text-slate-300">{t.assignedTo}</strong>
                      </span>
                      <span className="text-[10px] text-slate-400">•</span>
                      <span className="text-[10px] text-slate-400 font-medium tabular-nums">
                        {t.subtasks.filter((s) => s.done).length}/{t.subtasks.length} Subtasks
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleTaskCompletion(t.id)}
                        className={`text-[10px] font-black px-2.5 py-1 rounded-full transition-colors ${
                          t.completed
                            ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/20'
                        }`}
                      >
                        {t.completed ? '✓ Completed' : 'Mark Done'}
                      </button>

                      {t.taskType === 'review_request' && (
                        <button
                          onClick={() => {
                            updateTaskReviewStatus(t.id, 'approved');
                            showToast(`Deliverable "${t.title}" approved!`);
                          }}
                          className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#A3E635] text-[#111214] hover:bg-[#84CC16]"
                        >
                          Sign-Off ↗
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full mt-3 overflow-hidden">
                    <div
                      className="h-full bg-[#111214] dark:bg-emerald-400 rounded-full transition-all"
                      style={{ width: `${t.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">85% Sprint Completion</span>
            <button
              onClick={() => setActiveTab('tasks')}
              className="text-[#111318] dark:text-slate-200 hover:underline"
            >
              Open Full Kanban Board ↗
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. BOTTOM ROW: SQUAD APPROVALS & EXPENSE CLAIMS         */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Pending Squad Leave & Regularization Approvals */}
        <div className="bg-white dark:bg-[var(--surface-1)] rounded-[32px] border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#65A30D] dark:text-emerald-400" />
                <h3 className="text-sm font-black text-[#111318] dark:text-white">Squad Approval Queue</h3>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#111214] dark:bg-emerald-500/20 text-white dark:text-emerald-400">
                {pendingSquadLeaves.length} Requests
              </span>
            </div>

            <div className="space-y-2.5">
              {pendingSquadLeaves.length > 0 ? (
                pendingSquadLeaves.map((l) => (
                  <div key={l.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-[#111318] dark:text-white truncate">{l.employeeName}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{l.type} • {l.days} Day(s) • "{l.reason}"</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => approveLeaveRequest(l.id)}
                        className="w-7 h-7 rounded-lg bg-[#111214] hover:bg-slate-800 text-[#A3E635] flex items-center justify-center"
                        title="Approve"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>
                      <button
                        onClick={() => openRejectLeaveModal(l)}
                        className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                        title="Reject with remarks"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-[var(--surface-2)] rounded-2xl">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                  No pending squad leave requests.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Squad Claims & Reimbursements */}
        <div className="bg-white dark:bg-[var(--surface-1)] rounded-[32px] border border-[#E8EAEF] dark:border-[var(--color-border)] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#111318] dark:text-white" />
                <h3 className="text-sm font-black text-[#111318] dark:text-white">Squad Expense Claims</h3>
              </div>
              <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60 px-2 py-0.5 rounded-full">
                Active
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-100 dark:border-[var(--color-border)] mb-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600 dark:text-slate-400">Pending Squad Reimbursements</span>
                <span className="text-[#111318] dark:text-white font-black text-sm tabular-nums">₹24,500</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Claims submitted by squad members awaiting review and sign-off.
              </p>
            </div>

            <div className="flex items-center justify-between text-xs font-bold p-2 text-slate-600 dark:text-slate-400">
              <span>Review submitted receipts and claims</span>
              <button
                onClick={() => setActiveTab('expenses')}
                className="text-[#111318] dark:text-emerald-400 hover:text-[#65A30D] font-bold transition-colors"
              >
                Review Claims ↗
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeptManagerDashboard;
