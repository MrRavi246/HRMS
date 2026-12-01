import React, { useState } from 'react';
import {
  Users,
  UserCheck,
  Clock,
  UserX,
  Palmtree,
  Coins,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  SunMedium,
  CalendarCheck2,
} from 'lucide-react';
import { DailyWorkforcePayrollMetrics } from '../../utils/dashboardPayrollMetrics';
import { BackendEmployee } from '../../services/api';
import type { AttendanceTabType } from '../modals/TodayAttendanceModal';

const TodayAttendanceModal = React.lazy(() =>
  import('../modals/TodayAttendanceModal').then((m) => ({ default: m.TodayAttendanceModal }))
);

interface DailyWorkforcePayrollCardsProps {
  metrics: DailyWorkforcePayrollMetrics;
  scopeTitle?: string;
  className?: string;
  hideTotalEmployees?: boolean;
  isLoading?: boolean;
  error?: any;
  onCardClick?: (type: 'total' | 'present' | 'late' | 'on_leave' | 'absent' | 'payroll') => void;
  onViewEmployeeDetail?: (emp: BackendEmployee) => void;
  onNavigateTab?: (tab: string) => void;
}

export const DailyWorkforcePayrollCards: React.FC<DailyWorkforcePayrollCardsProps> = React.memo(({
  metrics,
  scopeTitle,
  className = '',
  hideTotalEmployees = false,
  isLoading = false,
  error = null,
  onCardClick,
  onViewEmployeeDetail,
  onNavigateTab,
}) => {
  const [modalTab, setModalTab] = useState<AttendanceTabType | null>(null);

  if (isLoading) {
    return (
      <div className={`space-y-3 ${className}`}>
        {scopeTitle && (
          <div className="flex items-center justify-between px-1">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-[var(--color-text-secondary)]">
              {scopeTitle}
            </h4>
            <span className="text-[11px] font-bold text-slate-400">Loading live shift attendance...</span>
          </div>
        )}
        <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 ${hideTotalEmployees ? 'xl:grid-cols-5' : 'xl:grid-cols-6'} gap-3.5`}>
          {Array.from({ length: hideTotalEmployees ? 5 : 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs animate-pulse min-h-[140px] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-2xl bg-slate-200 dark:bg-slate-700/50" />
                <div className="w-16 h-4 rounded-full bg-slate-200 dark:bg-slate-700/50" />
              </div>
              <div className="space-y-2 mt-3">
                <div className="w-20 h-3 rounded bg-slate-200 dark:bg-slate-700/50" />
                <div className="w-28 h-6 rounded bg-slate-200 dark:bg-slate-700/50" />
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex justify-between">
                <div className="w-16 h-3 rounded bg-slate-200 dark:bg-slate-700/50" />
                <div className="w-16 h-3 rounded bg-slate-200 dark:bg-slate-700/50" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`space-y-3 ${className}`}>
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">Attendance Stream Interrupted</p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Failed to fetch live attendance from server. Never showing fabricated fallbacks.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isWeeklyOffDay = Boolean(
    metrics.isWeeklyOff ||
    ((metrics.weeklyOffEmployees || 0) > 0 && metrics.presentEmployees === 0 && metrics.lateEmployees === 0)
  );

  const isHolidayDay = Boolean(
    metrics.isHoliday ||
    ((metrics.holidayEmployees || 0) > 0 && metrics.presentEmployees === 0 && metrics.lateEmployees === 0)
  );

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

  const handleCardClick = (type: 'total' | 'present' | 'late' | 'on_leave' | 'absent' | 'payroll') => {
    if (type === 'payroll') {
      onCardClick?.('payroll');
      if (onNavigateTab) onNavigateTab('payroll');
    } else {
      setModalTab(type);
      onCardClick?.(type);
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Header bar with Scope Title & Live As-Of Timestamp */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#65A30D] animate-ping" />
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-[var(--color-text-secondary)]">
            {scopeTitle || "Today's Workforce Overview"}
          </h4>
          {metrics.asOf && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-[var(--color-text-muted)] border border-slate-200/80 dark:border-[var(--color-border)]">
              As of {metrics.asOf} IST
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400 dark:text-[var(--color-text-muted)]">
            Live Daily Attendance & Salary Accrual • Click cards to inspect staff
          </span>
        </div>
      </div>

      {/* OFF-DAY BANNER (Sunday / Holiday) */}
      {isWeeklyOffDay && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/80 text-sky-800 dark:text-sky-200 text-xs">
          <div className="flex items-center gap-2.5 font-semibold">
            <SunMedium className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Weekly Off (Sunday) — Scheduled rest day for all active shifts.</span>
          </div>
          <span className="text-[11px] font-bold bg-sky-100 dark:bg-sky-900/60 px-2.5 py-0.5 rounded-full">
            {metrics.presentEmployees > 0 ? `${metrics.presentEmployees} worked on off day` : '0 punches recorded'}
          </span>
        </div>
      )}

      {isHolidayDay && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/80 text-purple-800 dark:text-purple-200 text-xs">
          <div className="flex items-center gap-2.5 font-semibold">
            <CalendarCheck2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span>Company Holiday — Scheduled holiday for employees.</span>
          </div>
          <span className="text-[11px] font-bold bg-purple-100 dark:bg-purple-900/60 px-2.5 py-0.5 rounded-full">
            {metrics.presentEmployees > 0 ? `${metrics.presentEmployees} worked on holiday` : '0 punches recorded'}
          </span>
        </div>
      )}

      {/* RESPONSIVE GRID (5 or 6 cards) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 ${hideTotalEmployees ? 'xl:grid-cols-5' : 'xl:grid-cols-6'} gap-3.5`}>
        {/* 1. TOTAL EMPLOYEES */}
        {!hideTotalEmployees && (
          <div
            onClick={() => handleCardClick('total')}
            className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
            title="Click to view full workforce list"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-800 dark:text-[var(--color-text-primary)] group-hover:scale-105 transition-transform duration-180 ease-out">
                <Users className="w-4.5 h-4.5" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] group-hover:bg-slate-200 dark:group-hover:bg-[var(--surface-3)] transition-colors duration-150">
                Total Emp
              </span>
            </div>

            <div>
              <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
                Total Employees
              </p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 tabular-nums">
                {metrics.totalEmployees}{' '}
                <span className="text-[11px] font-extrabold text-slate-400 dark:text-[var(--color-text-muted)] uppercase">Staff</span>
              </h3>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
              <span className="text-slate-500 dark:text-[var(--color-text-muted)]">Active roster</span>
              <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1 tabular-nums">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
                100% Enrolled
              </span>
            </div>
          </div>
        )}

        {/* 2. PRESENT EMPLOYEES */}
        <div
          onClick={() => handleCardClick('present')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view present employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-800 dark:text-[var(--color-text-primary)] group-hover:scale-105 transition-transform duration-180 ease-out">
              <UserCheck className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] group-hover:bg-slate-200 dark:group-hover:bg-[var(--surface-3)] transition-colors duration-150">
              Present Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
              Present Today
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 tabular-nums">
              {metrics.presentEmployees}{' '}
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-[var(--color-text-muted)] uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500 dark:text-[var(--color-text-muted)]">On-time duty</span>
            <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
              {presentPct}% On-Time
            </span>
          </div>
        </div>

        {/* 3. LATE EMPLOYEES */}
        <div
          onClick={() => handleCardClick('late')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's late employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-800 dark:text-[var(--color-text-primary)] group-hover:scale-105 transition-transform duration-180 ease-out">
              <Clock className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] group-hover:bg-slate-200 dark:group-hover:bg-[var(--surface-3)] transition-colors duration-150">
              Late Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
              Late Arrivals
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 tabular-nums">
              {metrics.lateEmployees}{' '}
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-[var(--color-text-muted)] uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500 dark:text-[var(--color-text-muted)]">After 09:30 AM</span>
            <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1 tabular-nums">
              <AlertCircle className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
              {latePct}% Late
            </span>
          </div>
        </div>

        {/* 4. ON LEAVE EMPLOYEES */}
        <div
          onClick={() => handleCardClick('on_leave')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's on-leave employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-800 dark:text-[var(--color-text-primary)] group-hover:scale-105 transition-transform duration-180 ease-out">
              <Palmtree className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] group-hover:bg-slate-200 dark:group-hover:bg-[var(--surface-3)] transition-colors duration-150">
              On Leave
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
              On Leave Today
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 tabular-nums">
              {metrics.onLeaveEmployees}{' '}
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-[var(--color-text-muted)] uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500 dark:text-[var(--color-text-muted)]">Approved leaves</span>
            <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
              {onLeavePct}% Off
            </span>
          </div>
        </div>

        {/* 5. ABSENT & REMAINING PUNCH EMPLOYEES */}
        <div
          onClick={() => handleCardClick('absent')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's absent & remaining punch staff"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/40 flex items-center justify-center text-rose-700 dark:text-rose-300 group-hover:scale-105 transition-transform duration-180 ease-out">
              <UserX className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/40 group-hover:bg-rose-100 dark:group-hover:bg-rose-900/50 transition-colors duration-150">
              Unmarked Staff
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
              Absent / Remaining Punch
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 tabular-nums">
              {metrics.absentAndRemainingCount ?? metrics.absentEmployees}{' '}
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-[var(--color-text-muted)] uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500 dark:text-[var(--color-text-muted)]">
              {metrics.absentEmployees} Absent • {metrics.remainingPunchEmployees ?? 0} Remaining
            </span>
            <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1 tabular-nums">
              <AlertCircle className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
              {absentPct}%
            </span>
          </div>
        </div>

        {/* 6. THAT DAY OF PAYROLL (WORKING SALARY ACCRUAL) */}
        <div
          onClick={() => handleCardClick('payroll')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to open Payroll management"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-800 dark:text-[var(--color-text-primary)] group-hover:scale-105 transition-transform duration-180 ease-out">
              <Coins className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] group-hover:bg-slate-200 dark:group-hover:bg-[var(--surface-3)] transition-colors duration-150 flex items-center gap-1">
              <span>Payroll</span>
              <ArrowUpRight className="w-2.5 h-2.5" />
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
              Today's Payroll
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 font-mono tabular-nums">
              {metrics.dailyWorkingPayrollFormatted}
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500 dark:text-[var(--color-text-muted)] truncate max-w-[90px]">
              {metrics.workingEmployeesCount} working
            </span>
            <span
              className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1"
              title={metrics.dailyWageNote || 'Daily payroll accrual'}
            >
              <TrendingUp className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
              {metrics.dailyWageNote ? 'Wage Rate + CTC' : 'Daily Pay'}
            </span>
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

DailyWorkforcePayrollCards.displayName = 'DailyWorkforcePayrollCards';
