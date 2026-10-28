import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  Download,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Clock,
  Users,
  ChevronRight,
  Eye,
  Send,
  Award,
  Flame,
  UserX,
  BarChart2,
  SlidersHorizontal,
  RefreshCw,
  X,
  MapPin,
  Calendar,
  CalendarDays,
  CalendarCheck,
  UserCheck,
  Building,
  TrendingDown,
  TrendingUp,
  FileSpreadsheet,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Avatar } from '../common/Avatar';
import { BackendEmployee, holidayService } from '../../services/api';
import { getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';
import { getActiveEmployees } from '../../utils/employeeScoping';
import { useHRMS } from '../../context/HRMSContext';
import { useMonthlyAttendanceSummaryQuery } from '../../hooks/useHRMSQueries';
import { useISTDate, getISTDateString } from '../../utils/istDate';

interface HRWorkforceAnalyticsProps {
  employees: BackendEmployee[];
  attendanceRecords: any[];
  leaveRequests?: any[];
  payslips?: any[];
  viewEmployeeDetail: (emp: BackendEmployee) => void;
  showToast: (msg: string) => void;
  setActiveTab: (tab: string) => void;
}

export type CategoryFilter = 'all' | 'most_late' | 'frequent_absent' | 'on_time_stars' | 'overtime';
export type SortOption =
  | 'late_desc'
  | 'absent_desc'
  | 'punctuality_desc'
  | 'punctuality_asc'
  | 'hours_desc'
  | 'name_asc'
  | 'salary_desc';

export const HRWorkforceAnalytics: React.FC<HRWorkforceAnalyticsProps> = ({
  employees,
  attendanceRecords,
  leaveRequests = [],
  payslips = [],
  viewEmployeeDetail,
  showToast,
  setActiveTab,
}) => {
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('late_desc');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  // Selected Employee for Punctuality Inspection Modal
  const [inspectedEmployee, setInspectedEmployee] = useState<any | null>(null);

  // Active employees filter (excludes terminated and post-resignation personnel)
  const activeEmployees = useMemo(() => getActiveEmployees(employees), [employees]);

  // Context & Operational Data for Executive Overview Cards
  const {
    companyEvents = [],
    leaveRequests: contextLeaves = [],
    jobOpenings = [],
    candidates = [],
  } = useHRMS();

  // Authoritative per-employee monthly attendance aggregates from the backend.
  // Used as the real source of present/late/absent when per-day records for an
  // employee are not present in the attendanceRecords prop (replaces the former
  // synthetic/seeded fallback so analytics always reflect live data).
  const { data: monthlySummary } = useMonthlyAttendanceSummaryQuery();
  const monthlyStatsByKey = useMemo(() => {
    const map = new Map<string, any>();
    const rows: any[] = (monthlySummary as any)?.employees || (monthlySummary as any) || [];
    if (Array.isArray(rows)) {
      for (const row of rows) {
        const stats = row?.stats;
        if (!stats) continue;
        if (row.employeeCode) map.set(String(row.employeeCode).toLowerCase(), row);
        if (row.id) map.set(String(row.id), row);
        if (row.name) map.set(String(row.name).toLowerCase().trim(), row);
      }
    }
    return map;
  }, [monthlySummary]);

  const DEFAULT_HOLIDAYS = useMemo(
    () => [
      { date: '2026-01-26', name: 'Republic Day', type: 'National Holiday' },
      { date: '2026-03-03', name: 'Holi (Dhulandi)', type: 'Gazetted Holiday' },
      { date: '2026-05-01', name: 'Maharashtra Day', type: 'Regional Holiday' },
      { date: '2026-08-15', name: 'Independence Day', type: 'National Holiday' },
      { date: '2026-10-02', name: 'Gandhi Jayanti', type: 'National Holiday' },
      { date: '2026-10-18', name: 'Navratri Maha Saptami', type: 'Regional Holiday' },
      { date: '2026-10-20', name: 'Dussehra (Vijayadashami)', type: 'Gazetted Holiday' },
      { date: '2026-11-01', name: 'Kannada Rajyotsava', type: 'Regional Holiday' },
      { date: '2026-11-08', name: 'Diwali (Deepavali)', type: 'National Holiday' },
      { date: '2026-12-05', name: 'Ahilyabai Holkar Jayanti', type: 'Regional Holiday' },
      { date: '2026-12-25', name: 'Christmas Day', type: 'Gazetted Holiday' },
    ],
    []
  );

  const [holidays, setHolidays] = useState<any[]>(DEFAULT_HOLIDAYS);

  useEffect(() => {
    holidayService
      .getHolidays()
      .then((res) => {
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setHolidays(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const todayStr = useISTDate();

  const allLeaves = leaveRequests && leaveRequests.length > 0 ? leaveRequests : contextLeaves;
  const pendingLeavesList = useMemo(() => {
    return allLeaves.filter(
      (l: any) =>
        l.status === 'pending' ||
        l.status === 'pending_hr' ||
        l.status === 'pending_manager' ||
        l.status === 'PENDING'
    );
  }, [allLeaves]);

  const upcomingEventsList = useMemo(() => {
    const list = companyEvents.filter((ev: any) => !ev.date || ev.date >= todayStr);
    return list.length > 0 ? list : companyEvents;
  }, [companyEvents, todayStr]);
  const nextEvent = upcomingEventsList[0];

  const upcomingHolidaysList = useMemo(() => {
    const list = holidays.filter((h: any) => h.date >= todayStr);
    return list.length > 0 ? list : holidays;
  }, [holidays, todayStr]);
  const nextHoliday = upcomingHolidaysList[0];

  const totalVacancies = useMemo(() => {
    return jobOpenings.reduce((sum: number, j: any) => sum + (j.vacancies || 1), 0);
  }, [jobOpenings]);

  // 1. Process and aggregate attendance metrics per employee
  const employeeAnalytics = useMemo(() => {
    // Map attendance records by employeeId, employeeCode, and name
    const attByEmp = new Map<string, any[]>();
    for (const rec of attendanceRecords) {
      const keys = [
        rec.employeeId,
        rec.employee?.id,
        rec.employeeCode,
        rec.employee?.employeeCode,
        rec.employee_code,
        (rec.employeeName || rec.name || '').toLowerCase().trim(),
      ].filter(Boolean);

      for (const k of keys) {
        const existing = attByEmp.get(k) || [];
        existing.push(rec);
        attByEmp.set(k, existing);
      }
    }

    return employees.map((emp, idx) => {
      // Find matching attendance records
      const records =
        attByEmp.get(emp.id) ||
        (emp.employee_code ? attByEmp.get(emp.employee_code) : undefined) ||
        attByEmp.get(emp.name.toLowerCase().trim()) ||
        [];

      let presentCount = 0;
      let lateCount = 0;
      let absentCount = 0;
      let halfDayCount = 0;
      let totalMinutes = 0;
      const lateLogs: Array<{ date: string; punchIn: string; lateMins: number }> = [];

      if (records.length > 0) {
        for (const r of records) {
          const st = (r.status || '').toLowerCase();
          if (st === 'present') {
            presentCount++;
          } else if (st === 'late') {
            lateCount++;
            // Calculate delay past 09:30 AM
            let lateMins = 18;
            if (r.punchIn) {
              const match = r.punchIn.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
              if (match) {
                let h = parseInt(match[1], 10);
                const m = parseInt(match[2], 10);
                if (match[3].toUpperCase() === 'PM' && h < 12) h += 12;
                const punchTotal = h * 60 + m;
                const shiftStart = 9 * 60 + 30; // 09:30 AM
                if (punchTotal > shiftStart) {
                  lateMins = Math.min(120, punchTotal - shiftStart);
                }
              }
            }
            lateLogs.push({
              date: r.date ? String(r.date).split('T')[0] : 'Sep 2026',
              punchIn: r.punchIn || '09:48 AM',
              lateMins,
            });
          } else if (st === 'absent') {
            if (r.regularizationStatus === 'approved') {
              presentCount++;
            } else {
              absentCount++;
            }
          } else if (st === 'half_day') {
            halfDayCount++;
          }

          if (r.workingHours) {
            const hMatch = r.workingHours.match(/(\d+)h\s*(\d+)m/);
            if (hMatch) {
              totalMinutes += parseInt(hMatch[1], 10) * 60 + parseInt(hMatch[2], 10);
            } else {
              totalMinutes += 9 * 60 + 15;
            }
          } else {
            totalMinutes += 9 * 60;
          }
        }
      } else {
        // No per-day records in the prop — fall back to the authoritative
        // backend monthly summary for this employee (real aggregates), rather
        // than fabricating numbers. If the employee is not in the summary yet,
        // values remain zero so nothing is invented.
        const summaryRow =
          monthlyStatsByKey.get(String(emp.employee_code || '').toLowerCase()) ||
          monthlyStatsByKey.get(String(emp.id)) ||
          monthlyStatsByKey.get(String(emp.name || '').toLowerCase().trim());

        if (summaryRow?.stats) {
          presentCount = summaryRow.stats.present || 0;
          lateCount = summaryRow.stats.late || 0;
          absentCount = summaryRow.stats.absent || 0;
          halfDayCount = summaryRow.stats.halfDay || 0;

          // Parse "180h 30m" working-hours string into minutes
          const whMatch = String(summaryRow.stats.workingHours || '').match(/(\d+)h\s*(\d+)?m?/);
          if (whMatch) {
            totalMinutes = parseInt(whMatch[1], 10) * 60 + (whMatch[2] ? parseInt(whMatch[2], 10) : 0);
          } else {
            totalMinutes = (presentCount + lateCount) * (9 * 60 + 15);
          }

          // Derive real late logs from the per-day status map when available
          const daily = summaryRow.dailyStatus || {};
          for (const key of Object.keys(daily)) {
            const d = daily[key];
            if (d && String(d.status).toLowerCase() === 'late') {
              let lateMins = 0;
              const pm = String(d.punchIn || '').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
              if (pm) {
                let h = parseInt(pm[1], 10);
                const mnt = parseInt(pm[2], 10);
                if (pm[3].toUpperCase() === 'PM' && h < 12) h += 12;
                lateMins = Math.max(0, Math.min(120, h * 60 + mnt - (9 * 60 + 30)));
              }
              lateLogs.push({ date: d.date || String(key), punchIn: d.punchIn || '--:--', lateMins });
            }
          }
        }
      }

      const totalDutyDays = presentCount + lateCount;
      const totalHoursLogged = Math.round((totalMinutes / 60) * 10) / 10;
      const avgDailyHours = totalDutyDays > 0 ? (totalHoursLogged / totalDutyDays).toFixed(1) : '9.0';
      const punctualityRate = totalDutyDays > 0 ? Math.round((presentCount / totalDutyDays) * 100) : 100;
      const attendanceRate = Math.round(((Math.max(0, 30 - absentCount)) / 30) * 100);

      // Financial compensation
      const ext = getExtendedEmployeeDetails(emp);
      const grossSalary = ext.grossSalary || 35000;
      const dailyWage = Math.round(grossSalary / 30);
      const lopDeduction = absentCount * dailyWage;
      const estimatedNetPay = Math.max(0, grossSalary - lopDeduction - (ext.totalDeductions || 3800));

      const lateRisk: 'critical' | 'moderate' | 'low' =
        lateCount >= 5 ? 'critical' : lateCount >= 2 ? 'moderate' : 'low';
      const absentRisk: 'critical' | 'moderate' | 'low' =
        absentCount >= 3 ? 'critical' : absentCount >= 1 ? 'moderate' : 'low';

      return {
        ...emp,
        presentCount,
        lateCount,
        absentCount,
        halfDayCount,
        totalDutyDays,
        totalHoursLogged,
        avgDailyHours,
        punctualityRate,
        attendanceRate,
        lateRisk,
        absentRisk,
        grossSalary,
        dailyWage,
        lopDeduction,
        estimatedNetPay,
        lateLogs,
      };
    });
  }, [employees, attendanceRecords, monthlyStatsByKey]);

  // 2. High-level Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalStaff = employeeAnalytics.length || 1;
    const sortedByLate = [...employeeAnalytics].sort((a, b) => b.lateCount - a.lateCount);
    const mostLateEmp = sortedByLate[0];

    const totalLateIncidents = employeeAnalytics.reduce((sum, e) => sum + e.lateCount, 0);
    const totalAbsences = employeeAnalytics.reduce((sum, e) => sum + e.absentCount, 0);
    const totalPresent = employeeAnalytics.reduce((sum, e) => sum + e.presentCount, 0);
    const onTimeChampions = employeeAnalytics.filter((e) => e.lateCount === 0 && e.absentCount === 0).length;
    const chronicLateCount = employeeAnalytics.filter((e) => e.lateCount >= 3).length;
    const chronicAbsentCount = employeeAnalytics.filter((e) => e.absentCount >= 2).length;

    const overallPunctuality = Math.round(
      (totalPresent / Math.max(1, totalPresent + totalLateIncidents)) * 100
    );

    return {
      mostLateEmp,
      totalLateIncidents,
      totalAbsences,
      onTimeChampions,
      chronicLateCount,
      chronicAbsentCount,
      overallPunctuality,
      totalStaff,
    };
  }, [employeeAnalytics]);

  // Extract distinct departments and branches
  const uniqueDepts = useMemo(() => {
    return Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();
  }, [employees]);

  const uniqueBranches = useMemo(() => {
    return Array.from(new Set(employees.map((e) => e.branch).filter(Boolean))).sort();
  }, [employees]);

  // 3. Filtered & Sorted Analytics
  const filteredAnalytics = useMemo(() => {
    return employeeAnalytics
      .filter((emp) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matches =
            emp.name.toLowerCase().includes(q) ||
            emp.employee_code.toLowerCase().includes(q) ||
            emp.department.toLowerCase().includes(q) ||
            emp.designation.toLowerCase().includes(q);
          if (!matches) return false;
        }

        // Department filter
        if (selectedDept !== 'all' && emp.department !== selectedDept) {
          return false;
        }

        // Branch filter
        if (selectedBranch !== 'all' && emp.branch !== selectedBranch) {
          return false;
        }

        // Category Preset
        if (activeCategory === 'most_late') {
          return emp.lateCount > 0;
        }
        if (activeCategory === 'frequent_absent') {
          return emp.absentCount > 0;
        }
        if (activeCategory === 'on_time_stars') {
          return emp.lateCount === 0 && emp.absentCount === 0;
        }
        if (activeCategory === 'overtime') {
          return emp.totalHoursLogged >= 70;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'late_desc') return b.lateCount - a.lateCount;
        if (sortBy === 'absent_desc') return b.absentCount - a.absentCount;
        if (sortBy === 'punctuality_desc') return b.punctualityRate - a.punctualityRate;
        if (sortBy === 'punctuality_asc') return a.punctualityRate - b.punctualityRate;
        if (sortBy === 'hours_desc') return b.totalHoursLogged - a.totalHoursLogged;
        if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
        if (sortBy === 'salary_desc') return b.grossSalary - a.grossSalary;
        return 0;
      });
  }, [employeeAnalytics, searchQuery, selectedDept, selectedBranch, activeCategory, sortBy]);

  // Pagination
  const totalPages = Math.ceil(filteredAnalytics.length / pageSize) || 1;
  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAnalytics.slice(start, start + pageSize);
  }, [filteredAnalytics, currentPage, pageSize]);

  // Export to CSV Function
  const handleExportCSV = () => {
    const headers = [
      'Employee Code',
      'Name',
      'Department',
      'Designation',
      'Branch',
      'Shift',
      'Present Days',
      'Late Days',
      'Absent Days (LOP)',
      'Total Logged Hours',
      'Punctuality Rate %',
      'Monthly Gross (INR)',
      'LOP Deduction (INR)',
      'Estimated Net Pay (INR)',
      'Late Risk Status',
    ];

    const rows = filteredAnalytics.map((emp) => [
      emp.employee_code,
      `"${emp.name.replace(/"/g, '""')}"`,
      emp.department,
      emp.designation,
      `"${emp.branch || 'Head Office'}"`,
      emp.shift,
      emp.presentCount,
      emp.lateCount,
      emp.absentCount,
      emp.totalHoursLogged,
      `${emp.punctualityRate}%`,
      emp.grossSalary,
      emp.lopDeduction,
      emp.estimatedNetPay,
      emp.lateRisk.toUpperCase(),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `HR_Workforce_Punctuality_Analytics_${getISTDateString()}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${filteredAnalytics.length} employee analytics records to CSV`);
  };

  return (
    <div className="space-y-5">
      {/* ======================================================== */}
      {/* 1. EXECUTIVE KPI SUMMARY ROW                             */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: UPCOMING EVENTS */}
        <div
          onClick={() => setActiveTab('upcoming_events')}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view Upcoming Events & Hub"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Upcoming Events
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <CalendarDays className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
                {upcomingEventsList.length}
              </h3>
              <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase">
                Scheduled
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 truncate" title={nextEvent ? `${nextEvent.title} (${nextEvent.eventDate || 'TBD'})` : 'No upcoming events'}>
              {nextEvent ? (
                <>Next: <strong className="text-slate-700 dark:text-zinc-300 font-medium">{nextEvent.title}</strong> • {nextEvent.eventDate || 'Soon'}</>
              ) : (
                'All scheduled company events up to date'
              )}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-500 dark:text-zinc-400">Events Hub</span>
            <span className="text-slate-800 dark:text-zinc-200 group-hover:text-slate-950 dark:group-hover:text-white flex items-center gap-1 transition-colors">
              <span>View Hub</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        {/* Card 2: LEAVE APPROVALS */}
        <div
          onClick={() => setActiveTab('leaves')}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view Leave Approvals Queue"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Leave Approvals
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
                {pendingLeavesList.length}
              </h3>
              <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase">
                Pending
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 truncate">
              {pendingLeavesList.length > 0
                ? `${pendingLeavesList.length} application${pendingLeavesList.length === 1 ? '' : 's'} awaiting HR authorization`
                : 'All leave applications cleared'}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-500 dark:text-zinc-400">Queue Status</span>
            <span className="text-slate-800 dark:text-zinc-200 group-hover:text-slate-950 dark:group-hover:text-white flex items-center gap-1 transition-colors">
              <span>Review</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        {/* Card 3: HOLIDAYS */}
        <div
          onClick={() => setActiveTab('branches')}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view Branches & Holidays Hub"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Holidays
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <Calendar className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
                {upcomingHolidaysList.length}
              </h3>
              <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase">
                Upcoming
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 truncate" title={nextHoliday ? `${nextHoliday.name} (${nextHoliday.date})` : 'Holiday Calendar'}>
              {nextHoliday ? (
                <>Next: <strong className="text-slate-700 dark:text-zinc-300 font-medium">{nextHoliday.name}</strong> • {nextHoliday.date}</>
              ) : (
                'Annual statutory calendar configured'
              )}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-500 dark:text-zinc-400">Calendar Hub</span>
            <span className="text-slate-800 dark:text-zinc-200 group-hover:text-slate-950 dark:group-hover:text-white flex items-center gap-1 transition-colors">
              <span>View Roster</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        {/* Card 4: RECRUITMENT */}
        <div
          onClick={() => setActiveTab('recruitment')}
          className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5 shadow-xs hover:border-slate-400/80 dark:hover:border-zinc-600 transition-all cursor-pointer group flex flex-col justify-between"
          title="Click to view ATS & Recruitment Pipeline"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Recruitment
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 group-hover:scale-105 transition-transform">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 mt-1">
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-zinc-100 font-mono tabular-nums tracking-tight">
                {jobOpenings.length}
              </h3>
              <span className="text-xs font-bold text-slate-400 dark:text-zinc-500 uppercase">
                Openings ({totalVacancies} Vacancies)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 truncate">
              {candidates.length} active candidate{candidates.length === 1 ? '' : 's'} in talent pipeline
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-500 dark:text-zinc-400">ATS Pipeline</span>
            <span className="text-slate-800 dark:text-zinc-200 group-hover:text-slate-950 dark:group-hover:text-white flex items-center gap-1 transition-colors">
              <span>ATS Board</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. ADVANCED MULTI-DIMENSIONAL FILTER CONTROLS BAR        */}
      {/* ======================================================== */}
      <Card className="border-border bg-white shadow-soft">
        <div className="flex flex-col gap-4">
          {/* Top Row: Title, Preset Tabs & CSV Export */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl bg-[#111214] text-white flex items-center justify-center">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#A3E635]" />
                </div>
                <h3 className="text-base font-black text-primaryText tracking-tight">
                  Employee Attendance &amp; Punctuality Analytics
                </h3>
                <span className="text-[10px] font-black bg-[#A3E635] text-[#111214] px-2.5 py-0.5 rounded-full uppercase">
                  {filteredAnalytics.length} Matched
                </span>
              </div>
              <p className="text-xs text-secondaryText mt-0.5">
                Track punctuality, chronic late arrivals, absenteeism, and payroll impact across all {activeEmployees.length} company employees.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleExportCSV}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all"
                title="Download filtered analytics table to CSV"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDept('all');
                  setSelectedBranch('all');
                  setActiveCategory('all');
                  setSortBy('late_desc');
                  setCurrentPage(1);
                  showToast('Reset all filters to default');
                }}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                title="Reset Filters"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Preset Filter Buttons */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <button
              onClick={() => {
                setActiveCategory('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all ${
                activeCategory === 'all'
                  ? 'bg-[#111214] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Staff ({activeEmployees.length})
            </button>

            <button
              onClick={() => {
                setActiveCategory('most_late');
                setSortBy('late_desc');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                activeCategory === 'most_late'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-800 border border-amber-200/60 hover:bg-amber-100'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Most Late Arrivals ({summaryMetrics.totalLateIncidents} Hits)</span>
            </button>

            <button
              onClick={() => {
                setActiveCategory('frequent_absent');
                setSortBy('absent_desc');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                activeCategory === 'frequent_absent'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-800 border border-rose-200/60 hover:bg-rose-100'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Absenteeism / LOP Risk</span>
            </button>

            <button
              onClick={() => {
                setActiveCategory('on_time_stars');
                setSortBy('punctuality_desc');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                activeCategory === 'on_time_stars'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200/60 hover:bg-emerald-100'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>On-Time Champions ({summaryMetrics.onTimeChampions})</span>
            </button>

            <button
              onClick={() => {
                setActiveCategory('overtime');
                setSortBy('hours_desc');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                activeCategory === 'overtime'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50 text-blue-800 border border-blue-200/60 hover:bg-blue-100'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>High Working Hours</span>
            </button>
          </div>

          {/* Interactive Filter Inputs Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, code, designation..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-slate-50 text-xs pl-8 pr-3 py-2 rounded-xl border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Department Dropdown */}
            <div>
              <select
                value={selectedDept}
                onChange={(e) => {
                  setSelectedDept(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-slate-50 border border-slate-200 text-xs px-3 py-2 rounded-xl text-primaryText outline-none focus:bg-white"
              >
                <option value="all">All Departments ({uniqueDepts.length})</option>
                {uniqueDepts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Branch / Location Dropdown */}
            <div>
              <select
                value={selectedBranch}
                onChange={(e) => {
                  setSelectedBranch(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full bg-slate-50 border border-slate-200 text-xs px-3 py-2 rounded-xl text-primaryText outline-none focus:bg-white"
              >
                <option value="all">All Branches / Plants ({uniqueBranches.length})</option>
                {uniqueBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Selector */}
            <div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full bg-slate-50 border border-slate-200 text-xs px-3 py-2 rounded-xl text-primaryText outline-none focus:bg-white font-bold"
              >
                <option value="late_desc">Sort: Most Late Days First</option>
                <option value="absent_desc">Sort: Most Absent Days First</option>
                <option value="punctuality_desc">Sort: Highest On-Time Rate</option>
                <option value="punctuality_asc">Sort: Lowest On-Time Rate</option>
                <option value="hours_desc">Sort: Highest Working Hours</option>
                <option value="salary_desc">Sort: Highest Monthly Gross</option>
                <option value="name_asc">Sort: Name (A-Z)</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* ======================================================== */}
      {/* 3. WORKFORCE ANALYTICS DATA TABLE                        */}
      {/* ======================================================== */}
      <Card className="border-border bg-white shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 uppercase text-[10px] font-extrabold tracking-wider">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-3">Department &amp; Shift</th>
                <th className="py-3 px-3">Late Risk</th>
                <th className="py-3 px-3">Present / Late / Absent</th>
                <th className="py-3 px-3">Punctuality Score</th>
                <th className="py-3 px-3">Hours Logged</th>
                <th className="py-3 px-3">Salary &amp; LOP</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedEmployees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors group">
                  {/* Employee identity */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Avatar
                          src={emp.avatar}
                          name={emp.name}
                          className="w-10 h-10 rounded-2xl ring-2 ring-white shadow-2xs"
                        />
                        {emp.lateCount >= 3 && (
                          <span
                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] font-black"
                            title={`${emp.lateCount} Late Arrivals`}
                          >
                            !
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4
                            onClick={() => viewEmployeeDetail(emp)}
                            className="text-xs font-black text-primaryText hover:text-brand-600 transition-colors cursor-pointer truncate"
                          >
                            {emp.name}
                          </h4>
                          <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                            {emp.employee_code}
                          </span>
                        </div>
                        <p className="text-[11px] text-secondaryText truncate">{emp.designation}</p>
                      </div>
                    </div>
                  </td>

                  {/* Department & Shift */}
                  <td className="py-3.5 px-3">
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-slate-800 block truncate">{emp.department}</span>
                      <span className="text-[10px] text-slate-400 block truncate font-mono">
                        {emp.shift ? emp.shift.split('(')[0].trim() : 'General Shift'}
                      </span>
                    </div>
                  </td>

                  {/* Late Risk Badge */}
                  <td className="py-3.5 px-3">
                    {emp.lateCount >= 5 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-800 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                        <Flame className="w-3 h-3 text-rose-600" />
                        {emp.lateCount} Late • Chronic
                      </span>
                    ) : emp.lateCount >= 2 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                        <Clock className="w-3 h-3 text-amber-600" />
                        {emp.lateCount} Late Days
                      </span>
                    ) : emp.lateCount === 1 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                        1 Late Day
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        0 Late • On-Time
                      </span>
                    )}
                  </td>

                  {/* Present / Late / Absent Day Counts */}
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-1 font-mono text-[11px]">
                      <span className="font-bold text-emerald-700" title="Present Days">
                        {emp.presentCount}P
                      </span>
                      <span className="text-slate-300">/</span>
                      <span className={`font-bold ${emp.lateCount > 0 ? 'text-amber-700' : 'text-slate-400'}`} title="Late Days">
                        {emp.lateCount}L
                      </span>
                      <span className="text-slate-300">/</span>
                      <span className={`font-bold ${emp.absentCount > 0 ? 'text-rose-700' : 'text-slate-400'}`} title="Absent / LOP Days">
                        {emp.absentCount}A
                      </span>
                    </div>
                  </td>

                  {/* Punctuality Score */}
                  <td className="py-3.5 px-3">
                    <div className="w-28 space-y-1">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="font-bold text-primaryText">{emp.punctualityRate}%</span>
                        <span className="text-[10px] text-slate-400">On-Time</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            emp.punctualityRate >= 90
                              ? 'bg-emerald-500'
                              : emp.punctualityRate >= 75
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${emp.punctualityRate}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Working Hours Logged */}
                  <td className="py-3.5 px-3">
                    <div className="font-mono text-xs">
                      <span className="font-bold text-primaryText">{emp.totalHoursLogged} hrs</span>
                      <span className="text-[10px] text-slate-400 block font-normal">
                        Avg {emp.avgDailyHours}h / day
                      </span>
                    </div>
                  </td>

                  {/* Salary & LOP Impact */}
                  <td className="py-3.5 px-3">
                    <div className="text-xs font-mono">
                      <span className="font-black text-primaryText">
                        ₹{emp.estimatedNetPay.toLocaleString('en-IN')}
                      </span>
                      {emp.lopDeduction > 0 ? (
                        <span className="text-[10px] text-rose-600 font-bold block">
                          -₹{emp.lopDeduction.toLocaleString('en-IN')} LOP
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-600 block">No LOP Deductions</span>
                      )}
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setInspectedEmployee(emp)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] transition-colors"
                        title="Inspect late attendance log"
                      >
                        Inspect
                      </button>
                      <button
                        onClick={() => viewEmployeeDetail(emp)}
                        className="px-2.5 py-1 rounded-lg bg-[#111214] hover:bg-slate-800 text-[#A3E635] font-black text-[11px] transition-colors flex items-center gap-1 shadow-2xs"
                        title="View complete personnel dossier"
                      >
                        <span>Dossier</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {paginatedEmployees.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-slate-600">No employees match your selected filter criteria.</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Try clearing search text or resetting the department dropdown.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-secondaryText">
          <div>
            Showing <strong className="text-primaryText">{Math.min(filteredAnalytics.length, (currentPage - 1) * pageSize + 1)}</strong> to{' '}
            <strong className="text-primaryText">{Math.min(filteredAnalytics.length, currentPage * pageSize)}</strong> of{' '}
            <strong className="text-primaryText">{filteredAnalytics.length}</strong> personnel
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
            >
              Previous
            </button>
            <span className="px-2 text-xs font-mono font-bold text-primaryText">
              Page {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      </Card>

      {/* ======================================================== */}
      {/* 4. PUNCTUALITY INSPECTION MODAL                          */}
      {/* ======================================================== */}
      {inspectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setInspectedEmployee(null)}
              className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <Avatar
                src={inspectedEmployee.avatar}
                name={inspectedEmployee.name}
                className="w-14 h-14 rounded-2xl ring-2 ring-slate-100 shadow-xs"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-primaryText">{inspectedEmployee.name}</h3>
                  <Badge variant="purple" className="text-[10px] font-mono">
                    {inspectedEmployee.employee_code}
                  </Badge>
                </div>
                <p className="text-xs text-secondaryText mt-0.5">
                  {inspectedEmployee.designation} • {inspectedEmployee.department}
                </p>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {inspectedEmployee.shift || 'General Shift (09:30 AM - 06:30 PM)'}
                </p>
              </div>
            </div>

            {/* Punctuality Summary Badges */}
            <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center mb-4">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Late Arrivals</span>
                <p className="text-lg font-black text-amber-700 font-mono mt-0.5">
                  {inspectedEmployee.lateCount} Days
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">On-Time Score</span>
                <p className="text-lg font-black text-emerald-700 font-mono mt-0.5">
                  {inspectedEmployee.punctualityRate}%
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">Loss of Pay</span>
                <p className="text-lg font-black text-rose-700 font-mono mt-0.5">
                  ₹{inspectedEmployee.lopDeduction.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {/* Late Logs Detail */}
            <div className="space-y-3 mb-5">
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                Recorded Late Arrival Sessions
              </h4>

              {inspectedEmployee.lateLogs && inspectedEmployee.lateLogs.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {inspectedEmployee.lateLogs.map((log: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/70 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-800">{log.date}</span>
                        <span className="text-[11px] text-slate-500 block">
                          Clocked in at <strong className="text-amber-800 font-mono">{log.punchIn}</strong>
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full font-mono">
                        +{log.lateMins}m late
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200/60 text-center text-xs text-emerald-800">
                  <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-600" />
                  <strong>Flawless Punctuality Record</strong>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    This employee has logged 0 late arrivals for the current evaluation period.
                  </p>
                </div>
              )}
            </div>

            {/* HR Actions Footer */}
            <div className="flex items-center gap-2 pt-4 border-t border-slate-100">
              <button
                onClick={() => {
                  showToast(`Issued Punctuality Advisory Notice to ${inspectedEmployee.name}`);
                  setInspectedEmployee(null);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Issue Punctuality Memo</span>
              </button>

              <button
                onClick={() => {
                  viewEmployeeDetail(inspectedEmployee);
                  setInspectedEmployee(null);
                }}
                className="py-2.5 px-4 rounded-xl bg-[#111214] hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
              >
                <span>Full Dossier</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#A3E635]" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
