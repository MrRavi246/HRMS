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
  onCardClick?: (type: 'total' | 'present' | 'late' | 'on_leave' | 'absent' | 'payroll') => void;
  onViewEmployeeDetail?: (emp: BackendEmployee) => void;
  onNavigateTab?: (tab: string) => void;
}

export const DailyWorkforcePayrollCards: React.FC<DailyWorkforcePayrollCardsProps> = React.memo(({
  metrics,
  scopeTitle,
  className = '',
  hideTotalEmployees = false,
  onCardClick,
  onViewEmployeeDetail,
  onNavigateTab,
}) => {
  const [modalTab, setModalTab] = useState<AttendanceTabType | null>(null);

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
      {scopeTitle && (
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#65A30D] animate-ping" />
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-[var(--color-text-secondary)]">
              {scopeTitle}
            </h4>
          </div>
          <span className="text-[11px] font-bold text-slate-400 dark:text-[var(--color-text-muted)]">
            Live Daily Attendance & Salary Accrual • Click cards to inspect staff
          </span>
        </div>
      )}

      {/* RESPONSIVE GRID (5 or 6 cards) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 ${hideTotalEmployees ? 'xl:grid-cols-5' : 'xl:grid-cols-6'} gap-3.5`}>
        {/* 1. TOTAL EMPLOYEES */}
        {!hideTotalEmployees && (
          <div
            onClick={() => handleCardClick('total')}
            className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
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
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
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
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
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
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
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

        {/* 5. ABSENT EMPLOYEES */}
        <div
          onClick={() => handleCardClick('absent')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's absent employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-center text-slate-800 dark:text-[var(--color-text-primary)] group-hover:scale-105 transition-transform duration-180 ease-out">
              <UserX className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] group-hover:bg-slate-200 dark:group-hover:bg-[var(--surface-3)] transition-colors duration-150">
              Absent Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider">
              Absent Today
            </p>
            <h3 className="text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight mt-0.5 tabular-nums">
              {metrics.absentEmployees}{' '}
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-[var(--color-text-muted)] uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500 dark:text-[var(--color-text-muted)]">Unpunched / Off</span>
            <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1 tabular-nums">
              <AlertCircle className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
              {absentPct}% Off
            </span>
          </div>
        </div>

        {/* 6. THAT DAY OF PAYROLL (WORKING SALARY ACCRUAL) */}
        <div
          onClick={() => handleCardClick('payroll')}
          className="bg-white dark:bg-[var(--surface-1)] rounded-[24px] border border-slate-200/80 dark:border-[var(--color-border)] p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 dark:hover:border-slate-500 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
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
            <span className="text-slate-700 dark:text-[var(--color-text-secondary)] flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-slate-500 dark:text-[var(--color-text-muted)]" />
              Daily Pay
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
