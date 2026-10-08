import { useLiveSocket } from '../../services/socket';
import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { attendanceService, exportService } from '../../services/api';
import {
  Clock,
  MapPin,
  Calendar,
  CheckCircle,
  AlertTriangle,
  FileCheck,
  Search,
  Filter,
  Download,
  Users,
  Building,
  RefreshCw,
  SlidersHorizontal,
  Check,
  X,
  Smartphone,
  ScanFace,
  Fingerprint,
  Play,
  Square,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  ListOrdered,
  CalendarDays,
  Eye,
  Info,
  Tag,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const AttendanceView: React.FC = () => {
  const {
    currentUser,
    setModalState,
    activeRole,
    showToast,
    isCheckedIn,
    workingSeconds,
    handleToggleCheckIn,
    attendanceRecords,
    employees,
  } = useHRMS();

  const isHRorAdmin = activeRole === 'super_admin' || activeRole === 'hr_manager' || activeRole === 'department_manager';

  // Month & Year Filter State
  const currentRealMonth = MONTH_NAMES[new Date().getMonth()];
  const [filterMonth, setFilterMonth] = useState<string>(currentRealMonth || 'October');
  const [filterYear, setFilterYear] = useState<number>(new Date().getFullYear());

  // View Mode: 'matrix' (Monthly Register Muster Roll) vs 'logs' (Detailed Daily Records) vs 'mobile_punches' vs 'biometric_punches'
  const [viewMode, setViewMode] = useState<'matrix' | 'logs' | 'mobile_punches' | 'biometric_punches'>('matrix');

  // Source Filter: 'all' | 'biometric' | 'mobile' | 'web'
  const [filterSource, setFilterSource] = useState<'all' | 'biometric' | 'mobile' | 'web'>('all');

  // Mobile Punch Logs filter state (supports both full month view and single-day filter)
  const [mobileFilterScope, setMobileFilterScope] = useState<'month' | 'date'>('month');
  const [mobilePunchDate, setMobilePunchDate] = useState<string>(
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [mobilePunchLogs, setMobilePunchLogs] = useState<any[]>([]);
  const [mobilePunchLoading, setMobilePunchLoading] = useState(false);
  const [mobilePunchPhotoModal, setMobilePunchPhotoModal] = useState<any | null>(null);

  // Biometric Machine Punch Logs filter state (supports both full month view and single-day filter)
  const [biometricFilterScope, setBiometricFilterScope] = useState<'month' | 'date'>('month');
  const [biometricDate, setBiometricDate] = useState<string>(
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [biometricLogs, setBiometricLogs] = useState<any[]>([]);
  const [biometricLoading, setBiometricLoading] = useState(false);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDept, setFilterDept] = useState<string>(
    activeRole === 'department_manager' && currentUser.department
      ? currentUser.department
      : 'all'
  );

  // Data States
  const [loading, setLoading] = useState(false);
  const [monthlyData, setMonthlyData] = useState<any>(null);
  const [liveLogs, setLiveLogs] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);

  // Inspection Modal States
  const [selectedEmployeeDossier, setSelectedEmployeeDossier] = useState<any | null>(null);
  const [auditLog, setAuditLog] = useState<any | null>(null);

  // Real-time socket listener
  const { isConnected: isSocketConnected } = useLiveSocket((punchData) => {
    if (punchData && punchData.id) {
      setLiveLogs((prev) => {
        const filtered = prev.filter((p) => p.id !== punchData.id);
        return [punchData, ...filtered];
      });
      const empName = punchData.employee?.user?.name || punchData.employeeName || 'Staff Member';
      const punchType = (punchData.type || 'in').toUpperCase();
      showToast(`⚡ Realtime: ${empName} clocked ${punchType}`);
      if (isHRorAdmin) {
        attendanceService.getStats().then((res) => {
          if (res.success && res.data) setStats(res.data);
        }).catch(() => {});
      }
    }
  });

  const uniqueDepartments = useMemo(() => {
    const depts = new Set((employees || []).map((e) => e.department).filter(Boolean));
    return ['all', ...Array.from(depts)];
  }, [employees]);

  // Fetch complete monthly attendance summary & logs
  const fetchAttendanceData = async () => {
    setLoading(true);
    try {
      if (isHRorAdmin) {
        const summaryPromise = attendanceService.getMonthlySummary({
          month: filterMonth,
          year: filterYear,
          department: filterDept !== 'all' ? filterDept : undefined,
          search: searchTerm.trim() ? searchTerm : undefined,
        });

        const logsPromise = attendanceService.getAttendance({
          month: filterMonth,
          year: filterYear,
          department: filterDept !== 'all' ? filterDept : undefined,
          status: filterStatus !== 'all' ? filterStatus : undefined,
          search: searchTerm.trim() ? searchTerm : undefined,
          take: 5000,
        });

        const [summaryRes, logsRes] = await Promise.allSettled([summaryPromise, logsPromise]);

        if (summaryRes.status === 'fulfilled' && summaryRes.value?.success && summaryRes.value.data) {
          setMonthlyData(summaryRes.value.data);
        }
        if (logsRes.status === 'fulfilled' && logsRes.value?.success && Array.isArray(logsRes.value.data)) {
          setLiveLogs(logsRes.value.data);
        }
      } else {
        // Employee ESS view
        const empLogsPromise = attendanceService.getAttendance({
          month: filterMonth,
          year: filterYear,
          employeeId: currentUser.id || currentUser.employeeCode,
        });
        const myStatsPromise = attendanceService.getMyStats();

        const [empRes, statsRes] = await Promise.allSettled([empLogsPromise, myStatsPromise]);

        if (empRes.status === 'fulfilled' && empRes.value?.success && Array.isArray(empRes.value.data)) {
          setLiveLogs(empRes.value.data);
        }
        if (statsRes.status === 'fulfilled' && statsRes.value?.success && statsRes.value.data) {
          setStats(statsRes.value.data);
        }
      }
    } catch (err) {
      console.error('Failed to load month-wise attendance data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendanceData();
  }, [filterMonth, filterYear, filterDept]);

  // Fetch mobile punch logs when month, date, or scope changes or tab is active (No mock fallbacks)
  useEffect(() => {
    if (viewMode !== 'mobile_punches' || !isHRorAdmin) return;
    setMobilePunchLoading(true);
    const queryParams: any = { source: 'mobile' };
    if (mobileFilterScope === 'month') {
      queryParams.month = filterMonth;
      queryParams.year = filterYear;
      queryParams.take = 5000;
    } else {
      queryParams.startDate = mobilePunchDate;
      queryParams.endDate = mobilePunchDate;
      queryParams.take = 500;
    }

    attendanceService.getAttendance(queryParams)
      .then((res: any) => {
        const raw = res?.success && Array.isArray(res.data) ? res.data : [];
        const filtered = raw.filter((r: any) => {
          const loc = (r.location || '').toLowerCase();
          return r.source === 'mobile' || loc.includes('mobile') || loc.includes('gps') || loc.includes('selfie') || r.selfieUrl || r.punchPhotoUrl;
        });
        setMobilePunchLogs(filtered);
      })
      .catch(() => setMobilePunchLogs([]))
      .finally(() => setMobilePunchLoading(false));
  }, [viewMode, mobileFilterScope, filterMonth, filterYear, mobilePunchDate, isHRorAdmin]);

  // Fetch biometric hardware punch logs when month, date, or scope changes or tab is active
  useEffect(() => {
    if (viewMode !== 'biometric_punches' || !isHRorAdmin) return;
    setBiometricLoading(true);
    const queryParams: any = { source: 'biometric' };
    if (biometricFilterScope === 'month') {
      queryParams.month = filterMonth;
      queryParams.year = filterYear;
      queryParams.take = 5000;
    } else {
      queryParams.startDate = biometricDate;
      queryParams.endDate = biometricDate;
      queryParams.take = 500;
    }

    attendanceService.getAttendance(queryParams)
      .then((res: any) => {
        const raw = res?.success && Array.isArray(res.data) ? res.data : [];
        const filtered = raw.filter((r: any) => {
          const loc = (r.location || '').toLowerCase();
          return r.source === 'biometric' || loc.includes('biometric') || loc.includes('machine') || loc.includes('office-pc') || loc.includes('zkteco') || loc.includes('realtime');
        });
        setBiometricLogs(filtered);
      })
      .catch(() => setBiometricLogs([]))
      .finally(() => setBiometricLoading(false));
  }, [viewMode, biometricFilterScope, filterMonth, filterYear, biometricDate, isHRorAdmin]);

  // Re-filter logs when status or search changes locally or in backend
  const filteredEmployeesInMatrix = useMemo(() => {
    if (!monthlyData?.employees) return [];
    return monthlyData.employees.filter((emp: any) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch = !q || emp.name.toLowerCase().includes(q) || emp.employeeCode.toLowerCase().includes(q);
      const matchesDept = filterDept === 'all' || emp.department === filterDept;

      if (!matchesSearch || !matchesDept) return false;

      // Status filter in matrix view
      if (filterStatus === 'on_leave') {
        return emp.stats.leave > 0;
      } else if (filterStatus === 'late') {
        return emp.stats.late > 0;
      } else if (filterStatus === 'absent') {
        return emp.stats.absent > 0;
      } else if (filterStatus === 'half_day') {
        return emp.stats.halfDay > 0;
      }
      return true;
    });
  }, [monthlyData, searchTerm, filterDept, filterStatus]);

  // Punch source metrics for quick tally
  const punchSourceCounts = useMemo(() => {
    let biometric = 0;
    let mobile = 0;
    let web = 0;
    liveLogs.forEach((log) => {
      const loc = (log.location || '').toLowerCase();
      const metaSrc = (log.source || '').toLowerCase();
      if (metaSrc === 'biometric' || loc.includes('biometric') || loc.includes('machine') || loc.includes('office-pc') || loc.includes('zkteco') || loc.includes('realtime')) {
        biometric++;
      } else if (metaSrc === 'mobile' || loc.includes('mobile') || loc.includes('gps') || loc.includes('selfie') || log.geofenceValid) {
        mobile++;
      } else {
        web++;
      }
    });
    return { all: liveLogs.length, biometric, mobile, web };
  }, [liveLogs]);

  const filteredLogsList = useMemo(() => {
    return liveLogs.filter((log) => {
      const name = (log.employeeName || log.name || '').toLowerCase();
      const code = (log.employeeCode || log.employee_code || '').toLowerCase();
      const dept = log.department || '';
      const status = log.status || 'present';
      const loc = (log.location || '').toLowerCase();
      const metaSrc = (log.source || '').toLowerCase();

      let resolvedSource: 'biometric' | 'mobile' | 'web' = 'web';
      if (metaSrc === 'biometric' || loc.includes('biometric') || loc.includes('machine') || loc.includes('office-pc') || loc.includes('zkteco') || loc.includes('realtime')) {
        resolvedSource = 'biometric';
      } else if (metaSrc === 'mobile' || loc.includes('mobile') || loc.includes('gps') || loc.includes('selfie') || log.geofenceValid) {
        resolvedSource = 'mobile';
      }

      const q = searchTerm.toLowerCase().trim();
      const matchesSearch = !q || name.includes(q) || code.includes(q);
      const matchesStatus = filterStatus === 'all' || status === filterStatus;
      const matchesDept = filterDept === 'all' || dept === filterDept;
      const matchesSource = filterSource === 'all' || resolvedSource === filterSource;

      return matchesSearch && matchesStatus && matchesDept && matchesSource;
    });
  }, [liveLogs, searchTerm, filterStatus, filterDept, filterSource]);

  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleExportCsv = async () => {
    try {
      await exportService.downloadAttendanceCsv(filterMonth, filterYear);
      showToast(`Muster Roll CSV for ${filterMonth} ${filterYear} downloaded successfully.`);
    } catch (err: any) {
      showToast('Failed to export attendance CSV: ' + err.message);
    }
  };

  // Helper for matrix cell status badge
  const renderMatrixBadge = (cell: any, emp: any) => {
    if (!cell) return <span className="text-slate-300 dark:text-slate-600">-</span>;

    const { status, punchIn, punchOut, leaveType, leaveReason, day, source } = cell;

    if (status === 'upcoming') {
      return (
        <span
          title={`Day ${day}: Upcoming / Scheduled Workday`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md font-mono text-[11px] text-slate-400 dark:text-slate-500 bg-slate-50/60 dark:bg-[#222224] border border-slate-200/60 dark:border-[#333336]"
        >
          -
        </span>
      );
    } else if (status === 'present') {
      const isBio = source === 'biometric';
      const isMob = source === 'mobile';
      const sourceTag = isBio ? ' [Biometric Machine]' : isMob ? ' [Mobile GPS]' : '';
      return (
        <span
          title={`Day ${day}: Present${sourceTag} (${punchIn} - ${punchOut})`}
          className={`inline-flex items-center justify-center w-7 h-7 rounded-md font-mono font-bold text-[11px] hover:scale-110 transition-transform cursor-pointer shadow-2xs relative ${
            isBio
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
              : isMob
              ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-700'
              : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
          }`}
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          P
          {isBio && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-[#1C1C1E]" title="Biometric Machine Verified" />
          )}
          {isMob && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-sky-400 ring-1 ring-white dark:ring-[#1C1C1E]" title="Mobile GPS Verified" />
          )}
        </span>
      );
    } else if (status === 'late') {
      const isBio = source === 'biometric';
      const isMob = source === 'mobile';
      const sourceTag = isBio ? ' [Biometric Machine]' : isMob ? ' [Mobile GPS]' : '';
      return (
        <span
          title={`Day ${day}: Late Punch In${sourceTag} (${punchIn})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md font-mono font-bold text-[11px] bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:scale-110 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          L
          {isBio && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-[#1C1C1E]" title="Biometric Machine Verified" />
          )}
          {isMob && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-sky-400 ring-1 ring-white dark:ring-[#1C1C1E]" title="Mobile GPS Verified" />
          )}
        </span>
      );
    } else if (status === 'on_leave') {
      return (
        <span
          title={`Day ${day}: Approved Leave (${leaveType || 'Leave'} - ${leaveReason || 'Authorized'})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md font-mono font-black text-[10px] bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700 hover:scale-110 transition-transform cursor-pointer shadow-xs ring-1 ring-blue-400/60"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          LV
        </span>
      );
    } else if (status === 'half_day') {
      return (
        <span
          title={`Day ${day}: Half Day (${punchIn} - ${punchOut})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md font-mono font-bold text-[10px] bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 hover:scale-110 transition-transform cursor-pointer shadow-2xs"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          HD
        </span>
      );
    } else if (status === 'weekly_off') {
      return (
        <span
          title={`Day ${day}: Sunday Weekly Off`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md font-mono font-bold text-[10px] bg-slate-100 dark:bg-[#262628] text-slate-400 dark:text-slate-400 border border-slate-200 dark:border-[#38383A]"
        >
          WO
        </span>
      );
    } else {
      return (
        <span
          title={`Day ${day}: Absent / Unpunched`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-md font-mono font-bold text-[11px] bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 hover:scale-110 transition-transform cursor-pointer shadow-2xs"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          A
        </span>
      );
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12">
      {/* 1. Header Command Ribbon & Month-Year Navigator */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-6 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#111214] dark:bg-[#2C2C2E] text-[#A3E635] flex items-center justify-center font-black shadow-sm">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-[#111318] dark:text-white tracking-tight">
                    {isHRorAdmin ? 'Enterprise Attendance & Leave Register' : 'My Attendance & Leave History'}
                  </h2>
                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                    MONTH-WISE AUDIT
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {isHRorAdmin
                    ? 'Complete monthly muster roll, day-by-day punch logs, and leave days history across all departments'
                    : `View your monthly punch logs, approved leaves, working hours, and regularization requests`}
                </p>
              </div>
            </div>
          </div>

          {/* Month & Year Selectors & Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Month Dropdown */}
            <div className="flex items-center bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] rounded-2xl p-1 shadow-2xs">
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#111318] dark:text-slate-200 px-3 py-1.5 outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((m) => (
                  <option key={m} value={m} className="bg-white dark:bg-[#1C1C1E] text-slate-900 dark:text-slate-100">
                    {m}
                  </option>
                ))}
              </select>

              {/* Year Dropdown */}
              <select
                value={filterYear}
                onChange={(e) => setFilterYear(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-[#111318] dark:text-slate-200 px-2 py-1.5 border-l border-slate-200 dark:border-[#3A3A3C] outline-none cursor-pointer"
              >
                <option value={2025} className="bg-white dark:bg-[#1C1C1E] text-slate-900 dark:text-slate-100">2025</option>
                <option value={2026} className="bg-white dark:bg-[#1C1C1E] text-slate-900 dark:text-slate-100">2026</option>
                <option value={2027} className="bg-white dark:bg-[#1C1C1E] text-slate-900 dark:text-slate-100">2027</option>
              </select>
            </div>

            {/* Quick "Current Month" Button */}
            <button
              onClick={() => {
                setFilterMonth(currentRealMonth);
                setFilterYear(2026);
              }}
              className={`px-3 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                filterMonth === currentRealMonth && filterYear === 2026
                  ? 'bg-[#111214] dark:bg-white/15 text-[#A3E635]'
                  : 'bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-slate-700 dark:text-slate-300'
              }`}
            >
              This Month
            </button>

            {/* Refresh Button */}
            <button
              onClick={fetchAttendanceData}
              disabled={loading}
              title="Refresh monthly data"
              className="p-2 rounded-2xl bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand-600' : ''}`} />
            </button>

            {/* Export CSV Button */}
            <Button
              onClick={handleExportCsv}
              variant="outline"
              size="sm"
              className="rounded-2xl px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs border-slate-200 dark:border-[#3A3A3C] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#2C2C2E]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export {filterMonth} Register CSV</span>
            </Button>
          </div>
        </div>

        {/* Quick Month Navigator Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 pt-1 border-t border-slate-100 dark:border-[#2C2C2E] text-xs scrollbar-none">
          <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 mr-2 tracking-wider shrink-0">Select Month:</span>
          {MONTH_NAMES.map((m) => {
            const isSelected = filterMonth === m;
            return (
              <button
                key={m}
                onClick={() => setFilterMonth(m)}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-[#111214] dark:bg-white/15 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#2C2C2E] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Monthly Executive Summary KPI Cards */}
      {isHRorAdmin && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <MetricCard
            title="Monitored Workforce"
            value={`${monthlyData?.companyMetrics?.totalEmployees ?? employees?.length ?? 110} Staff`}
            subtitle={`${filterMonth} ${filterYear} Master Roster`}
            icon={Users}
            accentColor="brand"
          />
          <MetricCard
            title="Monthly Attendance Rate"
            value={`${monthlyData?.companyMetrics?.avgAttendancePercentage ?? 0}%`}
            subtitle={`${monthlyData?.companyMetrics?.totalPresentDays ?? 0} Duty days logged`}
            icon={CheckCircle}
            accentColor="brand"
          />
          <div
            onClick={() => setFilterStatus(filterStatus === 'on_leave' ? 'all' : 'on_leave')}
            className="cursor-pointer transition-transform hover:scale-[1.02]"
            title="Click to toggle filter for employees on leave"
          >
            <MetricCard
              title="Approved Leave Days"
              value={`${monthlyData?.companyMetrics?.totalLeaveDays ?? 0} Days`}
              subtitle={filterStatus === 'on_leave' ? 'Active Filter: Showing Leaves' : 'Click to isolate leave days'}
              icon={CalendarDays}
              accentColor="blue"
            />
          </div>
          <MetricCard
            title="Late Marks & Half Days"
            value={`${monthlyData?.companyMetrics?.totalLateDays ?? 0} L / ${monthlyData?.companyMetrics?.totalHalfDays ?? 0} HD`}
            subtitle="Shift cutoff exceptions"
            icon={AlertTriangle}
            accentColor="amber"
          />
          <MetricCard
            title="Total Working Hours"
            value={monthlyData?.companyMetrics?.totalWorkingHours ?? '0 hrs'}
            subtitle={`${monthlyData?.companyMetrics?.totalBiometricPunches ?? 0} Bio • ${monthlyData?.companyMetrics?.totalMobilePunches ?? 0} Mobile`}
            icon={Clock}
            accentColor="purple"
          />
        </div>
      )}

      {/* 3. Employee Clock In Banner (When in ESS Mode) */}
      {!isHRorAdmin && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black ${
                isCheckedIn ? 'bg-[#A3E635] text-[#111214]' : 'bg-slate-100 dark:bg-[#2C2C2E] text-slate-400 dark:text-slate-500'
              }`}
            >
              <Clock className="w-7 h-7 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-[#111318] dark:text-white">
                  {isCheckedIn ? 'You are currently Clocked In' : 'You are currently Clocked Out'}
                </h3>
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                    isCheckedIn
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-slate-100 dark:bg-[#2C2C2E] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#3A3A3C]'
                  }`}
                >
                  ● {isCheckedIn ? 'LIVE SESSION' : 'OFF DUTY'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                Staff: <strong className="text-slate-700 dark:text-slate-200">{currentUser.name}</strong> ({currentUser.employeeCode}) • Department: {currentUser.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <div className="text-right mr-2 hidden sm:block">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">Today's Session</span>
              <span className="text-lg font-mono font-black text-[#111318] dark:text-white">{formatTime(workingSeconds)}</span>
            </div>

            <Button
              onClick={handleToggleCheckIn}
              variant={isCheckedIn ? 'danger' : 'primary'}
              size="lg"
              className="rounded-2xl px-6 py-3 text-xs font-black shadow-md cursor-pointer"
              icon={isCheckedIn ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            >
              {isCheckedIn ? 'Punch Out & End Shift' : 'Punch In Attendance'}
            </Button>
          </div>
        </div>
      )}

      {/* 4. Controls Ribbon (View Mode Toggle, Search, Department, Status) */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-5 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* View Mode Toggle */}
        {isHRorAdmin && (
          <div className="flex flex-wrap items-center bg-slate-100 dark:bg-[#2C2C2E] p-1 rounded-2xl gap-1">
            <button
              onClick={() => setViewMode('matrix')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#111214] dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Muster Roll Grid</span>
            </button>
            <button
              onClick={() => setViewMode('logs')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                viewMode === 'logs'
                  ? 'bg-white dark:bg-[#1C1C1E] text-[#111214] dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>Detailed Records ({filteredLogsList.length})</span>
            </button>
            <button
              onClick={() => setViewMode('biometric_punches')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                viewMode === 'biometric_punches'
                  ? 'bg-white dark:bg-[#1C1C1E] text-emerald-800 dark:text-emerald-300 shadow-xs border border-emerald-200 dark:border-emerald-800/60'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
              }`}
            >
              <Fingerprint className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Biometric Machine ({punchSourceCounts.biometric})</span>
            </button>
            <button
              onClick={() => setViewMode('mobile_punches')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                viewMode === 'mobile_punches'
                  ? 'bg-white dark:bg-[#1C1C1E] text-sky-800 dark:text-sky-300 shadow-xs border border-sky-200 dark:border-sky-800/60'
                  : 'text-slate-600 dark:text-slate-400 hover:text-sky-700 dark:hover:text-sky-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Mobile GPS ({punchSourceCounts.mobile})</span>
            </button>
          </div>
        )}

        {/* Search & Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 dark:bg-[#2C2C2E] text-xs text-[#111214] dark:text-slate-200 pl-8 pr-3 py-2 rounded-2xl border border-slate-200 dark:border-[#3A3A3C] focus:bg-white dark:focus:bg-[#1C1C1E] focus:border-[#111214] dark:focus:border-slate-500 outline-none font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Source Filter (Biometric vs Mobile vs Web) */}
          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value as any)}
            className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs px-3 py-2 rounded-2xl text-[#111214] dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#1C1C1E] font-bold cursor-pointer"
          >
            <option value="all" className="bg-white dark:bg-[#1C1C1E]">All Sources ({punchSourceCounts.all})</option>
            <option value="biometric" className="bg-white dark:bg-[#1C1C1E]">📟 Biometric Machine ({punchSourceCounts.biometric})</option>
            <option value="mobile" className="bg-white dark:bg-[#1C1C1E]">📱 Mobile Punch ({punchSourceCounts.mobile})</option>
            <option value="web" className="bg-white dark:bg-[#1C1C1E]">💻 Web Portal ({punchSourceCounts.web})</option>
          </select>

          {/* Department Filter */}
          {isHRorAdmin && (
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs px-3 py-2 rounded-2xl text-[#111214] dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#1C1C1E] font-bold cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-[#1C1C1E]">All Depts ({uniqueDepartments.length - 1})</option>
              {uniqueDepartments
                .filter((d) => d !== 'all')
                .map((dept) => (
                  <option key={dept} value={dept} className="bg-white dark:bg-[#1C1C1E]">
                    {dept}
                  </option>
                ))}
            </select>
          )}

          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs px-3 py-2 rounded-2xl text-[#111214] dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#1C1C1E] font-bold cursor-pointer"
          >
            <option value="all" className="bg-white dark:bg-[#1C1C1E]">All Statuses</option>
            <option value="present" className="bg-white dark:bg-[#1C1C1E]">Present (On Time)</option>
            <option value="late" className="bg-white dark:bg-[#1C1C1E]">Late Arrival</option>
            <option value="on_leave" className="bg-white dark:bg-[#1C1C1E]">● On Leave (Leave Days)</option>
            <option value="half_day" className="bg-white dark:bg-[#1C1C1E]">Half Day</option>
            <option value="absent" className="bg-white dark:bg-[#1C1C1E]">Absent</option>
            <option value="weekly_off" className="bg-white dark:bg-[#1C1C1E]">Weekly Off (Sunday)</option>
          </select>

          {/* Reset Filters */}
          {(searchTerm || filterStatus !== 'all' || filterSource !== 'all' || (isHRorAdmin && filterDept !== 'all')) && (
            <button
              onClick={() => {
                setSearchTerm('');
                setFilterStatus('all');
                setFilterSource('all');
                setFilterDept('all');
              }}
              className="text-xs text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* 5. Main Content Area */}
      {isHRorAdmin && viewMode === 'matrix' && (
        /* ========================================================
           VIEW MODE 1: MONTHLY MUSTER ROLL REGISTER MATRIX
           ======================================================== */
        <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs bg-white dark:bg-[#1C1C1E]">
          {/* Table Header Details */}
          <div className="p-5 border-b border-slate-100 dark:border-[#2C2C2E] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50 dark:bg-[#222224]">
            <div>
              <h3 className="text-base font-black text-[#111318] dark:text-white flex items-center gap-2">
                <span>Monthly Muster Roll — {filterMonth} {filterYear}</span>
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-white/15 text-slate-700 dark:text-white">
                  {filteredEmployeesInMatrix.length} Employees
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Day-by-day attendance codes and approved leave days. Click any row to view employee's complete monthly dossier.
              </p>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
              <span className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60">
                <strong>P</strong>: Present
              </span>
              <span className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/60">
                <strong>L</strong>: Late
              </span>
              <span className="flex items-center gap-1 bg-blue-100 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded-md border border-blue-300 dark:border-blue-700 ring-1 ring-blue-400/60">
                <strong>LV</strong>: Leave
              </span>
              <span className="flex items-center gap-1 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/60">
                <strong>HD</strong>: Half Day
              </span>
              <span className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800/60">
                <strong>A</strong>: Absent
              </span>
              <span className="flex items-center gap-1 bg-slate-100 dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200 dark:border-[#3A3A3C]">
                <strong>WO</strong>: Off
              </span>
            </div>
          </div>

          {/* Matrix Scroll Container */}
          <div className="overflow-x-auto max-h-[700px] relative scrollbar-thin">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-[#222224] text-slate-600 dark:text-slate-300 text-[10px] font-black uppercase tracking-wider border-b border-slate-200 dark:border-[#2C2C2E] shadow-2xs">
                <tr>
                  <th className="py-3 px-3 sticky left-0 z-30 bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-white min-w-[220px] shadow-sm border-r border-slate-200 dark:border-[#2C2C2E]">
                    Employee
                  </th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300" title="Present Days">P</th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300" title="Late Arrivals">L</th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300" title="Half Days">HD</th>
                  <th className="py-3 px-2 text-center bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 font-black" title="Approved Leave Days">LV</th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300" title="Absent Days">A</th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300" title="Weekly Offs">WO</th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300 min-w-[65px]" title="Working Hours">Hours</th>
                  <th className="py-3 px-2 text-center bg-slate-100 dark:bg-[#222224] text-slate-700 dark:text-slate-300 min-w-[50px]" title="Attendance Rate">%</th>

                  {/* Calendar Days Headers (1..30/31) */}
                  {monthlyData?.calendarDays?.map((cDay: any) => (
                    <th
                      key={cDay.day}
                      className={`py-2 px-1 text-center min-w-[34px] border-l border-slate-200/60 dark:border-[#2C2C2E] ${
                        cDay.isWeeklyOff
                          ? 'bg-slate-200/80 dark:bg-[#2C2C2E] text-slate-700 dark:text-white font-black'
                          : 'bg-slate-100 dark:bg-[#222224] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-[11px] font-black">{cDay.day}</div>
                      <div className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase">{cDay.dayOfWeek}</div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                {filteredEmployeesInMatrix.length === 0 ? (
                  <tr>
                    <td colSpan={40} className="py-12 text-center text-slate-400 dark:text-slate-500">
                      <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="font-bold text-xs">No employee attendance records match your filter criteria.</p>
                      <button
                        onClick={() => {
                          setSearchTerm('');
                          setFilterStatus('all');
                          setFilterDept('all');
                        }}
                        className="mt-2 text-xs text-brand-600 dark:text-brand-400 font-bold hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredEmployeesInMatrix.map((emp: any) => (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#262628] transition-colors group cursor-pointer"
                      onClick={() => setSelectedEmployeeDossier(emp)}
                    >
                      {/* Sticky Employee Identity Cell */}
                      <td className="py-2.5 px-3 sticky left-0 z-10 bg-white dark:bg-[#1C1C1E] group-hover:bg-slate-50 dark:group-hover:bg-[#262628] shadow-sm border-r border-slate-100 dark:border-[#2C2C2E]">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={emp.avatar}
                            alt={emp.name}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[#3A3A3C] shrink-0"
                          />
                          <div className="truncate max-w-[150px]">
                            <p className="font-black text-xs text-[#111318] dark:text-white truncate leading-tight group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                              {emp.name}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono flex items-center gap-1.5 mt-0.5">
                              <span>{emp.employeeCode}</span>
                              <span>•</span>
                              <span className="truncate">{emp.department}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Summary Metrics */}
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/20">
                        {emp.stats.present}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-50/20 dark:bg-amber-950/20">
                        {emp.stats.late}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-purple-700 dark:text-purple-400 bg-purple-50/20 dark:bg-purple-950/20">
                        {emp.stats.halfDay}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-black text-blue-800 dark:text-blue-300 bg-blue-100/50 dark:bg-blue-950/30">
                        {emp.stats.leave > 0 ? (
                          <span className="bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black">
                            {emp.stats.leave}
                          </span>
                        ) : (
                          '0'
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-rose-700 dark:text-rose-400 bg-rose-50/20 dark:bg-rose-950/20">
                        {emp.stats.absent}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-slate-500 dark:text-slate-400">
                        {emp.stats.weeklyOff}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono font-bold text-[#111318] dark:text-slate-200 text-[11px]">
                        {emp.stats.workingHours}
                      </td>
                      <td className="py-2.5 px-2 text-center font-black text-[11px] text-slate-700 dark:text-slate-300">
                        {emp.stats.attendanceRate}%
                      </td>

                      {/* Daily Status Cells */}
                      {monthlyData?.calendarDays?.map((cDay: any) => {
                        const cell = emp.dailyStatus[cDay.day];
                        return (
                          <td
                            key={cDay.day}
                            className={`py-2 px-1 text-center border-l border-slate-100 dark:border-[#2C2C2E] ${
                              cDay.isWeeklyOff ? 'bg-slate-50/60 dark:bg-[#18181A]' : ''
                            }`}
                          >
                            {renderMatrixBadge(cell, emp)}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {viewMode === 'logs' && (
        <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs bg-white dark:bg-[#1C1C1E]">
          <div className="p-5 border-b border-slate-100 dark:border-[#2C2C2E] flex items-center justify-between bg-slate-50/50 dark:bg-[#222224]">
            <div>
              <h3 className="text-base font-black text-[#111318] dark:text-white">
                {isHRorAdmin
                  ? `Detailed Attendance Logs & Swipe History (${filteredLogsList.length} records)`
                  : `My Attendance Logs (${filterMonth} ${filterYear})`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Detailed biometric punch timings, shift durations, overtime, and leave days
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Showing {filteredLogsList.length} entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#222224] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-black tracking-wider border-b border-slate-100 dark:border-[#2C2C2E]">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Status / Leave Type</th>
                  <th className="py-3 px-3">Punch In</th>
                  <th className="py-3 px-3">Punch Out</th>
                  <th className="py-3 px-3">Shift Duration</th>
                  <th className="py-3 px-3">Overtime</th>
                  <th className="py-3 px-3">Punch Source</th>
                  <th className="py-3 px-3">Station & Device</th>
                  <th className="py-3 px-4 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                {filteredLogsList.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400 dark:text-slate-500">
                      <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="font-bold text-xs">No punch records found for this selection.</p>
                    </td>
                  </tr>
                ) : (
                  filteredLogsList.map((log) => {
                    const isLeave = log.status === 'on_leave' || log.isLeaveDay;
                    const loc = (log.location || '').toLowerCase();
                    const metaSrc = (log.source || '').toLowerCase();
                    const isBio = metaSrc === 'biometric' || loc.includes('biometric') || loc.includes('machine') || loc.includes('office-pc') || loc.includes('zkteco') || loc.includes('realtime');
                    const isMob = metaSrc === 'mobile' || loc.includes('mobile') || loc.includes('gps') || loc.includes('selfie') || log.geofenceValid;

                    return (
                      <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-[#262628] transition-colors">
                        {/* Date */}
                        <td className="py-3.5 px-4 font-mono font-bold text-primaryText dark:text-slate-200 whitespace-nowrap">
                          {log.date}
                        </td>

                        {/* Employee */}
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={log.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                              alt={log.employeeName}
                              className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[#3A3A3C]"
                            />
                            <div>
                              <p className="font-bold text-primaryText dark:text-white leading-tight">{log.employeeName}</p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{log.employeeCode}</p>
                            </div>
                          </div>
                        </td>

                        {/* Department */}
                        <td className="py-3.5 px-3 font-medium text-slate-600 dark:text-slate-300">{log.department}</td>

                        {/* Status / Leave details */}
                        <td className="py-3.5 px-3">
                          {isLeave ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700">
                                <Tag className="w-2.5 h-2.5" />
                                {log.leaveType || 'Approved Leave'}
                              </span>
                              {log.leaveReason && (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate max-w-[180px]" title={log.leaveReason}>
                                  "{log.leaveReason}"
                                </p>
                              )}
                            </div>
                          ) : (
                            <Badge
                              variant={
                                log.status === 'present'
                                  ? 'success'
                                  : log.status === 'late'
                                  ? 'warning'
                                  : log.status === 'half_day'
                                  ? 'brand'
                                  : 'error'
                              }
                              dot
                            >
                              {(log.status || 'present').toUpperCase()}
                            </Badge>
                          )}
                        </td>

                        {/* Punch In */}
                        <td className="py-3.5 px-3 font-mono font-bold text-primaryText dark:text-slate-200">
                          <div>{log.punchIn || '--:--'}</div>
                          {log.lunchOut && (
                            <div className="text-[10px] font-sans font-normal text-amber-600 dark:text-amber-400">
                              Lunch: {log.lunchOut} - {log.lunchIn || '--:--'}
                            </div>
                          )}
                        </td>

                        {/* Punch Out */}
                        <td className="py-3.5 px-3 font-mono text-secondaryText dark:text-slate-400">
                          {log.punchOut || '--:--'}
                        </td>

                        {/* Working Hours */}
                        <td className="py-3.5 px-3 font-bold text-primaryText dark:text-slate-200">
                          {log.workingHours || log.totalHours || '0 hrs'}
                        </td>

                        {/* Overtime */}
                        <td className="py-3.5 px-3 font-mono text-[#65A30D] dark:text-[#A3E635] font-bold">
                          {log.overtime || '0h 00m'}
                        </td>

                        {/* Punch Source (Differentiated: Biometric vs Mobile vs Web) */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {isBio ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
                              <Fingerprint className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>Biometric Machine</span>
                            </span>
                          ) : isMob ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-700 shadow-2xs">
                              <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                              <span>Mobile Punch</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-[#3A3A3C] shadow-2xs">
                              <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                              <span>Web Portal</span>
                            </span>
                          )}
                        </td>

                        {/* Location / Device Station */}
                        <td className="py-3.5 px-3">
                          <div className="flex flex-col text-xs max-w-[190px]">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 truncate" title={log.location}>
                              {isBio ? (
                                <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : isMob ? (
                                <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                              ) : (
                                <Building className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">
                                {log.sourceDetails?.deviceName || log.location || (isBio ? 'Realtime Device' : 'Office Station')}
                              </span>
                            </div>
                            {isBio && log.sourceDetails?.deviceId && (
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono">
                                Machine ID: {log.sourceDetails.deviceId}
                              </span>
                            )}
                            {isMob && (
                              <span className="text-[10px] text-sky-700 dark:text-sky-400 font-medium flex items-center gap-0.5">
                                {log.geofenceValid ? '✓ GPS Geofence Matched' : 'Remote / Mobile GPS'}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Action / Audit */}
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => setAuditLog(log)}
                            className="text-xs font-bold text-[#111214] dark:text-white hover:text-brand-600 dark:hover:text-brand-400 hover:underline cursor-pointer"
                          >
                            Audit ↗
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================
          VIEW MODE 3: BIOMETRIC MACHINE SYNC (Hardware / Local Agent)
          ======================================================== */}
      {/* ========================================================
          VIEW MODE 3: BIOMETRIC MACHINE SYNC (Hardware / Local Agent)
          ======================================================== */}
      {viewMode === 'biometric_punches' && isHRorAdmin && (
        <div className="space-y-4">
          {/* Header + Scope Filter */}
          <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-5 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-950 text-emerald-400 flex items-center justify-center">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-[#111318] dark:text-white">Biometric Machine Sync</h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
                    SQL Server Agent Live
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Direct hardware swipe events fetched from local biometric SQL database (Realtime / eSSL)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center bg-slate-100 dark:bg-[#2C2C2E] p-1 rounded-2xl gap-1">
                <button
                  onClick={() => setBiometricFilterScope('month')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    biometricFilterScope === 'month'
                      ? 'bg-white dark:bg-[#1C1C1E] text-emerald-900 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All {filterMonth} {filterYear}
                </button>
                <button
                  onClick={() => setBiometricFilterScope('date')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    biometricFilterScope === 'date'
                      ? 'bg-white dark:bg-[#1C1C1E] text-emerald-900 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Specific Date
                </button>
              </div>

              {biometricFilterScope === 'date' && (
                <input
                  type="date"
                  value={biometricDate}
                  onChange={(e) => setBiometricDate(e.target.value)}
                  className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs px-3.5 py-1.5 rounded-2xl text-[#111318] dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#1C1C1E] font-bold cursor-pointer"
                />
              )}

              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                {biometricLogs.length} hardware sync records
              </span>
            </div>
          </div>

          {/* Biometric Status Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl p-4 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ScanFace className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Device Source</p>
                <p className="text-sm font-black text-slate-900 dark:text-white">Realtime Biometric Device</p>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">Tran_MachineRawPunch Identity</p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl p-4 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Sync Pipeline</p>
                <p className="text-sm font-black text-slate-900 dark:text-white">CMK Local Sync Agent</p>
                <p className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">Batch Ingestion Active</p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl p-4 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Verification</p>
                <p className="text-sm font-black text-slate-900 dark:text-white">Hardware Fingerprint / Face</p>
                <p className="text-[10px] text-purple-700 dark:text-purple-400 font-medium">Tamper-Proof Device Timestamps</p>
              </div>
            </div>
          </div>

          {/* Biometric Punch Logs Grid / Table */}
          {biometricLoading ? (
            <div className="flex items-center justify-center py-16 bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200/80 dark:border-[#2C2C2E]">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Querying biometric sync records…</p>
              </div>
            </div>
          ) : biometricLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200/80 dark:border-[#2C2C2E] gap-3">
              <Fingerprint className="w-12 h-12 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                No biometric sync punches found for {biometricFilterScope === 'month' ? `${filterMonth} ${filterYear}` : biometricDate}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-md text-center">
                Punches logged on your office biometric machine and pushed by the CMK HRMS Local Sync Agent will appear here in real-time.
              </p>
            </div>
          ) : (
            <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs bg-white dark:bg-[#1C1C1E]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-300 uppercase text-[10px] font-black tracking-wider border-b border-emerald-100 dark:border-emerald-800/50">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Punch In</th>
                      <th className="py-3 px-3">Punch Out</th>
                      <th className="py-3 px-3">Employee</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3">Hardware Machine</th>
                      <th className="py-3 px-3">Verification</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                    {biometricLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-emerald-50/20 dark:hover:bg-[#262628] transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {log.date}
                        </td>
                        <td className="py-3.5 px-3 font-mono font-bold text-emerald-800 dark:text-emerald-400">
                          {log.punchIn || '--:--'}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                          {log.punchOut || '--:--'}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={log.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                              alt={log.employeeName}
                              className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[#3A3A3C]"
                            />
                            <div>
                              <p className="font-bold text-primaryText dark:text-white leading-tight">{log.employeeName}</p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{log.employeeCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300 font-medium">{log.department}</td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-semibold">
                            <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>{log.sourceDetails?.deviceName || log.location || 'Realtime Biometric Device'}</span>
                          </div>
                          {log.sourceDetails?.deviceId && (
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                              Device ID: {log.sourceDetails.deviceId}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            <Fingerprint className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Hardware Matched
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <Badge variant={log.status === 'present' ? 'success' : log.status === 'late' ? 'warning' : 'brand'} dot>
                            {(log.status || 'present').toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => setAuditLog(log)}
                            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 hover:underline cursor-pointer"
                          >
                            Audit ↗
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================
          VIEW MODE 3: MOBILE PUNCH LOGS (Selfie + GPS)
          ======================================================== */}
      {viewMode === 'mobile_punches' && isHRorAdmin && (
        <div className="space-y-4">
          {/* Header + Scope Filter */}
          <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-5 border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#111214] dark:bg-[#2C2C2E] text-[#A3E635] flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#111318] dark:text-white">Mobile Punch Logs</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Selfie photo proof + GPS location submitted by employees on mobile app
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center bg-slate-100 dark:bg-[#2C2C2E] p-1 rounded-2xl gap-1">
                <button
                  onClick={() => setMobileFilterScope('month')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    mobileFilterScope === 'month'
                      ? 'bg-white dark:bg-[#1C1C1E] text-sky-900 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All {filterMonth} {filterYear}
                </button>
                <button
                  onClick={() => setMobileFilterScope('date')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    mobileFilterScope === 'date'
                      ? 'bg-white dark:bg-[#1C1C1E] text-sky-900 dark:text-sky-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Specific Date
                </button>
              </div>

              {mobileFilterScope === 'date' && (
                <input
                  type="date"
                  value={mobilePunchDate}
                  onChange={(e) => setMobilePunchDate(e.target.value)}
                  className="bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs px-3.5 py-1.5 rounded-2xl text-[#111318] dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[#1C1C1E] font-bold cursor-pointer"
                />
              )}

              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                {mobilePunchLogs.length} mobile punches
              </span>
            </div>
          </div>

          {/* Punch Log Cards Grid */}
          {mobilePunchLoading ? (
            <div className="flex items-center justify-center py-16 bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200/80 dark:border-[#2C2C2E]">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-[#111214] dark:border-white border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Loading mobile punch logs…</p>
              </div>
            </div>
          ) : mobilePunchLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200/80 dark:border-[#2C2C2E] gap-3">
              <Smartphone className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                No mobile punch records for {mobileFilterScope === 'month' ? `${filterMonth} ${filterYear}` : mobilePunchDate}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500">Mobile punches from the Topcrane app will appear here with selfie + GPS data</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {mobilePunchLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs overflow-hidden hover:shadow-md transition-shadow"
                >
                  {/* Selfie / Placeholder */}
                  <div
                    className="relative h-44 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-[#262628] dark:to-[#1C1C1E] flex items-center justify-center cursor-pointer group"
                    onClick={() => log.selfieUrl && setMobilePunchPhotoModal(log)}
                  >
                    {log.selfieUrl || log.punchPhotoUrl ? (
                      <>
                        <img
                          src={log.selfieUrl || log.punchPhotoUrl}
                          alt="Punch selfie"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <Eye className="w-7 h-7 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-slate-400 dark:text-slate-500">
                        {log.avatar ? (
                          <img
                            src={log.avatar}
                            alt={log.employeeName}
                            className="w-16 h-16 rounded-full object-cover ring-4 ring-white dark:ring-[#2C2C2E] shadow-sm"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-[#2C2C2E] flex items-center justify-center text-2xl font-black text-slate-400 dark:text-slate-500">
                            {(log.employeeName || '?')[0]}
                          </div>
                        )}
                        <span className="text-[11px] font-medium">No selfie captured</span>
                      </div>
                    )}

                    {/* Punch Type Badge */}
                    <div
                      className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-black border shadow-xs ${
                        log.punchType === 'in'
                          ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                      }`}
                    >
                      {log.punchType === 'in' ? '▶ CLOCK IN' : '■ CLOCK OUT'}
                    </div>
                  </div>

                  {/* Card Info */}
                  <div className="p-4 space-y-3">
                    {/* Employee */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-black text-[#111318] dark:text-white leading-tight">{log.employeeName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{log.employeeCode} · {log.department}</p>
                      </div>
                      <span className="text-sm font-mono font-black text-[#111318] dark:text-white">{log.punchTime}</span>
                    </div>

                    {/* Geofence Status */}
                    <div
                      className={`flex items-center gap-2 px-3 py-2 rounded-2xl text-[11px] font-bold border ${
                        log.geofenceValid
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <ShieldCheck className={`w-3.5 h-3.5 ${log.geofenceValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500 dark:text-amber-400'}`} />
                      <span>{log.geofenceValid ? 'On-Premises · Geofence Verified' : 'Remote / Off-Premises'}</span>
                    </div>

                    {/* Location */}
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-snug">{log.locationName}</p>
                        {log.latitude && (
                          <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                            {Number(log.latitude).toFixed(5)}°, {Number(log.longitude).toFixed(5)}°
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Map Link */}
                    {log.latitude && (
                      <a
                        href={`https://www.google.com/maps?q=${log.latitude},${log.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[11px] font-bold text-[#004882] dark:text-sky-400 hover:underline"
                      >
                        <MapPin className="w-3 h-3" />
                        View on Google Maps ↗
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Selfie Lightbox */}
          {mobilePunchPhotoModal && (
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-150"
              onClick={() => setMobilePunchPhotoModal(null)}
            >
              <div className="relative max-w-md w-full" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => setMobilePunchPhotoModal(null)}
                  className="absolute -top-10 right-0 text-white font-bold text-sm hover:text-slate-300 cursor-pointer"
                >
                  ✕ Close
                </button>
                <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-[#2C2C2E]">
                  <img
                    src={mobilePunchPhotoModal.selfieUrl || mobilePunchPhotoModal.punchPhotoUrl}
                    alt="Punch selfie"
                    className="w-full object-cover max-h-[70vh]"
                  />
                  <div className="p-4 border-t border-slate-100 dark:border-[#2C2C2E]">
                    <p className="text-sm font-black text-[#111318] dark:text-white">{mobilePunchPhotoModal.employeeName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{mobilePunchPhotoModal.punchType === 'in' ? 'Clock-In' : 'Clock-Out'} · {mobilePunchPhotoModal.punchTime} · {mobilePunchPhotoModal.date}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          6. EMPLOYEE MONTHLY ATTENDANCE & LEAVES DOSSIER MODAL
          ======================================================== */}
      {selectedEmployeeDossier && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-6 max-w-3xl w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-[#2C2C2E]">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2C2C2E]">
              <div className="flex items-center gap-3">
                <img
                  src={selectedEmployeeDossier.avatar}
                  alt={selectedEmployeeDossier.name}
                  className="w-12 h-12 rounded-2xl object-cover ring-2 ring-slate-100 dark:ring-[#3A3A3C]"
                />
                <div>
                  <h3 className="text-base font-black text-[#111318] dark:text-white flex items-center gap-2">
                    <span>{selectedEmployeeDossier.name}</span>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-300">
                      {selectedEmployeeDossier.employeeCode}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {selectedEmployeeDossier.designation} • {selectedEmployeeDossier.department} • {selectedEmployeeDossier.branch}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedEmployeeDossier(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-slate-600 dark:text-slate-400 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Monthly KPI Stats for This Employee */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/60 text-center">
                <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 block">Present Days</span>
                <span className="text-lg font-black text-emerald-800 dark:text-emerald-300">{selectedEmployeeDossier.stats.present}</span>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-800/60 text-center">
                <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 block">Late Marks</span>
                <span className="text-lg font-black text-amber-800 dark:text-amber-300">{selectedEmployeeDossier.stats.late}</span>
              </div>
              <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-800/60 text-center">
                <span className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 block">Half Days</span>
                <span className="text-lg font-black text-purple-800 dark:text-purple-300">{selectedEmployeeDossier.stats.halfDay}</span>
              </div>
              <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-center ring-1 ring-blue-300 dark:ring-blue-700">
                <span className="text-[10px] font-black uppercase text-blue-700 dark:text-blue-300 block">Leaves Taken</span>
                <span className="text-lg font-black text-blue-900 dark:text-blue-200">{selectedEmployeeDossier.stats.leave} Days</span>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-800/60 text-center">
                <span className="text-[10px] font-black uppercase text-rose-600 dark:text-rose-400 block">Absent / LOP</span>
                <span className="text-lg font-black text-rose-800 dark:text-rose-300">{selectedEmployeeDossier.stats.absent}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-center">
                <span className="text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 block">Hours Logged</span>
                <span className="text-base font-black text-slate-800 dark:text-slate-200">{selectedEmployeeDossier.stats.workingHours}</span>
              </div>
            </div>

            {/* Approved Leave Days in Selected Month */}
            <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  <h4 className="text-xs font-black text-blue-900 dark:text-blue-200 uppercase tracking-wide">
                    Approved Leaves in {filterMonth} {filterYear}
                  </h4>
                </div>
                <span className="text-[11px] font-bold text-blue-800 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                  Total {selectedEmployeeDossier.stats.leave} Days
                </span>
              </div>

              {selectedEmployeeDossier.leavesTaken && selectedEmployeeDossier.leavesTaken.length > 0 ? (
                <div className="space-y-2">
                  {selectedEmployeeDossier.leavesTaken.map((leave: any) => (
                    <div
                      key={leave.id}
                      className="bg-white dark:bg-[#262628] p-3 rounded-xl border border-blue-100 dark:border-blue-900/40 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-blue-950 dark:text-blue-200">{leave.type}</span>
                          <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            Approved by HR
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">"{leave.reason}"</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 block">
                          {leave.startDate} {leave.startDate !== leave.endDate && `→ ${leave.endDate}`}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">{leave.days} Day(s) Quota Applied</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-white/70 dark:bg-[#1C1C1E] p-3 rounded-xl border border-blue-100 dark:border-blue-900/40">
                  No approved leaves on record for {selectedEmployeeDossier.name} in {filterMonth} {filterYear}.
                </p>
              )}
            </div>

            {/* Day-by-Day Timeline */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-[#111318] dark:text-white uppercase tracking-wide">
                Day-by-Day Monthly Schedule ({filterMonth} {filterYear})
              </h4>
              <div className="max-h-60 overflow-y-auto border border-slate-100 dark:border-[#2C2C2E] rounded-2xl divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                {Object.values(selectedEmployeeDossier.dailyStatus || {}).map((item: any) => {
                  const isLv = item.status === 'on_leave';
                  const isSun = item.isWeeklyOff;
                  return (
                    <div
                      key={item.day}
                      className={`px-4 py-2.5 flex items-center justify-between text-xs ${
                        isLv ? 'bg-blue-50/50 dark:bg-blue-950/30' : isSun ? 'bg-slate-50 dark:bg-[#222224]' : 'hover:bg-slate-50/70 dark:hover:bg-[#262628]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-slate-500 dark:text-slate-400 w-16">
                          Day {item.day} ({item.dayOfWeek})
                        </span>
                        {isLv ? (
                          <span className="text-xs font-black text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                            ● LEAVE: {item.leaveType || 'Approved'}
                          </span>
                        ) : isSun ? (
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-[#2C2C2E] px-2 py-0.5 rounded-md border border-slate-200 dark:border-[#3A3A3C]">
                            Sunday Off
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                              item.status === 'present'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                                : item.status === 'late'
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                            }`}
                          >
                            {item.status.toUpperCase()}
                          </span>
                        )}
                        {item.leaveReason && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 italic truncate max-w-[200px]">
                            {item.leaveReason}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                        {!isLv && !isSun && item.punchIn !== '--:--' && (
                          <span>
                            {item.punchIn} - {item.punchOut} ({item.workingHours})
                            {item.lunchOut && (
                              <span className="ml-2 text-amber-600 dark:text-amber-400 font-sans text-[10px]">
                                • Lunch: {item.lunchOut} - {item.lunchIn || '--:--'}
                              </span>
                            )}
                          </span>
                        )}
                        <span className="text-slate-400 dark:text-slate-500 text-[10px]">{item.location}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#2C2C2E]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedEmployeeDossier(null)}
                className="rounded-2xl px-4 text-xs font-bold border-slate-200 dark:border-[#3A3A3C] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2C2C2E]"
              >
                Close Dossier
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          7. BIOMETRIC AUDIT DETAIL MODAL
          ======================================================== */}
      {auditLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 border border-slate-200 dark:border-[#2C2C2E]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2C2C2E]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#111214] dark:bg-[#2C2C2E] text-[#A3E635] flex items-center justify-center font-bold">
                  <Fingerprint className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#111318] dark:text-white">Biometric Punch Audit Record</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Device terminal & GPS verification inspection</p>
                </div>
              </div>
              <button
                onClick={() => setAuditLog(null)}
                className="w-7 h-7 rounded-full bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-slate-600 dark:text-slate-400 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Employee Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-100 dark:border-[#3A3A3C] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={auditLog.avatar}
                  alt={auditLog.employeeName}
                  className="w-11 h-11 rounded-full object-cover ring-2 ring-white dark:ring-[#3A3A3C]"
                />
                <div>
                  <h4 className="text-xs font-black text-[#111318] dark:text-white">{auditLog.employeeName}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Code: <span className="font-mono font-bold text-slate-700 dark:text-slate-200">{auditLog.employeeCode}</span> • {auditLog.department}
                  </p>
                </div>
              </div>
              <Badge
                variant={
                  auditLog.status === 'present'
                    ? 'success'
                    : auditLog.status === 'late'
                    ? 'warning'
                    : auditLog.status === 'on_leave'
                    ? 'brand'
                    : 'error'
                }
                dot
              >
                {String(auditLog.status || 'present').toUpperCase()}
              </Badge>
            </div>

            {/* Terminal & Biometric Diagnostics */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-100 dark:border-[#3A3A3C]">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase">Punch In Recorded</span>
                <span className="text-xs font-mono font-black text-[#111318] dark:text-white mt-0.5 block">{auditLog.punchIn}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-100 dark:border-[#3A3A3C]">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase">Punch Out Recorded</span>
                <span className="text-xs font-mono font-black text-[#111318] dark:text-white mt-0.5 block">{auditLog.punchOut || 'Active Shift'}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-100 dark:border-[#3A3A3C]">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase">Effective Hours</span>
                <span className="text-xs font-bold text-[#111318] dark:text-white mt-0.5 block">{auditLog.workingHours || auditLog.totalHours}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-100 dark:border-[#3A3A3C]">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase">Overtime Credited</span>
                <span className="text-xs font-mono font-black text-[#65A30D] dark:text-[#A3E635] mt-0.5 block">{auditLog.overtime || '0h 00m'}</span>
              </div>
            </div>

            {/* Hardware & Terminal Trace */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-100 dark:border-[#3A3A3C] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Punch Source:</span>
                {(() => {
                  const loc = (auditLog.location || '').toLowerCase();
                  const metaSrc = (auditLog.source || '').toLowerCase();
                  const isBio = metaSrc === 'biometric' || loc.includes('biometric') || loc.includes('machine') || loc.includes('office-pc') || loc.includes('realtime') || loc.includes('zkteco');
                  const isMob = metaSrc === 'mobile' || loc.includes('mobile') || loc.includes('gps') || loc.includes('selfie') || auditLog.geofenceValid;

                  if (isBio) {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-black text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-[10px]">
                        <Fingerprint className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Biometric Hardware Sync
                      </span>
                    );
                  }
                  if (isMob) {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-black text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-700 text-[10px]">
                        <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> Mobile GPS Punch
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-black text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#3A3A3C] border border-slate-300 dark:border-[#48484A] text-[10px]">
                      <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Web Self-Service
                    </span>
                  );
                })()}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Terminal / Device:</span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  {auditLog.source === 'biometric' || (auditLog.location || '').toLowerCase().includes('biometric') ? (
                    <>
                      <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{auditLog.sourceDetails?.deviceName || auditLog.terminal || 'Realtime Biometric Device #1'}</span>
                    </>
                  ) : auditLog.source === 'mobile' || (auditLog.location || '').toLowerCase().includes('mobile') ? (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      <span>Topcrane Mobile Client</span>
                    </>
                  ) : (
                    <>
                      <Building className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                      <span>Web Browser Client</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Location Station:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1 truncate max-w-[260px]">
                  <MapPin className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#A3E635] shrink-0" />
                  <span className="truncate">{auditLog.location || 'Head Office Plant'}</span>
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Verification Status:</span>
                {auditLog.source === 'biometric' || (auditLog.location || '').toLowerCase().includes('biometric') ? (
                  <span className="font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 text-[10px] flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Hardware Biometric Match (SQL Server Synced)
                  </span>
                ) : auditLog.geofenceValid ? (
                  <span className="font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 text-[10px] flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> GPS Geofence Verified Within Perimeter
                  </span>
                ) : (
                  <span className="font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/60 text-[10px]">
                    Remote / Outside Geofence
                  </span>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#2C2C2E]">
              <button
                type="button"
                onClick={() => setAuditLog(null)}
                className="px-4 py-2 rounded-2xl bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer"
              >
                Close Record
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalState((prev) => ({ ...prev, regularize: auditLog }));
                  setAuditLog(null);
                }}
                className="px-4 py-2 rounded-2xl bg-[#111214] dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <FileCheck className="w-3.5 h-3.5 text-[#A3E635]" />
                <span>Submit Correction / Regularize</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
