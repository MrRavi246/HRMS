import React, { useState } from 'react';
import { DailyWorkforcePayrollMetrics } from '../../utils/dashboardPayrollMetrics';
import { BackendEmployee } from '../../services/api';
import type { AttendanceTabType } from '../modals/TodayAttendanceModal';

const TodayAttendanceModal = React.lazy(() =>
  import('../modals/TodayAttendanceModal').then((m) => ({ default: m.TodayAttendanceModal }))
);

interface WorkforceOverviewProps {
  metrics: DailyWorkforcePayrollMetrics;
  branchCount?: number;
  pendingLeavesCount?: number;
  monthlyCTC?: string;
  ctcPeriod?: string;
  newJoinersCount?: number;
  onViewEmployeeDetail?: (emp: BackendEmployee) => void;
  onNavigateTab?: (tab: string) => void;
  onViewAllStaff?: () => void;
}

export const WorkforceOverview: React.FC<WorkforceOverviewProps> = React.memo(({
  metrics,
  branchCount = 6,
  pendingLeavesCount = 3,
  monthlyCTC = '₹1.84 crore',
  ctcPeriod = 'Sep run · 30 Sep',
  newJoinersCount = 6,
  onViewEmployeeDetail,
  onNavigateTab,
  onViewAllStaff,
}) => {
  const [modalTab, setModalTab] = useState<AttendanceTabType | null>(null);

  // Percentages with graceful zero checks
  const presentPct =
    metrics.totalEmployees > 0
      ? Math.round((metrics.presentEmployees / metrics.totalEmployees) * 100)
      : 0;

  const latePct =
    metrics.totalEmployees > 0
      ? ((metrics.lateEmployees / metrics.totalEmployees) * 100).toFixed(1)
      : '0';

  const onLeavePct =
    metrics.totalEmployees > 0
      ? ((metrics.onLeaveEmployees / metrics.totalEmployees) * 100).toFixed(1)
      : '0';

  const absentPct =
    metrics.totalEmployees > 0
      ? ((metrics.absentEmployees / metrics.totalEmployees) * 100).toFixed(1)
      : '0';

  // Format header date nicely (e.g. "Sun, 11 Oct 2026") in IST
  const today = new Date();
  const dateFormatted = today.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const monthName = today.toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata', month: 'long' });

  const handleCardClick = (type: 'total' | 'present' | 'late' | 'on_leave' | 'absent' | 'payroll') => {
    if (type === 'payroll') {
      onNavigateTab?.('payroll');
    } else {
      setModalTab(type);
    }
  };

  const handleViewAllStaff = () => {
    if (onViewAllStaff) {
      onViewAllStaff();
    } else if (onNavigateTab) {
      onNavigateTab('employees');
    } else {
      setModalTab('total');
    }
  };

  // Extract amount and unit for CTC (e.g. "₹1.84" and "crore")
  const ctcMatch = monthlyCTC.match(/(₹[\d.]+)\s*(.*)/);
  const ctcAmount = ctcMatch ? ctcMatch[1] : monthlyCTC;
  const ctcUnit = ctcMatch && ctcMatch[2] ? ctcMatch[2] : '';

  return (
    <div className="space-y-5 text-slate-900 dark:text-zinc-100">
      {/* 1. TOP HEADER ROW */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Workforce overview
          </h2>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live</span>
          </div>
          <button
            onClick={handleViewAllStaff}
            className="px-3.5 py-1.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700/70 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            View all staff
          </button>
        </div>
      </div>

      {/* 2. TODAY SECTION */}
      <div className="space-y-2">
        <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-200">
          Today
        </h3>

        <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-zinc-800">
            {/* Col 1: Present */}
            <div
              onClick={() => handleCardClick('present')}
              className="p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group"
              title="Click to inspect present staff"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[2px] bg-emerald-600 shrink-0" />
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Present
                </span>
              </div>
              <div className="my-3">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {metrics.presentEmployees}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal">
                <span>On time</span>
                <span className="tabular-nums">{presentPct}%</span>
              </div>
            </div>

            {/* Col 2: Late */}
            <div
              onClick={() => handleCardClick('late')}
              className="p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group"
              title="Click to inspect late arrivals"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[2px] bg-amber-600 shrink-0" />
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Late
                </span>
              </div>
              <div className="my-3">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {metrics.lateEmployees}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal">
                <span>After 09:30</span>
                <span className="tabular-nums">{latePct}%</span>
              </div>
            </div>

            {/* Col 3: On leave */}
            <div
              onClick={() => handleCardClick('on_leave')}
              className="p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group"
              title="Click to inspect staff on leave"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[2px] bg-blue-600 shrink-0" />
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  On leave
                </span>
              </div>
              <div className="my-3">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {metrics.onLeaveEmployees}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal">
                <span>Approved</span>
                <span className="tabular-nums">{onLeavePct}%</span>
              </div>
            </div>

            {/* Col 4: Absent & Remaining Punch */}
            <div
              onClick={() => handleCardClick('absent')}
              className="p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group"
              title="Click to inspect absent & remaining punch staff"
            >
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-[2px] bg-rose-600 shrink-0" />
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Absent / Remaining Punch
                </span>
              </div>
              <div className="my-3">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {metrics.absentAndRemainingCount ?? metrics.absentEmployees}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal">
                <span>{metrics.absentEmployees} Absent • {metrics.remainingPunchEmployees || 0} Remaining</span>
                <span className="tabular-nums">{absentPct}%</span>
              </div>
            </div>

            {/* Col 5: Payroll accrued */}
            <div
              onClick={() => handleCardClick('payroll')}
              className="p-4 sm:p-5 flex flex-col justify-between hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors group"
              title="Click to view payroll ledger"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Payroll accrued
                </span>
              </div>
              <div className="my-3">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {metrics.dailyWorkingPayrollFormatted}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500 font-normal">
                <span>From {metrics.workingEmployeesCount || 1} working</span>
                <span>Daily pay</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. OCTOBER (CURRENT MONTH) SECTION */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-200">
            {monthName}
          </h3>
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            {pendingLeavesCount > 0 ? `${pendingLeavesCount} item${pendingLeavesCount > 1 ? 's' : ''} needs your sign-off` : 'All items signed off'}
          </span>
        </div>

        <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-zinc-800">
            {/* Col 1: Leave approvals */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Leave approvals
                  </span>
                  <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    Needs action
                  </span>
                </div>
                <div className="my-3">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                    {pendingLeavesCount}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal">
                    pending
                  </span>
                </div>
                <p className="text-xs text-slate-400 dark:text-zinc-500 mb-4">
                  Awaiting executive sign-off
                </p>
              </div>
              <button
                onClick={() => onNavigateTab?.('leaves')}
                className="px-4 py-2 bg-slate-950 dark:bg-zinc-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-950 rounded-lg text-xs font-semibold transition-colors cursor-pointer w-fit inline-flex items-center"
              >
                Review requests
              </button>
            </div>

            {/* Col 2: CTC disbursement */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    CTC disbursement
                  </span>
                  <span className="text-xs text-slate-400 dark:text-zinc-500">
                    {ctcPeriod}
                  </span>
                </div>
                <div className="my-3">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                    {ctcAmount}
                  </span>
                  {ctcUnit && (
                    <span className="text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal">
                      {ctcUnit}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 dark:text-zinc-500 mb-4">
                  Disbursed on schedule
                </p>
              </div>
              <button
                onClick={() => onNavigateTab?.('payroll')}
                className="text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:underline cursor-pointer transition-colors text-left w-fit mt-auto"
              >
                View run details
              </button>
            </div>

            {/* Col 3: New joiners */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    New joiners
                  </span>
                  <span className="text-xs text-slate-400 dark:text-zinc-500">
                    In induction
                  </span>
                </div>
                <div className="my-3">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                    {newJoinersCount}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal">
                    this month
                  </span>
                </div>
                <div className="space-y-1.5 mb-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                    <span>Documents</span>
                    <span className="tabular-nums">6/6</span>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div
                        key={i}
                        className="h-1 rounded-full bg-slate-900 dark:bg-zinc-200"
                      />
                    ))}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab?.('employees')}
                className="text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:underline cursor-pointer transition-colors text-left w-fit mt-auto"
              >
                View onboarding
              </button>
            </div>

            {/* Col 4: Shift flags */}
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                    Shift flags
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <span
                          key={i}
                          className="w-[3px] h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-400"
                        />
                      ))}
                    </div>
                    <span>{branchCount}/{branchCount} online</span>
                  </div>
                </div>
                <div className="my-3 flex items-baseline gap-1">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                    {metrics.lateEmployees}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-zinc-400 mr-2.5 font-normal">
                    late
                  </span>
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                    {metrics.absentEmployees}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-zinc-400 font-normal">
                    unpunched
                  </span>
                </div>
                <p className="text-xs text-slate-400 dark:text-zinc-500 mb-4">
                  Biometric, all branches
                </p>
              </div>
              <button
                onClick={() => handleCardClick('late')}
                className="text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:underline cursor-pointer transition-colors text-left w-fit mt-auto"
              >
                View flags
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* TODAY'S ATTENDANCE DRILL-DOWN MODAL */}
      {modalTab !== null && (
        <React.Suspense fallback={null}>
          <TodayAttendanceModal
            isOpen={true}
            onClose={() => setModalTab(null)}
            metrics={metrics}
            initialTab={modalTab || 'late'}
            onViewEmployeeDetail={onViewEmployeeDetail}
            onNavigateTab={onNavigateTab}
          />
        </React.Suspense>
      )}
    </div>
  );
});

WorkforceOverview.displayName = 'WorkforceOverview';
