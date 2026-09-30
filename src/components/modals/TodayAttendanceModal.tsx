import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  Clock,
  UserCheck,
  UserX,
  Palmtree,
  Users,
  Download,
  Phone,
  Mail,
  Building2,
  Calendar,
  ChevronRight,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { DailyWorkforcePayrollMetrics, DailyEmployeeStatusItem } from '../../utils/dashboardPayrollMetrics';
import { BackendEmployee } from '../../services/api';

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

  // Reset tab when modal opens with new initialTab
  React.useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Extract departments for filter dropdown
  const allDepartments = useMemo(() => {
    const set = new Set<string>();
    (metrics.breakdown || []).forEach((item) => {
      if (item.employee?.department) {
        set.add(item.employee.department);
      }
    });
    return Array.from(set).sort();
  }, [metrics.breakdown]);

  // Current list based on active tab
  const rawList: DailyEmployeeStatusItem[] = useMemo(() => {
    switch (activeTab) {
      case 'late':
        return metrics.lateList || [];
      case 'on_leave':
        return metrics.onLeaveList || [];
      case 'absent':
        return metrics.absentList || [];
      case 'present':
        return metrics.presentList || [];
      case 'total':
      default:
        return metrics.breakdown || [];
    }
  }, [activeTab, metrics]);

  // Filter list by search query and department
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

  // Format today's date
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  // Export current view to CSV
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
      `"${item.status.toUpperCase()}"`,
      `"${item.punchIn || '-'}"`,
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
      `CMK_Attendance_${activeTab.toUpperCase()}_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
      <div
        className="bg-white dark:bg-[#1C1C1E] rounded-[32px] border border-slate-200 dark:border-[var(--color-border)] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-slate-800 dark:text-[var(--color-text-primary)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ======================================================== */}
        {/* MODAL HEADER                                             */}
        {/* ======================================================== */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 via-white to-slate-50 dark:from-[var(--surface-2)] dark:via-[var(--surface-1)] dark:to-[var(--surface-2)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#65A30D] animate-ping" />
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight">
                Live Attendance & Workforce Roster
              </h2>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-[var(--color-text-muted)] mt-1 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{todayFormatted}</span>
              <span>•</span>
              <span className="text-[#65A30D] dark:text-[#A3E635] font-bold">Shift: 09:30 AM – 06:30 PM</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-center">
            <button
              onClick={handleExportCsv}
              className="py-2 px-3.5 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-[var(--color-text-secondary)] font-bold text-xs flex items-center gap-1.5 transition-colors border border-slate-200 dark:border-[var(--color-border)] shadow-xs"
              title="Export this list to CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-600 dark:text-[var(--color-text-secondary)] flex items-center justify-center transition-colors border border-slate-200 dark:border-[var(--color-border)]"
              title="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* TAB BAR (LATE, ON LEAVE, ABSENT, PRESENT, ALL)           */}
        {/* ======================================================== */}
        <div className="px-5 pt-3 border-b border-slate-100 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)]">
          <div className="flex items-center gap-2 overflow-x-auto pb-3 scrollbar-none">
            {/* LATE TAB */}
            <button
              onClick={() => setActiveTab('late')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                activeTab === 'late'
                  ? 'bg-amber-500 text-white border-amber-600 shadow-md shadow-amber-500/20'
                  : 'bg-amber-50/70 text-amber-900 hover:bg-amber-100 border-amber-200/80'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Late Arrivals</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black font-mono ${
                  activeTab === 'late'
                    ? 'bg-amber-700 text-white'
                    : 'bg-amber-200/80 text-amber-950'
                }`}
              >
                {metrics.lateEmployees}
              </span>
            </button>

            {/* ON LEAVE TAB */}
            <button
              onClick={() => setActiveTab('on_leave')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                activeTab === 'on_leave'
                  ? 'bg-sky-600 text-white border-sky-700 shadow-md shadow-sky-600/20'
                  : 'bg-sky-50/70 text-sky-900 hover:bg-sky-100 border-sky-200/80'
              }`}
            >
              <Palmtree className="w-4 h-4" />
              <span>On Leave Today</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black font-mono ${
                  activeTab === 'on_leave' ? 'bg-sky-800 text-white' : 'bg-sky-200/80 text-sky-950'
                }`}
              >
                {metrics.onLeaveEmployees}
              </span>
            </button>

            {/* ABSENT TAB */}
            <button
              onClick={() => setActiveTab('absent')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                activeTab === 'absent'
                  ? 'bg-rose-600 text-white border-rose-700 shadow-md shadow-rose-600/20'
                  : 'bg-rose-50/70 text-rose-900 hover:bg-rose-100 border-rose-200/80'
              }`}
            >
              <UserX className="w-4 h-4" />
              <span>Absent Today</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black font-mono ${
                  activeTab === 'absent'
                    ? 'bg-rose-800 text-white'
                    : 'bg-rose-200/80 text-rose-950'
                }`}
              >
                {metrics.absentEmployees}
              </span>
            </button>

            {/* PRESENT TAB */}
            <button
              onClick={() => setActiveTab('present')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                activeTab === 'present'
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-md shadow-emerald-600/20'
                  : 'bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100 border-emerald-200/80'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Present On-Time</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black font-mono ${
                  activeTab === 'present'
                    ? 'bg-emerald-800 text-white'
                    : 'bg-emerald-200/80 text-emerald-950'
                }`}
              >
                {metrics.presentEmployees}
              </span>
            </button>

            {/* ALL STAFF TAB */}
            <button
              onClick={() => setActiveTab('total')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 shrink-0 border ${
                activeTab === 'total'
                  ? 'bg-[#111214] text-white border-slate-900 shadow-md shadow-slate-900/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>All Staff</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-black font-mono ${
                  activeTab === 'total' ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {metrics.totalEmployees}
              </span>
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* SEARCH, DEPARTMENT FILTER & CONTEXT BANNER               */}
        {/* ======================================================== */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-[var(--color-border)] bg-slate-50/60 dark:bg-[var(--surface-2)]/60 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Live Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search staff by name, code (e.g. 12, 2002), designation..."
                className="w-full bg-white dark:bg-[var(--surface-1)] text-xs text-slate-900 dark:text-[var(--color-text-primary)] pl-10 pr-9 py-2.5 rounded-2xl border border-slate-200 dark:border-[var(--color-border)] focus:border-[#111214] dark:focus:border-[var(--surface-4)] outline-none font-medium transition-all shadow-2xs"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Department Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] text-xs font-bold px-3 py-2.5 rounded-2xl text-slate-700 dark:text-[var(--color-text-secondary)] outline-none cursor-pointer shadow-2xs min-w-[170px]"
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

          {/* Context Banner */}
          <div className="flex items-center justify-between text-xs font-medium px-1">
            <div className="flex items-center gap-2">
              {activeTab === 'late' && (
                <span className="text-amber-800 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                  Shift punch-in after 09:30 AM cutoff • {filteredList.length} staff displayed
                </span>
              )}
              {activeTab === 'on_leave' && (
                <span className="text-sky-800 dark:text-sky-300 bg-sky-100/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                  Approved leaves for today • {filteredList.length} staff displayed
                </span>
              )}
              {activeTab === 'absent' && (
                <span className="text-rose-800 dark:text-rose-300 bg-rose-100/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                  No biometric or app punch recorded • {filteredList.length} staff displayed
                </span>
              )}
              {activeTab === 'present' && (
                <span className="text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                  Punched in on-time before 09:30 AM • {filteredList.length} staff displayed
                </span>
              )}
              {activeTab === 'total' && (
                <span className="text-slate-800 dark:text-slate-200 bg-slate-200/70 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                  Complete workforce roster • {filteredList.length} staff displayed
                </span>
              )}
            </div>

            {onNavigateTab && (
              <button
                onClick={() => {
                  onClose();
                  onNavigateTab('attendance');
                }}
                className="text-[11px] font-bold text-slate-500 dark:text-[var(--color-text-muted)] hover:text-slate-900 dark:hover:text-[var(--color-text-primary)] flex items-center gap-1 transition-colors"
              >
                <span>View Full Attendance Register</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* EMPLOYEE LIST / CARDS CONTAINER                          */}
        {/* ======================================================== */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-white dark:bg-[var(--surface-1)]">
          {filteredList.length > 0 ? (
            filteredList.map((item) => {
              const emp = item.employee;
              const isLate = item.status === 'late';
              const isOnLeave = item.status === 'on_leave';
              const isAbsent = item.status === 'absent';
              const isPresent = item.status === 'present';

              return (
                <div
                  key={emp.id || emp.employee_code}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group hover:shadow-md ${
                    isLate
                      ? 'bg-amber-50/20 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800/60 hover:border-amber-300'
                      : isOnLeave
                      ? 'bg-sky-50/20 dark:bg-sky-950/20 border-sky-200/80 dark:border-sky-800/60 hover:border-sky-300'
                      : isAbsent
                      ? 'bg-rose-50/20 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/60 hover:border-rose-300'
                      : 'bg-emerald-50/10 dark:bg-emerald-950/10 border-emerald-200/60 dark:border-emerald-800/60 hover:border-emerald-300'
                  }`}
                >
                  {/* Left: Staff Avatar & Basic Info */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <img
                        src={emp.avatar}
                        alt={emp.name}
                        className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white dark:ring-[var(--surface-3)] shadow-xs"
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center ${
                          isLate
                            ? 'bg-amber-500'
                            : isOnLeave
                            ? 'bg-sky-500'
                            : isAbsent
                            ? 'bg-rose-500'
                            : 'bg-emerald-500'
                        }`}
                        title={item.status}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-black text-slate-900 truncate">{emp.name}</h4>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 shadow-2xs">
                          {emp.employee_code || emp.id}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                        {emp.designation || 'Staff'} •{' '}
                        <strong className="text-slate-700">{emp.department || 'GENERAL'}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400 font-medium flex items-center gap-2 mt-0.5">
                        <span>{emp.branch || 'Head Office'}</span>
                        {emp.phone && (
                          <>
                            <span>•</span>
                            <span className="font-mono text-slate-500">{emp.phone}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Attendance / Leave Contextual Badge */}
                  <div className="shrink-0 bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-2xs min-w-[200px]">
                    {isLate && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-bold">Punch In:</span>
                          <span className="font-black font-mono text-amber-700 dark:text-amber-300 text-sm">
                            {item.punchIn || '09:45 AM'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-slate-500">Shift Cutoff:</span>
                          <span className="font-bold text-slate-600 dark:text-slate-300">09:30 AM</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-slate-500">Delay:</span>
                          <span className="font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.2 rounded border border-amber-200 dark:border-amber-800/60">
                            +{item.lateMinutes || 18} mins late
                          </span>
                        </div>
                      </div>
                    )}

                    {isOnLeave && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-bold">Leave Type:</span>
                          <span className="font-black text-sky-700 dark:text-sky-300 text-xs">
                            {item.leaveType || 'Casual Leave (CL)'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-slate-500">Duration:</span>
                          <span className="font-bold text-slate-600 dark:text-slate-300">Full Day (Approved)</span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate max-w-[190px]">
                          "{item.leaveReason || 'Family & personal leave'}"
                        </p>
                      </div>
                    )}

                    {isAbsent && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-bold">Status:</span>
                          <span className="font-black text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.2 rounded border border-rose-200 dark:border-rose-800/60">
                            Absent / Unpunched
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-slate-500">Shift:</span>
                          <span className="font-bold text-slate-600 dark:text-slate-300">09:30 AM - 06:30 PM</span>
                        </div>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500">No punch registered today</p>
                      </div>
                    )}

                    {isPresent && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-bold">Punch In:</span>
                          <span className="font-black font-mono text-emerald-700 dark:text-emerald-300 text-sm">
                            {item.punchIn || '09:15 AM'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-slate-500">Punctuality:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.2 rounded border border-emerald-200 dark:border-emerald-800/60">
                            On-Time (Pre-09:30 AM)
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 dark:text-slate-500">Working Hours:</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">{item.workingHours || '09h 15m'}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {emp.phone && (
                      <a
                        href={`tel:${emp.phone}`}
                        className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center transition-colors border border-slate-200 dark:border-slate-700"
                        title={`Call ${emp.name} (${emp.phone})`}
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    )}

                    {onViewEmployeeDetail && (
                      <button
                        onClick={() => {
                          onViewEmployeeDetail(emp);
                          onClose();
                        }}
                        className="py-2 px-3.5 rounded-xl bg-[#111214] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-black text-xs flex items-center gap-1.5 transition-colors shadow-xs border border-transparent dark:border-slate-700"
                      >
                        <span>View Dossier</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#A3E635]" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 px-4 text-center space-y-3 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">No personnel found</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                No employees match the filter criteria in "{activeTab.toUpperCase()}" category.
              </p>
              {(searchQuery || selectedDept !== 'all') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedDept('all');
                  }}
                  className="py-1.5 px-3 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Reset Search & Filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* MODAL FOOTER                                             */}
        {/* ======================================================== */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-slate-600 dark:text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <strong>{metrics.lateEmployees}</strong> Late
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              <strong>{metrics.onLeaveEmployees}</strong> On Leave
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <strong>{metrics.absentEmployees}</strong> Absent
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <strong>{metrics.presentEmployees}</strong> Present
            </span>
            <span className="text-slate-400">|</span>
            <span>
              Total: <strong>{metrics.totalEmployees}</strong> Active Staff
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="py-2 px-5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
