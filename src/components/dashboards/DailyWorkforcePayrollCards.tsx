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
import { TodayAttendanceModal, AttendanceTabType } from '../modals/TodayAttendanceModal';

interface DailyWorkforcePayrollCardsProps {
  metrics: DailyWorkforcePayrollMetrics;
  scopeTitle?: string;
  className?: string;
  onCardClick?: (type: 'total' | 'present' | 'late' | 'on_leave' | 'absent' | 'payroll') => void;
  onViewEmployeeDetail?: (emp: BackendEmployee) => void;
  onNavigateTab?: (tab: string) => void;
}

export const DailyWorkforcePayrollCards: React.FC<DailyWorkforcePayrollCardsProps> = React.memo(({
  metrics,
  scopeTitle,
  className = '',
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
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
              {scopeTitle}
            </h4>
          </div>
          <span className="text-[11px] font-bold text-slate-400">
            Live Daily Attendance & Salary Accrual • Click cards to inspect staff
          </span>
        </div>
      )}

      {/* 6-CARD RESPONSIVE GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* 1. TOTAL EMPLOYEES */}
        <div
          onClick={() => handleCardClick('total')}
          className="bg-white rounded-[24px] border border-slate-200/80 p-4 sm:p-4.5 shadow-xs hover:border-slate-400/80 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view full workforce list"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[#111214] group-hover:scale-105 transition-transform duration-180 ease-out">
              <Users className="w-4.5 h-4.5 text-slate-800" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 group-hover:bg-slate-200 transition-colors duration-150">
              Total Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Employees
            </p>
            <h3 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
              {metrics.totalEmployees}{' '}
              <span className="text-[11px] font-extrabold text-slate-400 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500">Active roster</span>
            <span className="text-[#65A30D] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              100% Enrolled
            </span>
          </div>
        </div>

        {/* 2. PRESENT EMPLOYEES */}
        <div
          onClick={() => handleCardClick('present')}
          className="bg-white rounded-[24px] border border-emerald-200/80 p-4 sm:p-4.5 shadow-xs hover:border-emerald-400 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view present employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform duration-180 ease-out">
              <UserCheck className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 group-hover:bg-emerald-100 transition-colors">
              Present Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Present Today
            </p>
            <h3 className="text-2xl font-black text-emerald-700 tracking-tight mt-0.5">
              {metrics.presentEmployees}{' '}
              <span className="text-[11px] font-extrabold text-emerald-600 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500">On-time duty</span>
            <span className="text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {presentPct}% On-Time
            </span>
          </div>
        </div>

        {/* 3. LATE EMPLOYEES */}
        <div
          onClick={() => handleCardClick('late')}
          className="bg-white rounded-[24px] border border-amber-200/80 p-4 sm:p-4.5 shadow-xs hover:border-amber-400 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's late employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform duration-180 ease-out">
              <Clock className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/60 group-hover:bg-amber-100 transition-colors duration-150">
              Late Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Late Arrivals
            </p>
            <h3 className="text-2xl font-black text-amber-800 tracking-tight mt-0.5">
              {metrics.lateEmployees}{' '}
              <span className="text-[11px] font-extrabold text-amber-700 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500">After 09:30 AM</span>
            <span className="text-amber-700 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {latePct}% Late
            </span>
          </div>
        </div>

        {/* 4. ON LEAVE EMPLOYEES */}
        <div
          onClick={() => handleCardClick('on_leave')}
          className="bg-white rounded-[24px] border border-sky-200/80 p-4 sm:p-4.5 shadow-xs hover:border-sky-400 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's on-leave employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-sky-50 border border-sky-200/60 flex items-center justify-center text-sky-700 group-hover:scale-105 transition-transform duration-180 ease-out">
              <Palmtree className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/60 group-hover:bg-sky-100 transition-colors duration-150">
              On Leave
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              On Leave Today
            </p>
            <h3 className="text-2xl font-black text-sky-700 tracking-tight mt-0.5">
              {metrics.onLeaveEmployees}{' '}
              <span className="text-[11px] font-extrabold text-sky-600 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500">Approved leaves</span>
            <span className="text-sky-700 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {onLeavePct}% Off
            </span>
          </div>
        </div>

        {/* 5. ABSENT EMPLOYEES */}
        <div
          onClick={() => handleCardClick('absent')}
          className="bg-white rounded-[24px] border border-rose-200/80 p-4 sm:p-4.5 shadow-xs hover:border-rose-400 kpi-metric-card kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to view today's absent employees"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200/60 flex items-center justify-center text-rose-700 group-hover:scale-105 transition-transform duration-180 ease-out">
              <UserX className="w-4.5 h-4.5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60 group-hover:bg-rose-100 transition-colors duration-150">
              Absent Emp
            </span>
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Absent Today
            </p>
            <h3 className="text-2xl font-black text-rose-700 tracking-tight mt-0.5">
              {metrics.absentEmployees}{' '}
              <span className="text-[11px] font-extrabold text-rose-600 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold">
            <span className="text-slate-500">Unpunched / Off</span>
            <span className="text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {absentPct}% Off
            </span>
          </div>
        </div>

        {/* 6. THAT DAY OF PAYROLL (WORKING SALARY ACCRUAL) - HERO CARD */}
        <div
          onClick={() => handleCardClick('payroll')}
          className="bg-gradient-to-br from-[#111214] via-[#1a1d24] to-[#111214] text-white rounded-[24px] border border-slate-800 p-4 sm:p-4.5 shadow-lg hover:border-slate-700 kpi-metric-card kpi-metric-card-dark kpi-card-enter relative overflow-hidden group cursor-pointer flex flex-col justify-between"
          title="Click to open Payroll management"
        >
          {/* Subtle lime glow in background */}
          <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-[#A3E635]/15 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between mb-2 relative z-10">
            <div className="w-9 h-9 rounded-2xl bg-[#A3E635]/20 border border-[#A3E635]/40 flex items-center justify-center text-[#A3E635] group-hover:scale-105 transition-transform duration-180 ease-out">
              <Coins className="w-4.5 h-4.5" />
            </div>
            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#A3E635] text-[#111214] flex items-center gap-1">
              <span>Payroll</span>
              <ArrowUpRight className="w-2.5 h-2.5" />
            </span>
          </div>

          <div className="relative z-10">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Today's Payroll
            </p>
            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-0.5 font-mono">
              {metrics.dailyWorkingPayrollFormatted}
            </h3>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[10px] font-bold relative z-10">
            <span className="text-slate-400 truncate max-w-[90px]">
              {metrics.workingEmployeesCount} working
            </span>
            <span className="text-[#A3E635] flex items-center gap-0.5">
              <TrendingUp className="w-3 h-3" />
              Daily Pay
            </span>
          </div>
        </div>
      </div>

      {/* TODAY'S ATTENDANCE DRILL-DOWN MODAL */}
      <TodayAttendanceModal
        isOpen={modalTab !== null}
        onClose={() => setModalTab(null)}
        metrics={metrics}
        initialTab={modalTab || 'late'}
        onViewEmployeeDetail={onViewEmployeeDetail}
        onNavigateTab={onNavigateTab}
      />
    </div>
  );
});

DailyWorkforcePayrollCards.displayName = 'DailyWorkforcePayrollCards';
