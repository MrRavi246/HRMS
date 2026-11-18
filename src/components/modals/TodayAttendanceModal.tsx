import React, { useState, useMemo } from 'react';
import {
  Search,
  Clock,
  UserCheck,
  UserX,
  Palmtree,
  Users,
  Download,
  Phone,
  Building2,
  Calendar,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { DailyWorkforcePayrollMetrics, DailyEmployeeStatusItem } from '../../utils/dashboardPayrollMetrics';
import { isAlwaysPresentEmployee } from '../../utils/employeeScoping';
import { getISTDateString } from '../../utils/istDate';
import { BackendEmployee } from '../../services/api';
import { MasterModal } from '../common/MasterModal';
import { Avatar } from '../common/Avatar';
import { cn } from '@/lib/utils';

export type AttendanceTabType = 'late' | 'on_leave' | 'absent' | 'present' | 'total';

interface TodayAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: DailyWorkforcePayrollMetrics;
  initialTab?: AttendanceTabType;
  onViewEmployeeDetail?: (emp: BackendEmployee) => void;
  onNavigateTab?: (tab: string) => void;
}

export const TodayAttendanceModal: React.FC<TodayAttendanceModalProps> = ({
  isOpen,
  onClose,
  metrics,
  initialTab = 'late',
  onViewEmployeeDetail,
  onNavigateTab,
}) => {
  const [activeTab, setActiveTab] = useState<AttendanceTabType>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [absentSubFilter, setAbsentSubFilter] = useState<'all' | 'remaining' | 'absent'>('all');

  React.useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const allDepartments = useMemo(() => {
    const set = new Set<string>();
    (metrics.breakdown || []).forEach((item) => {
      if (item.employee?.department) {
        set.add(item.employee.department);
      }
    });
    return Array.from(set).sort();
  }, [metrics.breakdown]);

  const absentCounts = useMemo(() => {
    const list = (metrics.absentList || []).filter((i) => !isAlwaysPresentEmployee(i.employee));
    const remaining = list.filter((i) => i.status === 'not_punched' || i.subStatus === 'remaining_punch').length;
    const absent = list.filter((i) => i.status === 'absent' || i.subStatus === 'absent').length;
    return {
      total: list.length,
      remaining: metrics.remainingPunchEmployees ?? remaining,
      absent: metrics.absentEmployees ?? absent,
    };
  }, [metrics.absentList, metrics.remainingPunchEmployees, metrics.absentEmployees]);

  const rawList: DailyEmployeeStatusItem[] = useMemo(() => {
    switch (activeTab) {
      case 'late':
        return metrics.lateList || [];
      case 'on_leave':
        return metrics.onLeaveList || [];
      case 'absent': {
        const fullAbsentList = (metrics.absentList || []).filter((i) => !isAlwaysPresentEmployee(i.employee));
        if (absentSubFilter === 'remaining') {
          return fullAbsentList.filter((i) => i.status === 'not_punched' || i.subStatus === 'remaining_punch');
        }
        if (absentSubFilter === 'absent') {
          return fullAbsentList.filter((i) => i.status === 'absent' || i.subStatus === 'absent');
        }
        return fullAbsentList;
      }
      case 'present':
        return metrics.presentList || [];
      case 'total':
      default:
        return metrics.breakdown || [];
    }
  }, [activeTab, metrics, absentSubFilter]);

  const filteredList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rawList.filter((item) => {
      const emp = item.employee;
      if (!emp) return false;
      const matchesSearch =
        !q ||
        (emp.name && emp.name.toLowerCase().includes(q)) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(q)) ||
        (emp.department && emp.department.toLowerCase().includes(q)) ||
        (emp.designation && emp.designation.toLowerCase().includes(q));

      const matchesDept = selectedDept === 'all' || emp.department === selectedDept;

      return matchesSearch && matchesDept;
    });
  }, [rawList, searchQuery, selectedDept]);

  if (!isOpen) return null;

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleExportCsv = () => {
    const headers = [
      'Employee Code',
      'Name',
      'Department',
      'Designation',
      'Branch',
      'Phone',
      'Status Today',
      'Punch In',
      'Delay / Late Mins',
      'Leave Type / Reason',
      'Daily Wage Accrual',
    ];

    const rows = filteredList.map((item) => [
      `"${item.employee.employee_code || item.employee.id}"`,
      `"${item.employee.name}"`,
      `"${item.employee.department || ''}"`,
      `"${item.employee.designation || ''}"`,
      `"${item.employee.branch || ''}"`,
      `"${item.employee.phone || ''}"`,
      `"${item.status === 'not_punched' ? 'REMAINING PUNCH (NOT PUNCHED YET)' : item.status.toUpperCase()}"`,
      `"${item.punchIn || (item.status === 'not_punched' ? 'Pending In-Punch' : '-')}"`,
      `"${item.lateMinutes ? `${item.lateMinutes} mins late` : '-'}"`,
      `"${item.leaveType ? `${item.leaveType} (${item.leaveReason || ''})` : '-'}"`,
      `"₹${item.dailyWage}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `CMK_Attendance_${activeTab.toUpperCase()}_${getISTDateString()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const tabsConfig = [
    { id: 'late' as AttendanceTabType, label: 'Late Arrivals', icon: Clock, count: metrics.lateEmployees },
    { id: 'on_leave' as AttendanceTabType, label: 'On Leave Today', icon: Palmtree, count: metrics.onLeaveEmployees },
    {
      id: 'absent' as AttendanceTabType,
      label: 'Absent / Remaining Punch',
      icon: UserX,
      count: metrics.absentAndRemainingCount ?? metrics.absentEmployees,
    },
    { id: 'present' as AttendanceTabType, label: 'Present On-Time', icon: UserCheck, count: metrics.presentEmployees },
    { id: 'total' as AttendanceTabType, label: 'All Staff', icon: Users, count: metrics.totalEmployees },
  ];

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <Clock className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Live Attendance & Workforce Roster"
      description={`${todayFormatted} • Shift: 09:30 AM – 06:30 PM`}
      headerActions={
        <button
          type="button"
          onClick={handleExportCsv}
          className="h-8 px-3 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] text-xs font-semibold text-[#18191E] dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      }
      subNavigation={
        <div className="px-6 py-2.5 flex items-center gap-2 overflow-x-auto scrollbar-none">
          {tabsConfig.map((t) => {
            const Icon = t.icon;
            const isCurrent = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  'h-8 px-3.5 rounded-[8px] text-xs font-semibold transition-all flex items-center gap-2 shrink-0 border cursor-pointer',
                  isCurrent
                    ? 'bg-[#18191E] text-white border-[#18191E] shadow-xs'
                    : 'bg-[#F4F3ED] dark:bg-[#1A1C22] text-[#4F525B] dark:text-zinc-300 hover:bg-[#ECEAE2] border-[#E5E3DC] dark:border-[#282A33]'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold',
                    isCurrent ? 'bg-white/20 text-white' : 'bg-white dark:bg-[#252731] text-[#18191E] dark:text-zinc-200 border border-[#E5E3DC] dark:border-[#282A33]'
                  )}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      }
      footerLeft={
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E7079] dark:text-[#9DA0AB]">
          <span>Late: <strong className="text-amber-700">{metrics.lateEmployees}</strong></span>
          <span>•</span>
          <span>Leave: <strong className="text-sky-700">{metrics.onLeaveEmployees}</strong></span>
          <span>•</span>
          <span>Absent: <strong className="text-red-700">{metrics.absentEmployees}</strong></span>
          <span>•</span>
          <span>Remaining: <strong className="text-amber-700">{metrics.remainingPunchEmployees ?? absentCounts.remaining}</strong></span>
          <span>•</span>
          <span>Present: <strong className="text-emerald-700">{metrics.presentEmployees}</strong></span>
          <span>•</span>
          <span>Total: <strong className="text-[#18191E] dark:text-white">{metrics.totalEmployees}</strong></span>
        </div>
      }
      footerRight={
        <button
          type="button"
          onClick={onClose}
          className="h-10 px-5 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] font-semibold text-xs transition-colors cursor-pointer"
        >
          Close
        </button>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Search & Filter Bar */}
        <div className="p-3 bg-[#F4F3ED] dark:bg-[#1A1C22] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search staff by name, code (e.g. 12, 2002), designation..."
              className="w-full h-9 bg-white dark:bg-[#16171B] text-xs text-[#18191E] dark:text-zinc-100 pl-9 pr-8 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] outline-none font-medium transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A8C94] hover:text-[#18191E] text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#8A8C94] shrink-0" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] text-xs font-semibold px-3 h-9 rounded-[8px] text-[#18191E] dark:text-zinc-200 outline-none cursor-pointer min-w-[170px]"
            >
              <option value="all">All Departments ({allDepartments.length})</option>
              {allDepartments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Absent & Remaining Punch Sub-Category Filter & Summary Banner */}
        {activeTab === 'absent' && (
          <div className="p-3 bg-gradient-to-r from-rose-50/70 via-amber-50/50 to-slate-50 dark:from-rose-950/20 dark:via-amber-950/10 dark:to-zinc-900 rounded-[10px] border border-rose-200/60 dark:border-rose-900/40 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                Filter Roster:
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setAbsentSubFilter('all')}
                  className={cn(
                    'h-7 px-2.5 rounded-[6px] text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border',
                    absentSubFilter === 'all'
                      ? 'bg-[#18191E] text-white border-[#18191E] shadow-2xs'
                      : 'bg-white dark:bg-[#16171B] text-[#4F525B] dark:text-zinc-300 hover:bg-[#FAF9F5] border-[#E5E3DC] dark:border-[#282A33]'
                  )}
                >
                  <span>All Unmarked</span>
                  <span className={cn('px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold', absentSubFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300')}>
                    {absentCounts.total}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAbsentSubFilter('remaining')}
                  className={cn(
                    'h-7 px-2.5 rounded-[6px] text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border',
                    absentSubFilter === 'remaining'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-white dark:bg-[#16171B] text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
                  )}
                >
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>Remaining Punch</span>
                  <span className={cn('px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold', absentSubFilter === 'remaining' ? 'bg-white/20 text-white' : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300')}>
                    {absentCounts.remaining}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAbsentSubFilter('absent')}
                  className={cn(
                    'h-7 px-2.5 rounded-[6px] text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border',
                    absentSubFilter === 'absent'
                      ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                      : 'bg-white dark:bg-[#16171B] text-rose-800 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 border-rose-200 dark:border-rose-900/50'
                  )}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>Marked Absent</span>
                  <span className={cn('px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold', absentSubFilter === 'absent' ? 'bg-white/20 text-white' : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300')}>
                    {absentCounts.absent}
                  </span>
                </button>
              </div>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
              <span>Remaining: <strong className="text-amber-700 dark:text-amber-400">{absentCounts.remaining}</strong> unpunched</span>
              <span className="mx-1.5">•</span>
              <span>Absent: <strong className="text-rose-700 dark:text-rose-400">{absentCounts.absent}</strong> LOP</span>
            </div>
          </div>
        )}

        {/* Roster Cards List */}
        <div className="space-y-2.5">
          {filteredList.length > 0 ? (
            filteredList.map((item) => {
              const emp = item.employee;
              const isLate = item.status === 'late';
              const isOnLeave = item.status === 'on_leave';
              const isAbsent = item.status === 'absent' || item.subStatus === 'absent';
              const isNotPunched = item.status === 'not_punched' || item.subStatus === 'remaining_punch';
              const isPresent = item.status === 'present';

              return (
                <div
                  key={emp.id || emp.employee_code}
                  className="p-3.5 rounded-[10px] bg-white dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] hover:border-[#DCD9D0] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                >
                  {/* Left: Staff Identity */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <Avatar
                        src={emp.avatar}
                        name={emp.name}
                        className="w-10 h-10 rounded-full ring-1 ring-[#E5E3DC]"
                      />
                      <span
                        className={cn(
                          'absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white',
                          isLate
                            ? 'bg-amber-500'
                            : isOnLeave
                            ? 'bg-sky-500'
                            : isAbsent
                            ? 'bg-red-500'
                            : isNotPunched
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        )}
                        title={isNotPunched ? 'Remaining Punch (Not Punched Yet)' : isAbsent ? 'Marked Absent (LOP)' : item.status}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-[#18191E] dark:text-white truncate">{emp.name}</h4>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-[4px] bg-[#FAF9F5] dark:bg-[#252731] border border-[#E5E3DC] dark:border-[#282A33] text-[#4F525B] dark:text-zinc-300">
                          {emp.employee_code || emp.id}
                        </span>
                      </div>
                      <p className="text-xs text-[#6E7079] dark:text-[#9DA0AB] font-medium truncate mt-0.5">
                        {emp.designation || 'Staff'} •{' '}
                        <strong className="text-[#18191E] dark:text-zinc-200">{emp.department || 'GENERAL'}</strong>
                      </p>
                      <p className="text-[11px] text-[#8A8C94] font-medium flex items-center gap-2 mt-0.5">
                        <span>{emp.branch || 'Head Office'}</span>
                        {emp.phone && (
                          <>
                            <span>•</span>
                            <span className="font-mono text-[#6E7079]">{emp.phone}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Attendance Contextual Badge */}
                  <div className="shrink-0 bg-[#FAF9F5] dark:bg-[#121316] p-2.5 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] min-w-[190px]">
                    {isLate && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#6E7079] font-medium">Punch In:</span>
                          <span className="font-bold font-mono text-amber-700 dark:text-amber-400 text-xs">
                            {item.punchIn || '09:45 AM'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#8A8C94]">Delay:</span>
                          <span className="font-bold text-amber-700 dark:text-amber-400">
                            +{item.lateMinutes || 18} mins late
                          </span>
                        </div>
                      </div>
                    )}

                    {isOnLeave && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#6E7079] font-medium">Leave Type:</span>
                          <span className="font-bold text-sky-700 dark:text-sky-400 text-xs">
                            {item.leaveType || 'Casual Leave (CL)'}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#8A8C94] italic truncate max-w-[180px]">
                          "{item.leaveReason || 'Family & personal leave'}"
                        </p>
                      </div>
                    )}

                    {isNotPunched && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#6E7079] font-medium">Status:</span>
                          <span className="font-bold text-amber-700 dark:text-amber-400 text-xs flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            Remaining Punch
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#8A8C94]">Punch In:</span>
                          <span className="font-mono text-amber-600 dark:text-amber-400 font-semibold">
                            Pending
                          </span>
                        </div>
                        <p className="text-[10px] text-[#8A8C94] truncate max-w-[190px]">
                          {item.shiftName || 'General Shift (09:30 AM – 06:30 PM)'}
                        </p>
                      </div>
                    )}

                    {isAbsent && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#6E7079] font-medium">Status:</span>
                          <span className="font-bold text-red-700 dark:text-red-400 text-xs flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                            Marked Absent
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#8A8C94]">LOP Deduction:</span>
                          <span className="font-mono text-red-700 dark:text-red-400 font-bold">
                            ₹{item.dailyWage}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#8A8C94]">No check-in log recorded today</p>
                      </div>
                    )}

                    {isPresent && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#6E7079] font-medium">
                            {(item.location || '').toLowerCase().includes('outdoor') ? 'Duty Status:' : 'Punch In:'}
                          </span>
                          <span className={`font-bold text-xs ${
                            (item.location || '').toLowerCase().includes('outdoor')
                              ? 'text-indigo-700 dark:text-indigo-400'
                              : 'font-mono text-emerald-700 dark:text-emerald-400'
                          }`}>
                            {(item.location || '').toLowerCase().includes('outdoor')
                              ? 'Gone for Outdoor Duty'
                              : item.punchIn || '09:15 AM'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#8A8C94]">Attendance:</span>
                          <span className={`font-bold ${
                            (item.location || '').toLowerCase().includes('outdoor')
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}>
                            {(item.location || '').toLowerCase().includes('outdoor')
                              ? 'Present (On-Duty)'
                              : 'On-Time (Pre-09:30 AM)'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {emp.phone && (
                      <a
                        href={`tel:${emp.phone}`}
                        className="w-8 h-8 rounded-[6px] bg-[#FAF9F5] dark:bg-[#1A1C22] hover:bg-[#ECEAE2] text-[#4F525B] dark:text-zinc-300 flex items-center justify-center transition-colors border border-[#E5E3DC] dark:border-[#282A33]"
                        title={`Call ${emp.name} (${emp.phone})`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {onViewEmployeeDetail && (
                      <button
                        type="button"
                        onClick={() => {
                          onViewEmployeeDetail(emp);
                          onClose();
                        }}
                        className="h-8 px-3 rounded-[6px] bg-[#18191E] hover:bg-[#2A2B33] text-white font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <span>View Dossier</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-10 px-4 text-center space-y-2.5 bg-[#FAF9F5] dark:bg-[#16171B] rounded-[10px] border border-dashed border-[#E5E3DC] dark:border-[#282A33]">
              <div className="w-10 h-10 rounded-[8px] bg-white dark:bg-[#1F2128] border border-[#E5E3DC] dark:border-[#282A33] text-[#8A8C94] flex items-center justify-center mx-auto">
                <Search className="w-5 h-5" />
              </div>
              <h4 className="text-xs font-bold text-[#18191E] dark:text-white">No personnel found</h4>
              <p className="text-xs text-[#6E7079] dark:text-[#9DA0AB] max-w-sm mx-auto">
                No employees match the filter criteria in "{activeTab.toUpperCase()}" category.
              </p>
            </div>
          )}
        </div>
      </div>
    </MasterModal>
  );
};
