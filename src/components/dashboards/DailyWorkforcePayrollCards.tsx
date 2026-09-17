import React from 'react';
import {
  Users,
  UserCheck,
  Clock,
  UserX,
  Coins,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { DailyWorkforcePayrollMetrics } from '../../utils/dashboardPayrollMetrics';

interface DailyWorkforcePayrollCardsProps {
  metrics: DailyWorkforcePayrollMetrics;
  scopeTitle?: string;
  className?: string;
  onCardClick?: (type: 'total' | 'present' | 'late' | 'absent' | 'payroll') => void;
}

export const DailyWorkforcePayrollCards: React.FC<DailyWorkforcePayrollCardsProps> = ({
  metrics,
  scopeTitle,
  className = '',
  onCardClick,
}) => {
  const presentPct = metrics.totalEmployees > 0
    ? Math.round((metrics.presentEmployees / metrics.totalEmployees) * 100)
    : 0;

  const latePct = metrics.totalEmployees > 0
    ? ((metrics.lateEmployees / metrics.totalEmployees) * 100).toFixed(1)
    : '0';

  const absentPct = metrics.totalEmployees > 0
    ? ((metrics.absentEmployees / metrics.totalEmployees) * 100).toFixed(1)
    : '0';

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
            Live Daily Attendance & Salary Accrual
          </span>
        </div>
      )}

      {/* 5-CARD RESPONSIVE GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* 1. TOTAL EMPLOYEES */}
        <div
          onClick={() => onCardClick?.('total')}
          className="bg-white rounded-[26px] border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all relative overflow-hidden group cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[#111214] group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5 text-slate-800" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              Total Emp
            </span>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Total Employees
            </p>
            <h3 className="text-2xl sm:text-3xl font-black text-primaryText tracking-tight mt-0.5">
              {metrics.totalEmployees}{' '}
              <span className="text-xs font-extrabold text-slate-400 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-500">Active roster</span>
            <span className="text-[#65A30D] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              100% Enrolled
            </span>
          </div>
        </div>

        {/* 2. PRESENT EMPLOYEES */}
        <div
          onClick={() => onCardClick?.('present')}
          className="bg-white rounded-[26px] border border-emerald-100/90 p-5 shadow-xs hover:shadow-md transition-all relative overflow-hidden group cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
              <UserCheck className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              Present Emp
            </span>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Present Today
            </p>
            <h3 className="text-2xl sm:text-3xl font-black text-emerald-700 tracking-tight mt-0.5">
              {metrics.presentEmployees}{' '}
              <span className="text-xs font-extrabold text-emerald-600 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-500">On-time duty</span>
            <span className="text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {presentPct}% On-Time
            </span>
          </div>
        </div>

        {/* 3. LATE EMPLOYEES */}
        <div
          onClick={() => onCardClick?.('late')}
          className="bg-white rounded-[26px] border border-amber-100/90 p-5 shadow-xs hover:shadow-md transition-all relative overflow-hidden group cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/60">
              Late Emp
            </span>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Late Arrivals
            </p>
            <h3 className="text-2xl sm:text-3xl font-black text-amber-800 tracking-tight mt-0.5">
              {metrics.lateEmployees}{' '}
              <span className="text-xs font-extrabold text-amber-700 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-500">After 09:30 AM</span>
            <span className="text-amber-700 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {latePct}% Late
            </span>
          </div>
        </div>

        {/* 4. ABSENT EMPLOYEES */}
        <div
          onClick={() => onCardClick?.('absent')}
          className="bg-white rounded-[26px] border border-rose-100/90 p-5 shadow-xs hover:shadow-md transition-all relative overflow-hidden group cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200/60 flex items-center justify-center text-rose-700 group-hover:scale-105 transition-transform">
              <UserX className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60">
              Absent Emp
            </span>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Absent Today
            </p>
            <h3 className="text-2xl sm:text-3xl font-black text-rose-700 tracking-tight mt-0.5">
              {metrics.absentEmployees}{' '}
              <span className="text-xs font-extrabold text-rose-600 uppercase">Staff</span>
            </h3>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-500">Unpunched / Off</span>
            <span className="text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {absentPct}% Off-duty
            </span>
          </div>
        </div>

        {/* 5. THAT DAY OF PAYROLL (WORKING SALARY ACCRUAL) - HERO CARD */}
        <div
          onClick={() => onCardClick?.('payroll')}
          className="bg-gradient-to-br from-[#111214] via-[#1a1d24] to-[#111214] text-white rounded-[26px] border border-slate-800 p-5 shadow-lg relative overflow-hidden group cursor-pointer flex flex-col justify-between"
        >
          {/* Subtle lime glow in background */}
          <div className="absolute -right-6 -bottom-6 w-28 h-28 bg-[#A3E635]/15 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between mb-2 relative z-10">
            <div className="w-10 h-10 rounded-2xl bg-[#A3E635]/20 border border-[#A3E635]/40 flex items-center justify-center text-[#A3E635] group-hover:scale-105 transition-transform">
              <Coins className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#A3E635] text-[#111214]">
              That Day Payroll
            </span>
          </div>

          <div className="relative z-10">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Today's Working Payroll
            </p>
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5 font-mono">
              {metrics.dailyWorkingPayrollFormatted}
            </h3>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] font-bold relative z-10">
            <span className="text-slate-400">
              For {metrics.workingEmployeesCount} working staff
            </span>
            <span className="text-[#A3E635] flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              Daily Pay
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
