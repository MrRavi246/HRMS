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
    deleteTask,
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
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12 px-2 sm:px-4">
      {/* ======================================================== */}
      {/* 0. HEADER: TITLE & TOP ACTIONS                           */}
      {/* ======================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              {currentUser.department || 'Department'} Squad Cockpit
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
              {activePercent}% Active Today
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Manage your direct squad deliverables, daily attendance presence and pending approval queues
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('tasks')}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/60 transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>Sprint Tasks</span>
          </button>
          <button
            onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Assign Task</span>
          </button>
        </div>
      </div>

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
        {/* Sleek Minimal Dark Hero Card (Col span 8) */}
        <div className="lg:col-span-8 bg-zinc-950 dark:bg-zinc-900 text-white rounded-xl border border-zinc-800 p-5 sm:p-6 shadow-2xs flex flex-col justify-between min-h-[220px]">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                {currentUser.department || 'Department'} Squad Operations
              </span>
              <span className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Squad Active
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white font-mono tabular-nums">
                {totalSquad} <span className="text-base font-sans font-medium text-zinc-400">Direct Reports</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-xl leading-relaxed">
                <span className="font-mono tabular-nums font-semibold">{inOfficeCount}</span> Present in Office • <span className="font-mono tabular-nums font-semibold">{remoteCount}</span> Remote WFH • <span className="font-mono tabular-nums font-semibold">{onLeaveCount}</span> On Leave • <span className="font-mono tabular-nums font-semibold">{activePercent}%</span> Active Today
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 mt-5">
            <button
              onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
              className="py-2 px-3.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assign Deliverable</span>
            </button>

            <button
              onClick={() => setActiveTab('tasks')}
              className="py-2 px-3.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Sprint Task Board</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            </button>

            {pendingSquadLeaves.length > 0 && (
              <button
                onClick={() => setActiveTab('leaves')}
                className="py-2 px-3.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Approve {pendingSquadLeaves.length} Squad Leave(s)</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('hierarchy')}
              className="py-2 px-3.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 text-zinc-400" />
              <span>Squad Hierarchy Tree</span>
            </button>
          </div>
        </div>

        {/* Squad Attendance Live Status (Col span 4) */}
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">Squad Roster Summary</h3>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400">{currentUser.department || 'Department'}</p>
              </div>
            </div>
            <span className="text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/40 tabular-nums font-mono">
              {activePercent}% Active
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 my-3 text-center">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <span className="text-[9px] font-medium text-slate-400 dark:text-zinc-500 block uppercase">In Office</span>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">{inOfficeCount}</p>
              <span className="text-[9px] text-slate-500 dark:text-zinc-400">On Premises</span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <span className="text-[9px] font-medium text-slate-400 dark:text-zinc-500 block uppercase">Remote</span>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-zinc-100 mt-0.5">{remoteCount}</p>
              <span className="text-[9px] text-slate-500 dark:text-zinc-400">WFH</span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-zinc-800">
              <span className="text-[9px] font-medium text-slate-400 dark:text-zinc-500 block uppercase">On Leave</span>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">{onLeaveCount}</p>
              <span className="text-[9px] text-slate-500 dark:text-zinc-400">Absent</span>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('attendance')}
            className="w-full py-1.5 px-3 rounded-lg bg-slate-50 dark:bg-zinc-800/60 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-medium text-[11px] border border-slate-200 dark:border-zinc-700 text-center transition-colors cursor-pointer"
          >
            Check Squad Attendance Logs →
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. SQUAD LIVE ROSTER + TEAM DELIVERABLES BOARD          */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Squad Member Status (Col span 5) */}
        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">Today's Squad Activity</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Punch-in timestamps & locations</p>
                </div>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 font-mono">{totalSquad} Reports</span>
            </div>

            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {squadAttendance.map((member) => (
                <div
                  key={member.id}
                  className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-3 hover:bg-slate-100/60 dark:hover:bg-zinc-800/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={member.avatar}
                      alt={member.name}
                      className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-zinc-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-medium text-slate-900 dark:text-zinc-100 truncate">{member.name}</p>
                        <span className="text-[9px] font-mono text-slate-500 dark:text-zinc-400 bg-white dark:bg-zinc-800 px-1 rounded border border-slate-200 dark:border-zinc-700">
                          {member.employeeCode}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">{member.role}</p>
                      <p className="text-[10px] text-slate-400 dark:text-zinc-500 flex items-center gap-1 mt-0.5 truncate">
                        <MapPin className="w-2.5 h-2.5 text-slate-400 dark:text-zinc-500" />
                        {member.location}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`text-[9px] font-medium px-1.5 py-0.2 rounded ${
                        member.status === 'In Office'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : member.status === 'Remote WFH'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {member.status}
                    </span>
                    <span className="text-[10px] font-mono font-medium text-slate-500 dark:text-zinc-400 block mt-0.5">
                      {member.checkIn}
                    </span>
                  </div>
                </div>
              ))}

              {squadAttendance.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400 dark:text-zinc-500">
                  No direct reports assigned to this squad roster yet.
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">{totalSquad} Member{totalSquad === 1 ? '' : 's'}</span>
            <button
              onClick={() => setActiveTab('employees')}
              className="text-xs font-medium text-slate-900 dark:text-zinc-100 hover:underline cursor-pointer"
            >
              Squad Directory →
            </button>
          </div>
        </div>

        {/* Squad Deliverables & Sprint Tasks (Col span 7) */}
        <div className="lg:col-span-7 bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <CheckSquare className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">Sprint Deliverables</h3>
                  <p className="text-[10px] text-slate-500 dark:text-zinc-400">Milestones & task progress</p>
                </div>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                className="text-xs font-medium py-1 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Delegate Task
              </button>
            </div>

            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {displayTasks.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 hover:bg-slate-100/60 dark:hover:bg-zinc-800/70 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[9px] font-medium uppercase px-1.5 py-0.2 rounded ${
                          t.priority === 'urgent'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                            : t.priority === 'high'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                        }`}
                      >
                        {t.priority}
                      </span>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">{t.title}</h4>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">Due {t.dueDate}</span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mb-2 leading-relaxed">{t.description}</p>

                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                        Assignee: <strong className="text-slate-800 dark:text-zinc-200">{t.assignedTo}</strong>
                      </span>
                      <span className="text-[10px] text-slate-400">•</span>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                        {t.subtasks.filter((s) => s.done).length}/{t.subtasks.length} Subtasks
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleTaskCompletion(t.id)}
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                          t.completed
                            ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100'
                        }`}
                      >
                        {t.completed ? '✓ Completed' : 'Mark Done'}
                      </button>

                      {t.completed && (
                        <button
                          type="button"
                          onClick={() => deleteTask(t.id)}
                          className="text-[10px] font-medium px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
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
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                        >
                          Sign-Off ↗
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1 bg-slate-200 dark:bg-zinc-700 rounded-full mt-2.5 overflow-hidden">
                    <div
                      className="h-full bg-zinc-900 dark:bg-zinc-100 rounded-full transition-all"
                      style={{ width: `${t.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">85% Sprint Completion</span>
            <button
              onClick={() => setActiveTab('tasks')}
              className="text-xs font-medium text-slate-900 dark:text-zinc-100 hover:underline cursor-pointer"
            >
              Kanban Board →
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. BOTTOM ROW: SQUAD APPROVALS & EXPENSE CLAIMS         */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Pending Squad Leave Approvals */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <CalendarCheck className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">Squad Approval Queue</h3>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 font-mono">
                {pendingSquadLeaves.length} Pending
              </span>
            </div>

            <div className="space-y-2">
              {pendingSquadLeaves.length > 0 ? (
                pendingSquadLeaves.map((l) => (
                  <div key={l.id} className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">{l.employeeName}</p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">{l.type} • {l.days}d • "{l.reason}"</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => approveLeaveRequest(l.id)}
                        className="w-6 h-6 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                        title="Approve"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <button
                        onClick={() => openRejectLeaveModal(l)}
                        className="w-6 h-6 rounded-md bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center justify-center cursor-pointer"
                        title="Reject with remarks"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-5 text-center text-xs text-slate-500 dark:text-zinc-400 bg-slate-50 dark:bg-zinc-800/40 rounded-lg">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
                  No pending squad leave requests.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Squad Claims & Reimbursements */}
        <div className="bg-white dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800 p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 flex items-center justify-center">
                  <CreditCard className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">Squad Expense Claims</h3>
              </div>
              <span className="text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/40">
                Active
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 mb-3 space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-600 dark:text-zinc-400">Pending Squad Claims</span>
                <span className="text-slate-900 dark:text-zinc-100 font-mono text-sm">₹24,500</span>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                Claims submitted by squad members awaiting review and manager sign-off.
              </p>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 text-slate-500 dark:text-zinc-400">
              <span>Review submitted vouchers</span>
              <button
                onClick={() => setActiveTab('expenses')}
                className="text-xs font-medium text-slate-900 dark:text-zinc-100 hover:underline cursor-pointer"
              >
                Review Claims →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeptManagerDashboard;
