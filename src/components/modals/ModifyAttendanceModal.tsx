import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MasterModal } from '../common/MasterModal';
import { Avatar } from '../common/Avatar';
import { useHRMS } from '../../context/HRMSContext';
import { getActiveEmployees, isEmployeeActive } from '../../utils/employeeScoping';
import { attendanceService, leaveService } from '../../services/api';
import { ButtonLoader, InlineLoader } from '../common/Loader';
import {
  Clock,
  AlertCircle,
  CheckCircle2,
  Calendar,
  User,
  FileText,
  ShieldCheck,
  Building,
  Timer,
  Search,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

export interface ModifyAttendanceRecord {
  id?: string;
  attendanceId?: string;
  employeeId?: string;
  employeeCode?: string;
  employeeName?: string;
  date?: string;
  status?: string;
  punchIn?: string | null;
  punchOut?: string | null;
  workingHours?: string | null;
  remarks?: string;
  location?: string;
}

interface ModifyAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  record?: ModifyAttendanceRecord | null;
  onSuccess?: () => void;
  defaultMonth?: string | number;
  defaultYear?: number;
}

const CALENDAR_MONTH_NAMES = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
];

const parseMonthNumber = (m?: string | number): number | null => {
  if (m === undefined || m === null || m === '') return null;
  if (typeof m === 'number') return m >= 1 && m <= 12 ? m - 1 : null;
  const str = String(m).toLowerCase().trim();
  const num = parseInt(str, 10);
  if (!isNaN(num) && num >= 1 && num <= 12) return num - 1;
  const idx = CALENDAR_MONTH_NAMES.findIndex((name) =>
    name.toLowerCase().startsWith(str.slice(0, 3))
  );
  return idx >= 0 ? idx : null;
};

const calculateDurationLocal = (inStr?: string | null, outStr?: string | null): string => {
  if (!inStr || !outStr || inStr === '--:--' || outStr === '--:--') return '0 hrs';
  const parseMin = (s: string) => {
    const clean = s.trim();
    const m12 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
    if (m12) {
      let h = parseInt(m12[1], 10);
      const m = parseInt(m12[2], 10);
      if (m12[3].toUpperCase() === 'PM' && h !== 12) h += 12;
      if (m12[3].toUpperCase() === 'AM' && h === 12) h = 0;
      return h * 60 + m;
    }
    const m24 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (m24) return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
    return null;
  };
  const inM = parseMin(inStr);
  const outM = parseMin(outStr);
  if (inM === null || outM === null) return '0 hrs';
  let diff = outM - inM;
  if (diff < 0) diff += 24 * 60;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

const hasRealPunch = (val?: string | null): boolean => {
  if (!val) return false;
  const trimmed = String(val).trim();
  return Boolean(trimmed && !['--:--', '—', '-', 'null', 'undefined'].includes(trimmed));
};

// 7-day columns matching Image 1: S M T W T F S (Sunday to Saturday)
const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const ModifyAttendanceModal: React.FC<ModifyAttendanceModalProps> = ({
  isOpen,
  onClose,
  record,
  onSuccess,
  defaultMonth,
  defaultYear,
}) => {
  const { employees = [], attendanceRecords = [], showToast } = useHRMS();

  // Form State & Date Anchors (strictly disallow future attendance selection)
  const realNow = useMemo(() => new Date(), []);
  const todayDateStr = useMemo(
    () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
    []
  );

  const resolveTargetMonth = (): number => {
    if (record?.date) {
      const clean = record.date.split('T')[0];
      const dObj = new Date(clean + 'T00:00:00');
      if (!isNaN(dObj.getTime())) return dObj.getMonth();
    }
    const parsed = parseMonthNumber(defaultMonth);
    if (parsed !== null) return parsed;
    return new Date().getMonth();
  };

  const resolveTargetYear = (): number => {
    if (record?.date) {
      const clean = record.date.split('T')[0];
      const dObj = new Date(clean + 'T00:00:00');
      if (!isNaN(dObj.getTime())) return dObj.getFullYear();
    }
    if (defaultYear && defaultYear > 2000) return defaultYear;
    return new Date().getFullYear();
  };

  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [activeAttendanceId, setActiveAttendanceId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState<string>(todayDateStr);
  const [isMultiSelect, setIsMultiSelect] = useState<boolean>(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([todayDateStr]);
  const [status, setStatus] = useState<string>('present');
  const [leaveType, setLeaveType] = useState<string>('Paid Leave');
  const [empLeaveBalance, setEmpLeaveBalance] = useState<{ allocated: number; used: number; pending: number; remaining: number } | null>(null);
  const [punchIn, setPunchIn] = useState<string>('');
  const [punchOut, setPunchOut] = useState<string>('');
  const [workingHours, setWorkingHours] = useState<string>('0 hrs');
  const userEditedTimingRef = useRef<boolean>(false);
  const [remarks, setRemarks] = useState<string>('');
  const [location, setLocation] = useState<string>('Manual Override (HR/Admin)');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Hovered day for interactive tooltip (matching Image 2)
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  // Month & Year State (Layout matching Image 1)
  const [calMonth, setCalMonth] = useState<number>(resolveTargetMonth);
  const [calYear, setCalYear] = useState<number>(resolveTargetYear);

  // Check if calendar is currently on the latest allowable month
  const isAtLatestCalMonth = useMemo(() => {
    const curY = realNow.getFullYear();
    const curM = realNow.getMonth();
    return calYear > curY || (calYear === curY && calMonth >= curM);
  }, [calYear, calMonth, realNow]);

  const [monthlyLogs, setMonthlyLogs] = useState<any[]>([]);
  const [summaryDailyStatus, setSummaryDailyStatus] = useState<Record<number, any>>({});
  const [loadingCalendar, setLoadingCalendar] = useState<boolean>(false);

  // Searchable employee selection state
  const [employeeSearchQuery, setEmployeeSearchQuery] = useState<string>('');
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState<boolean>(false);
  const employeeSelectorRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        employeeSelectorRef.current &&
        !employeeSelectorRef.current.contains(event.target as Node)
      ) {
        setIsEmployeeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Filtered employees list based on search query and employment status on selected date
  const filteredEmployees = useMemo(() => {
    if (!employees || employees.length === 0) return [];
    const activeOnDate = getActiveEmployees(employees, date);
    const q = employeeSearchQuery.toLowerCase().trim();
    return activeOnDate.filter((emp: any) => {
      if (!q) return true;
      const name = (emp.name || '').toLowerCase();
      const code = (emp.employee_code || '').toLowerCase();
      const dept = (emp.department || '').toLowerCase();
      const desig = (emp.designation || '').toLowerCase();
      return name.includes(q) || code.includes(q) || dept.includes(q) || desig.includes(q);
    });
  }, [employees, employeeSearchQuery, date]);

  const populateFormFromLog = (existingLog: any, targetYear: number, targetMonth: number, targetDay: number) => {
    if (existingLog) {
      setActiveAttendanceId(existingLog.id || existingLog.attendanceId || undefined);
      const inVal = hasRealPunch(existingLog.punchIn) ? String(existingLog.punchIn).trim() : '';
      const outVal = hasRealPunch(existingLog.punchOut) ? String(existingLog.punchOut).trim() : '';
      const resolvedStatus =
        existingLog.status === 'absent' && inVal ? 'present' : (existingLog.status || 'present');
      setStatus(resolvedStatus);
      setPunchIn(inVal);
      setPunchOut(outVal);

      const calculated = calculateDurationLocal(inVal, outVal);
      const wh =
        existingLog.workingHours &&
        existingLog.workingHours !== '0h 00m' &&
        existingLog.workingHours !== '0 hrs'
          ? existingLog.workingHours
          : calculated;
      setWorkingHours(wh !== '0 hrs' ? wh : '0 hrs');

      const rawRemarks = existingLog.regularizationReason ?? existingLog.remarks;
      setRemarks(
        rawRemarks && !String(rawRemarks).trim().startsWith('{') ? String(rawRemarks) : ''
      );
      setLocation(existingLog.location || 'Manual Override (HR/Admin)');
    } else {
      setActiveAttendanceId(undefined);
      const isSun = new Date(targetYear, targetMonth, targetDay).getDay() === 0;
      setStatus(isSun ? 'weekly_off' : 'present');
      setPunchIn('');
      setPunchOut('');
      setWorkingHours('0 hrs');
      setRemarks('');
      setLocation('Manual Override (HR/Admin)');
    }
  };

  // Sync initial state when modal opens or record changes
  useEffect(() => {
    if (isOpen) {
      userEditedTimingRef.current = false;
      setError(null);
      setEmployeeSearchQuery('');
      setIsEmployeeDropdownOpen(false);

      const targetM = resolveTargetMonth();
      const targetY = resolveTargetYear();
      setCalMonth(targetM);
      setCalYear(targetY);

      if (record) {
        const empId = record.employeeId || '';
        setSelectedEmpId(empId);
        let resolvedDateStr: string;
        if (record.date) {
          const cleanDate = record.date.split('T')[0];
          resolvedDateStr = cleanDate > todayDateStr ? todayDateStr : cleanDate;
        } else {
          const isCur = targetY === realNow.getFullYear() && targetM === realNow.getMonth();
          resolvedDateStr = isCur ? todayDateStr : `${targetY}-${String(targetM + 1).padStart(2, '0')}-01`;
        }
        setDate(resolvedDateStr);
        setSelectedDates([resolvedDateStr]);
        setIsMultiSelect(false);
        const dayNum = parseInt(resolvedDateStr.split('-')[2] || '1', 10);
        populateFormFromLog(record, targetY, targetM, isNaN(dayNum) ? 1 : dayNum);
      } else {
        // Defaults for fresh manual entry
        if (employees && employees.length > 0 && !selectedEmpId) {
          setSelectedEmpId(employees[0].id);
        }
        const isCur = targetY === realNow.getFullYear() && targetM === realNow.getMonth();
        const fallbackDate = isCur ? todayDateStr : `${targetY}-${String(targetM + 1).padStart(2, '0')}-01`;
        setDate(fallbackDate);
        setSelectedDates([fallbackDate]);
        setIsMultiSelect(false);
        const dayNum = parseInt(fallbackDate.split('-')[2] || '1', 10);
        populateFormFromLog(null, targetY, targetM, isNaN(dayNum) ? 1 : dayNum);
      }
    }
  }, [isOpen, record, defaultMonth, defaultYear, employees]);

  // Fetch employee's monthly attendance summary & logs to populate calendar marks
  useEffect(() => {
    if (!isOpen || !selectedEmpId) return;

    let isCancelled = false;
    setLoadingCalendar(true);

    const logsPromise = attendanceService.getAttendance({
      employeeId: selectedEmpId,
      month: calMonth + 1,
      year: calYear,
    });

    const summaryPromise = attendanceService.getMonthlySummary({
      employeeId: selectedEmpId,
      month: calMonth + 1,
      year: calYear,
    });

    const balancePromise = leaveService.getBalances({ employeeId: selectedEmpId });

    Promise.allSettled([logsPromise, summaryPromise, balancePromise])
      .then(([logsRes, summaryRes, balanceRes]) => {
        if (isCancelled) return;
        if (logsRes.status === 'fulfilled' && logsRes.value?.success && logsRes.value.data) {
          setMonthlyLogs(Array.isArray(logsRes.value.data) ? logsRes.value.data : []);
        }
        if (summaryRes.status === 'fulfilled' && summaryRes.value?.success && summaryRes.value.data) {
          const empData = summaryRes.value.data.employees?.[0];
          if (empData && empData.dailyStatus) {
            setSummaryDailyStatus(empData.dailyStatus);
          } else {
            setSummaryDailyStatus({});
          }
        }
        if (balanceRes.status === 'fulfilled' && balanceRes.value?.success && Array.isArray(balanceRes.value.data)) {
          const bal = balanceRes.value.data.find((b: any) => Number(b.year) === calYear) || balanceRes.value.data[0];
          if (bal) {
            setEmpLeaveBalance({
              allocated: Number(bal.allocated ?? 0),
              used: Number(bal.used ?? 0),
              pending: Number(bal.pending ?? 0),
              remaining: Number(bal.remaining ?? 0),
            });
          } else {
            setEmpLeaveBalance(null);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load employee attendance for calendar:', err);
      })
      .finally(() => {
        if (!isCancelled) setLoadingCalendar(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen, selectedEmpId, calMonth, calYear]);

  // Selected employee metadata with tolerant matching across code and IDs
  const currentEmp = useMemo(() => {
    const cleanCode = (selectedEmpId || '').replace(/^emp[-_](cmk[-_])?/i, '').replace(/^cmk[-_]/i, '');
    return (employees || []).find((e: any) => {
      const eCleanCode = (e.employee_code || e.id || '').replace(/^emp[-_](cmk[-_])?/i, '').replace(/^cmk[-_]/i, '');
      return (
        e.id === selectedEmpId ||
        e.employee_code === selectedEmpId ||
        (cleanCode && eCleanCode === cleanCode)
      );
    });
  }, [employees, selectedEmpId]);

  // Map each day number (1..31) to its corresponding attendance log
  const dayStatusMap = useMemo(() => {
    const map: Record<number, any> = {};
    const cleanCode = (selectedEmpId || '').replace(/^emp[-_](cmk[-_])?/i, '').replace(/^cmk[-_]/i, '');

    // 1. Initial fallback from context attendance records
    const matchingContextRecords = (attendanceRecords || []).filter((rec: any) => {
      const recCleanCode = (rec.employeeCode || rec.employeeId || '').replace(/^emp[-_](cmk[-_])?/i, '').replace(/^cmk[-_]/i, '');
      const matchesEmp =
        rec.employeeId === selectedEmpId ||
        rec.employeeCode === selectedEmpId ||
        (cleanCode && recCleanCode === cleanCode) ||
        (currentEmp && (rec.employeeCode === currentEmp.employee_code || rec.employeeId === currentEmp.id));
      return matchesEmp;
    });

    for (const rec of matchingContextRecords) {
      if (!rec.date) continue;
      const dOnly = rec.date.split('T')[0].split(' ')[0];
      const parts = dOnly.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        if (y === calYear && m === calMonth) {
          map[d] = rec;
        }
      }
    }

    // 2. Base layer from monthly summary dailyStatus (full month resolution matching AttendanceView)
    for (const [dayKey, dayCell] of Object.entries(summaryDailyStatus)) {
      const dNum = parseInt(dayKey, 10);
      if (!isNaN(dNum)) {
        map[dNum] = { ...(map[dNum] || {}), ...dayCell };
      }
    }

    // 3. Overlay fresh backend raw API logs
    for (const log of monthlyLogs) {
      if (!log.date) continue;
      const dOnly = (typeof log.date === 'string' ? log.date.split('T')[0] : '').split(' ')[0];
      if (dOnly) {
        const parts = dOnly.split('-');
        if (parts.length === 3) {
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1;
          const d = parseInt(parts[2], 10);
          if (y === calYear && m === calMonth) {
            if (map[d]?.status === 'not_employed') continue;
            map[d] = { ...(map[d] || {}), ...log };
          }
        }
      }
    }

    return map;
  }, [monthlyLogs, summaryDailyStatus, attendanceRecords, selectedEmpId, currentEmp, calYear, calMonth]);

  // Keep selected date's punchIn/punchOut/status synced with real attendance logs once loaded
  useEffect(() => {
    if (!isOpen || !selectedEmpId || isMultiSelect || userEditedTimingRef.current) return;
    if (!date) return;
    const parts = date.split('T')[0].split('-');
    if (parts.length !== 3) return;
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (y !== calYear || m !== calMonth || isNaN(d)) return;

    const existingLog = dayStatusMap[d];
    if (existingLog) {
      populateFormFromLog(existingLog, calYear, calMonth, d);
    } else if (!loadingCalendar && !record) {
      populateFormFromLog(null, calYear, calMonth, d);
    }
  }, [isOpen, selectedEmpId, date, calYear, calMonth, dayStatusMap, loadingCalendar, isMultiSelect]);

  const daysInMonth = useMemo(() => {
    return new Date(calYear, calMonth + 1, 0).getDate();
  }, [calYear, calMonth]);

  // Day offset matching Image 1: Sunday = 0, Monday = 1 ... Saturday = 6
  const firstDayOffset = useMemo(() => {
    return new Date(calYear, calMonth, 1).getDay();
  }, [calYear, calMonth]);

  const selectedDayNum = useMemo(() => {
    if (!date) return null;
    const parts = date.split('T')[0].split(' ')[0].split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (y === calYear && m === calMonth) {
        return d;
      }
    }
    return null;
  }, [date, calYear, calMonth]);

  // Determine mark badge (P, A, L, HD, OD, EG, WO, LV, H, M!, P?) with exact UI styling matching AttendanceView
  const getDayStatusBadge = (day: number) => {
    const log = dayStatusMap[day];
    const dayDate = new Date(calYear, calMonth, day);
    const isSunday = dayDate.getDay() === 0;

    if (!log) {
      if (isSunday) {
        return {
          code: 'WO',
          label: 'Weekly Off',
          dotColor: undefined,
          tooltipText: `Day ${day}: Weekly Off (Sunday)`,
          className:
            'bg-[#f1f5f9] dark:bg-slate-800/90 text-[#94a3b8] dark:text-slate-400 border border-[#e2e8f0] dark:border-slate-700',
        };
      }
      return {
        code: '-',
        label: 'No Record',
        dotColor: undefined,
        tooltipText: `Day ${day}: No Punch Recorded`,
        className:
          'bg-slate-50 dark:bg-slate-800/40 text-slate-300 dark:text-slate-600 border border-dashed border-slate-200 dark:border-slate-700',
      };
    }

    const st = (log.status || '').toLowerCase();
    const loc = (log.location || '').toLowerCase();
    const reason = (log.regularizationReason || '').toLowerCase();
    const lType = (log.leaveType || '').toLowerCase();

    // 1. Missed Punch Out
    if (log.missedPunchOut || log.punchState === 'missed_punch_out') {
      return {
        code: 'M!',
        label: 'Missed Punch Out',
        dotColor: 'bg-rose-500',
        tooltipText: `Day ${day}: Missed Punch Out (In: ${log.punchIn || '--:--'}, Out: Missing)`,
        className:
          'bg-[#fff1f2] dark:bg-rose-950/70 text-[#e11d48] dark:text-rose-400 border border-[#fecdd3] dark:border-rose-800 font-bold',
      };
    }

    // 2. Pending Punch Out (active shift underway)
    if (log.punchState === 'pending_punch_out') {
      return {
        code: 'P?',
        label: 'Pending Punch Out',
        dotColor: 'bg-amber-500',
        tooltipText: `Day ${day}: Pending Punch Out (In: ${log.punchIn || '--:--'})`,
        className:
          'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold',
      };
    }

    // 3. Outdoor Duty (OD) - STRICT standard: only when explicitly Outdoor Duty or present with official OD location/leave/reason
    const isOutdoorDuty = Boolean(
      st === 'outdoor_duty' ||
      log.isOutdoorDuty ||
      loc.includes('outdoor') ||
      lType.includes('outdoor') ||
      lType.trim().toUpperCase() === 'OD' ||
      reason.includes('outdoor duty')
    );

    if (st === 'outdoor_duty' || (st === 'present' && isOutdoorDuty)) {
      return {
        code: 'OD',
        label: 'Outdoor Duty',
        dotColor: 'bg-indigo-500',
        tooltipText: `Day ${day}: Gone for Outdoor Duty (Present) (${log.punchIn || '09:30 AM'} - ${log.punchOut || '06:30 PM'})`,
        className:
          'bg-[#eef2ff] dark:bg-indigo-950/70 text-[#4f46e5] dark:text-indigo-400 border border-[#c7d2fe] dark:border-indigo-800 font-bold',
      };
    }

    // 4. Late Arrival
    if (st === 'late') {
      return {
        code: 'L',
        label: 'Late Arrival',
        dotColor: 'bg-[#f59e0b]',
        tooltipText: `Day ${day}: Late Arrival (In: ${log.punchIn || 'Late'})`,
        className:
          'bg-[#fffbeb] dark:bg-amber-950/70 text-[#d97706] dark:text-amber-400 border border-[#fde68a] dark:border-amber-800 font-bold',
      };
    }

    // 5. Half Day
    if (st === 'half_day' || st.includes('half')) {
      return {
        code: 'HD',
        label: 'Half Day',
        dotColor: 'bg-[#a855f7]',
        tooltipText: `Day ${day}: Half Day (Working: ${log.workingHours || '4.5 hrs'})`,
        className:
          'bg-[#faf5ff] dark:bg-purple-950/70 text-[#9333ea] dark:text-purple-400 border border-[#e9d5ff] dark:border-purple-800 font-bold',
      };
    }

    // 6. Approved Leave
    if (st === 'on_leave' || st.includes('leave')) {
      return {
        code: 'LV',
        label: 'On Leave',
        dotColor: undefined,
        tooltipText: `Day ${day}: Approved Leave (${log.leaveType || 'Leave'})`,
        className:
          'bg-[#f0f9ff] dark:bg-sky-950/70 text-[#0284c7] dark:text-sky-400 border border-[#bae6fd] dark:border-sky-800 font-bold',
      };
    }

    // 7. Present (Full Day)
    if (st === 'present') {
      const isRegularized = !!log.regularizationReason;
      return {
        code: 'P',
        label: 'Present',
        dotColor: isRegularized ? 'bg-[#0284c7]' : 'bg-[#10b981]',
        tooltipText: `Day ${day}: Present (${log.punchIn || '09:30 AM'} - ${log.punchOut || '06:30 PM'})`,
        className:
          'bg-[#ecfdf5] dark:bg-emerald-950/70 text-[#16a34a] dark:text-emerald-400 border border-[#86efac] dark:border-emerald-800 font-bold',
      };
    }

    // 8. Early Going
    if (st === 'early_going' || st.includes('early')) {
      return {
        code: 'EG',
        label: 'Early Going',
        dotColor: 'bg-[#8b5cf6]',
        tooltipText: `Day ${day}: Early Going (Out: ${log.punchOut || 'Early'})`,
        className:
          'bg-[#f5f3ff] dark:bg-violet-950/70 text-[#7c3aed] dark:text-violet-400 border border-[#ddd6fe] dark:border-violet-800 font-bold',
      };
    }

    // 9. Weekly Off
    if (st === 'weekly_off' || st.includes('off') || log.isWeeklyOff) {
      return {
        code: 'WO',
        label: 'Weekly Off',
        dotColor: undefined,
        tooltipText: `Day ${day}: Weekly Off`,
        className:
          'bg-[#f1f5f9] dark:bg-slate-800/90 text-[#94a3b8] dark:text-slate-400 border border-[#e2e8f0] dark:border-slate-700',
      };
    }

    // 10. Official Holiday
    if (st === 'holiday') {
      return {
        code: 'H',
        label: 'Official Holiday',
        dotColor: undefined,
        tooltipText: `Day ${day}: Official Holiday`,
        className:
          'bg-[#f0fdfa] dark:bg-teal-950/70 text-[#0d9488] dark:text-teal-400 border border-[#99f6e4] dark:border-teal-800 font-bold',
      };
    }

    // 10b. Not Employed (Pre-Joining / Exited)
    if (st === 'not_employed') {
      return {
        code: '—',
        label: log.location || 'Not Employed',
        dotColor: undefined,
        tooltipText: `Day ${day}: ${log.location || 'Not Employed'}`,
        className:
          'bg-slate-100/70 dark:bg-slate-900/50 text-slate-400 dark:text-slate-600 border border-dashed border-slate-200 dark:border-slate-800',
      };
    }

    // 11. Absent / Unpunched
    if (st === 'absent' || st === 'not_punched') {
      return {
        code: 'A',
        label: 'Absent / Unpunched',
        dotColor: undefined,
        tooltipText: `Day ${day}: Absent / Unpunched`,
        className:
          'bg-[#fff1f2] dark:bg-rose-950/70 text-[#e11d48] dark:text-rose-400 border border-[#fecdd3] dark:border-rose-800 font-bold',
      };
    }

    return {
      code: st.slice(0, 2).toUpperCase() || '-',
      label: st || 'Status',
      dotColor: undefined,
      tooltipText: `Day ${day}: ${st}`,
      className: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700',
    };
  };

  // Active tooltip text for hovered day or selected day (called unconditionally before any return)
  const activeTooltipText = useMemo(() => {
    const dayToInspect = hoveredDay || selectedDayNum;
    if (!dayToInspect) return 'Select a date to inspect or modify';
    const badge = getDayStatusBadge(dayToInspect);
    return badge.tooltipText;
  }, [hoveredDay, selectedDayNum, dayStatusMap, calYear, calMonth]);

  const handleDayClick = (day: number) => {
    const selectedDateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (selectedDateStr > todayDateStr) {
      showToast('Cannot modify attendance for future dates');
      return;
    }
    setDate(selectedDateStr);

    if (isMultiSelect) {
      setSelectedDates((prev) => {
        const exists = prev.includes(selectedDateStr);
        const next = exists ? prev.filter((d) => d !== selectedDateStr) : [...prev, selectedDateStr].sort();
        return next;
      });
      return;
    }

    setSelectedDates([selectedDateStr]);
    userEditedTimingRef.current = false;

    const existingLog = dayStatusMap[day];
    populateFormFromLog(existingLog || null, calYear, calMonth, day);
  };

  const handlePrevMonth = () => {
    userEditedTimingRef.current = false;
    let nextM = calMonth - 1;
    let nextY = calYear;
    if (calMonth === 0) {
      nextM = 11;
      nextY = calYear - 1;
    }
    setCalMonth(nextM);
    setCalYear(nextY);

    const maxDays = new Date(nextY, nextM + 1, 0).getDate();
    const currDay = selectedDayNum || 1;
    const safeDay = Math.min(currDay, maxDays);
    const newDate = `${nextY}-${String(nextM + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    setDate(newDate > todayDateStr ? todayDateStr : newDate);
  };

  const handleNextMonth = () => {
    if (isAtLatestCalMonth) return;
    userEditedTimingRef.current = false;
    let nextM = calMonth + 1;
    let nextY = calYear;
    if (calMonth === 11) {
      if (calYear + 1 > realNow.getFullYear()) return;
      nextM = 0;
      nextY = calYear + 1;
    }
    setCalMonth(nextM);
    setCalYear(nextY);

    const maxDays = new Date(nextY, nextM + 1, 0).getDate();
    const currDay = selectedDayNum || 1;
    const safeDay = Math.min(currDay, maxDays);
    const newDate = `${nextY}-${String(nextM + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
    setDate(newDate > todayDateStr ? todayDateStr : newDate);
  };

  const handlePunchInChange = (newVal: string) => {
    userEditedTimingRef.current = true;
    setPunchIn(newVal);
    if (newVal && punchOut) {
      const calc = calculateDurationLocal(newVal, punchOut);
      if (calc !== '0 hrs') setWorkingHours(calc);
    }
  };

  const handlePunchOutChange = (newVal: string) => {
    userEditedTimingRef.current = true;
    setPunchOut(newVal);
    if (punchIn && newVal) {
      const calc = calculateDurationLocal(punchIn, newVal);
      if (calc !== '0 hrs') setWorkingHours(calc);
    }
  };

  const handleSelectEmployee = (emp: any) => {
    userEditedTimingRef.current = false;
    setSelectedEmpId(emp.id);
    setIsEmployeeDropdownOpen(false);
    setEmployeeSearchQuery('');
  };

  const handleStatusChange = (newStatus: string) => {
    userEditedTimingRef.current = true;
    setStatus(newStatus);
    if (newStatus === 'absent' || newStatus === 'lwp' || newStatus === 'holiday' || newStatus === 'weekly_off' || newStatus === 'not_employed') {
      setPunchIn('');
      setPunchOut('');
      setWorkingHours('0 hrs');
    } else if (newStatus === 'half_day') {
      const nextIn = hasRealPunch(punchIn) ? punchIn : '09:30 AM';
      const nextOut = hasRealPunch(punchOut) ? punchOut : '02:00 PM';
      setPunchIn(nextIn);
      setPunchOut(nextOut);
      const calc = calculateDurationLocal(nextIn, nextOut);
      setWorkingHours(calc !== '0 hrs' ? calc : '4.5 hrs');
    } else if (newStatus === 'present' || newStatus === 'late') {
      const nextIn = hasRealPunch(punchIn) ? punchIn : '09:30 AM';
      const nextOut = hasRealPunch(punchOut) ? punchOut : (hasRealPunch(punchIn) ? '' : '06:30 PM');
      setPunchIn(nextIn);
      setPunchOut(nextOut);
      const calc = calculateDurationLocal(nextIn, nextOut);
      setWorkingHours(calc !== '0 hrs' ? calc : (nextOut ? '9.0 hrs' : '0 hrs'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // CRITICAL REQUIREMENT: Remarks field must be strictly mandatory
    if (!remarks || !remarks.trim()) {
      setError(
        'Remarks are strictly mandatory. Please provide a clear audit explanation for this attendance change.'
      );
      return;
    }

    if (remarks.trim().length < 5) {
      setError('Remarks must be at least 5 characters explaining the modification rationale.');
      return;
    }

    if (!selectedEmpId) {
      setError('Please select an employee.');
      return;
    }

    const targetDates = isMultiSelect
      ? selectedDates.filter((d) => d && d <= todayDateStr)
      : (date ? [date] : []);

    if (targetDates.length === 0) {
      setError('Please select at least one valid date.');
      return;
    }

    if (targetDates.some((d) => d > todayDateStr)) {
      setError('Cannot modify or record attendance for future dates.');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        targetDates.length > 1
          ? await attendanceService.modifyAttendanceBatch({
              employeeId: selectedEmpId,
              dates: targetDates,
              status,
              punchIn: punchIn.trim() || null,
              punchOut: punchOut.trim() || null,
              workingHours: workingHours.trim() || null,
              remarks: remarks.trim(),
              location: location.trim() || 'Manual Override (HR/Admin)',
              leaveType: status === 'on_leave' ? leaveType : undefined,
            })
          : await attendanceService.modifyAttendance({
              attendanceId: activeAttendanceId || record?.id || record?.attendanceId,
              employeeId: selectedEmpId,
              date: targetDates[0],
              status,
              punchIn: punchIn.trim() || null,
              punchOut: punchOut.trim() || null,
              workingHours: workingHours.trim() || null,
              remarks: remarks.trim(),
              location: location.trim() || 'Manual Override (HR/Admin)',
              leaveType: status === 'on_leave' ? leaveType : undefined,
            });

      if (res.success) {
        showToast(
          targetDates.length > 1
            ? `Modified ${targetDates.length} attendance records and recorded audit logs.`
            : 'Attendance record modified and audit log successfully recorded.'
        );
        if (onSuccess) onSuccess();
        onClose();
      } else {
        setError(res.message || 'Failed to modify attendance');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to modify attendance';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-xl border border-brand-500/20 bg-brand-500/10 dark:bg-brand-400/10 flex items-center justify-center text-brand-600 dark:text-brand-400">
          <Clock className="w-5 h-5 stroke-[2]" />
        </div>
      }
      title="Modify Attendance Record"
      description="Direct administrative attendance override. Changes are permanently audited."
      footerLeft={
        <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-800/60 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Audit Log entry will be permanently recorded</span>
        </div>
      }
      footerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-9 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !remarks.trim()}
            className="h-9 px-5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-xs"
          >
            {submitting ? (
              <ButtonLoader text="Saving..." size="xs" />
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                <span>
                  {isMultiSelect && selectedDates.length > 1
                    ? `Save ${selectedDates.length} Modifications`
                    : 'Save Modification'}
                </span>
              </>
            )}
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Validation Required</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Searchable Employee Selection */}
        <div ref={employeeSelectorRef} className="relative">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-500" />
              <span>Target Employee</span>
              <span className="text-[11px] text-slate-400 font-normal">
                ({getActiveEmployees(employees, date).length} Active Personnel)
              </span>
            </label>
            {currentEmp && !record?.employeeId && (
              <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1">
                <Check className="w-3 h-3 stroke-[2.5]" /> Selected
              </span>
            )}
          </div>

          {/* If record employeeId is locked from existing auditLog / row click */}
          {record?.employeeId ? (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  src={currentEmp?.avatar}
                  name={currentEmp?.name || record.employeeName || 'Employee'}
                  className="w-8 h-8 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)] shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {currentEmp?.name || record.employeeName}
                    </p>
                    <span className="text-[10px] font-mono font-semibold bg-slate-200/80 dark:bg-[var(--surface-3)] px-1.5 py-0.2 rounded border border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-300">
                      {currentEmp?.employee_code || record.employeeCode}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {currentEmp?.department} • {currentEmp?.designation || 'Staff'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-medium text-slate-500 bg-slate-100 dark:bg-[var(--surface-3)] px-2 py-1 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                Locked (Editing Record)
              </span>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Selected Employee Card with "Change" button */}
              {currentEmp && !isEmployeeDropdownOpen ? (
                <div
                  onClick={() => setIsEmployeeDropdownOpen(true)}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/90 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] border border-slate-200 dark:border-[var(--color-border)] flex items-center justify-between gap-3 cursor-pointer transition-all group shadow-2xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      src={currentEmp.avatar}
                      name={currentEmp.name}
                      className="w-8 h-8 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-brand-600 transition-colors">
                          {currentEmp.name}
                        </span>
                        <span className="text-[10px] font-mono font-semibold bg-slate-200/70 dark:bg-[var(--surface-3)] px-1.5 py-0.2 rounded border border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-300">
                          {currentEmp.employee_code}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {currentEmp.department} • {currentEmp.designation || 'Staff'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-400 group-hover:underline">
                      Change Employee
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform" />
                  </div>
                </div>
              ) : (
                /* Search Input when open or searching */
                <div className="relative">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      autoFocus
                      value={employeeSearchQuery}
                      onChange={(e) => {
                        setEmployeeSearchQuery(e.target.value);
                        if (!isEmployeeDropdownOpen) setIsEmployeeDropdownOpen(true);
                      }}
                      onFocus={() => setIsEmployeeDropdownOpen(true)}
                      placeholder="Search employee by name, code, department, designation..."
                      className="w-full h-10 pl-9 pr-8 rounded-xl border border-brand-500 ring-2 ring-brand-500/20 bg-white dark:bg-[var(--surface-1)] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none font-medium"
                    />
                    {employeeSearchQuery ? (
                      <button
                        type="button"
                        onClick={() => setEmployeeSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs p-1"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : currentEmp ? (
                      <button
                        type="button"
                        onClick={() => setIsEmployeeDropdownOpen(false)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-semibold px-1"
                      >
                        Close
                      </button>
                    ) : null}
                  </div>

                  {/* Filtered Dropdown Popover List */}
                  {isEmployeeDropdownOpen && (
                    <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] shadow-xl p-1.5 space-y-1">
                      {filteredEmployees.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          <User className="w-5 h-5 mx-auto mb-1 opacity-50" />
                          <p>No personnel matching "{employeeSearchQuery}"</p>
                        </div>
                      ) : (
                        filteredEmployees.map((emp: any) => {
                          const isSelected =
                            selectedEmpId === emp.id ||
                            selectedEmpId === emp.employee_code;

                          return (
                            <div
                              key={emp.id}
                              onClick={() => handleSelectEmployee(emp)}
                              className={`p-2 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2.5 ${
                                isSelected
                                  ? 'bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-300 dark:border-slate-600'
                                  : 'hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]/70'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Avatar
                                  src={emp.avatar}
                                  name={emp.name}
                                  className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)] shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p
                                      className={`text-xs font-semibold truncate ${
                                        isSelected
                                          ? 'text-slate-900 dark:text-white'
                                          : 'text-slate-800 dark:text-slate-200'
                                      }`}
                                    >
                                      {emp.name}
                                    </p>
                                    <span className="text-[10px] font-mono font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 px-1.5 py-0.2 rounded border border-slate-200/80 dark:border-[var(--color-border)] shrink-0">
                                      {emp.employee_code}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                    {emp.department} • {emp.designation || 'Staff'}
                                  </p>
                                </div>
                              </div>

                              {isSelected && (
                                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* =========================================================================
            TWO-COLUMN GRID: SQUARE CALENDAR (LEFT ~50%) + TIMING & STATUS (RIGHT ~50%)
           ========================================================================= */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
          {/* LEFT COLUMN: SQUARE CALENDAR WIDGET */}
          <div className="rounded-2xl p-2.5 bg-slate-50/80 dark:bg-[var(--surface-2)]/50 border border-slate-200/90 dark:border-[var(--color-border)] shadow-2xs space-y-2 max-w-[360px] w-full mx-auto aspect-square flex flex-col justify-between">
            {/* Header: Month Name & Navigation */}
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900 dark:text-white">
                <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                <span className="uppercase tracking-wider font-extrabold text-slate-800 dark:text-slate-100 text-[11px] sm:text-xs">
                  {CALENDAR_MONTH_NAMES[calMonth]}
                </span>
                <span className="text-slate-400 dark:text-slate-500 font-semibold text-[10px]">
                  {calYear}
                </span>
                {loadingCalendar && (
                  <InlineLoader size="xs" />
                )}
              </div>

              {/* Month Switcher & Multi-Day Toggle */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsMultiSelect((prev) => {
                      const next = !prev;
                      if (next) {
                        setSelectedDates(date ? [date] : []);
                      } else if (selectedDates.length > 0) {
                        setDate(selectedDates[selectedDates.length - 1]);
                        setSelectedDates([selectedDates[selectedDates.length - 1]]);
                      }
                      return next;
                    });
                  }}
                  className={`h-5.5 sm:h-6 px-2 text-[9px] sm:text-[10px] font-bold rounded-md border transition-colors cursor-pointer ${
                    isMultiSelect
                      ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                      : 'bg-white dark:bg-[var(--surface-1)] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)]'
                  }`}
                  title="Toggle multi-day selection to update multiple dates at once"
                >
                  {isMultiSelect ? `Multi (${selectedDates.length})` : 'Multi-Day'}
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="w-5.5 h-5.5 sm:w-6 sm:h-6 rounded-md border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors shadow-2xs cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCalMonth(now.getMonth());
                    setCalYear(now.getFullYear());
                    const nowIST = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                    setDate(nowIST);
                  }}
                  className="h-5.5 sm:h-6 px-1.5 text-[9px] sm:text-[10px] font-bold rounded-md border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 transition-colors shadow-2xs cursor-pointer"
                  title="Jump to Today"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={isAtLatestCalMonth}
                  className={`w-5.5 h-5.5 sm:w-6 sm:h-6 rounded-md border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors shadow-2xs ${
                    isAtLatestCalMonth
                      ? 'opacity-30 cursor-not-allowed pointer-events-none'
                      : 'hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] cursor-pointer'
                  }`}
                  title={isAtLatestCalMonth ? 'Cannot navigate to future months' : 'Next Month'}
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Weekday Columns: S M T W T F S */}
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center">
              {WEEKDAY_HEADERS.map((w, idx) => (
                <div
                  key={`weekday-${idx}`}
                  className="text-[9px] sm:text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider py-0.5 select-none"
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Monthly Days Grid: 7-column square cells */}
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1 flex-1">
              {/* Blank offset days before the 1st of month */}
              {Array.from({ length: firstDayOffset }).map((_, idx) => (
                <div key={`offset-${idx}`} className="aspect-square w-full" />
              ))}

              {/* Days 1 to End of Month */}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const dayDateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const isSelected = isMultiSelect
                  ? selectedDates.includes(dayDateStr)
                  : selectedDayNum === day;
                const isFutureDay = dayDateStr > todayDateStr;
                const badge = getDayStatusBadge(day);
                const isSunday = new Date(calYear, calMonth, day).getDay() === 0;

                return (
                  <button
                    key={`day-${day}`}
                    type="button"
                    disabled={isFutureDay}
                    onClick={() => {
                      if (isFutureDay) {
                        showToast('Cannot modify attendance for future dates');
                        return;
                      }
                      handleDayClick(day);
                    }}
                    onMouseEnter={() => !isFutureDay && setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className={`aspect-square w-full rounded-md sm:rounded-lg p-0.5 flex flex-col items-center justify-between transition-all select-none relative group border ${
                      isFutureDay
                        ? 'opacity-30 cursor-not-allowed border-dashed border-slate-200/50 dark:border-slate-800 bg-slate-100/30 dark:bg-slate-900/20'
                        : isSelected
                        ? 'border-brand-500 ring-2 ring-brand-500/20 bg-brand-50/70 dark:bg-brand-950/40 shadow-2xs scale-[1.03] z-10 cursor-pointer'
                        : isSunday
                        ? 'border-slate-200/50 dark:border-[var(--color-border)]/50 bg-slate-100/40 dark:bg-[var(--surface-1)]/40 hover:border-slate-300 cursor-pointer'
                        : 'border-slate-200/70 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] hover:border-slate-300 hover:shadow-2xs cursor-pointer'
                    }`}
                    title={isFutureDay ? `Day ${day}: Future date (cannot record attendance)` : badge.tooltipText}
                  >
                    {/* Day Number */}
                    <div className="flex items-center justify-center w-full leading-none pt-0.5">
                      {isSelected ? (
                        <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-brand-600 text-white flex items-center justify-center font-extrabold text-[8px] sm:text-[9px] shadow-2xs">
                          {day}
                        </span>
                      ) : (
                        <span
                          className={`text-[9px] sm:text-[10px] font-bold ${
                            isSunday ? 'text-slate-400 dark:text-slate-500' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {day}
                        </span>
                      )}
                    </div>

                    {/* Attendance Mark Pill */}
                    <div
                      className={`w-full max-w-[26px] h-3 sm:h-3.5 rounded-[3px] sm:rounded-md flex items-center justify-center text-[7px] sm:text-[8px] font-extrabold font-mono relative leading-none mb-0.5 ${badge.className} ${
                        isSelected ? 'font-black' : ''
                      }`}
                    >
                      <span>{badge.code}</span>
                      {badge.dotColor && (
                        <span
                          className={`absolute -top-0.5 -right-0.5 w-1 h-1 rounded-full ring-1 ring-white dark:ring-slate-900 ${badge.dotColor}`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Interactive Tooltip Bar */}
            <div className="flex items-center justify-between text-[10px] py-1 px-2 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] text-slate-600 dark:text-slate-300 shadow-2xs">
              <div className="flex items-center gap-1 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                <span className="font-semibold truncate text-[9px] sm:text-[10px]">
                  {activeTooltipText}
                </span>
              </div>
              <span className="text-[9px] text-slate-400 shrink-0">Click to select</span>
            </div>

            {/* Compact Legend Tags */}
            <div className="flex items-center gap-1 flex-wrap text-[8px] pt-1 border-t border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#ecfdf5] dark:bg-emerald-950/40 text-[#16a34a] dark:text-emerald-300 border border-[#86efac] dark:border-emerald-800 font-bold">
                <span className="w-1 h-1 rounded-full bg-[#10b981]" />
                <strong>P</strong> Present
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#fff1f2] dark:bg-rose-950/40 text-[#e11d48] dark:text-rose-300 border border-[#fecdd3] dark:border-rose-800 font-bold">
                <strong>A</strong> Absent
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#fffbeb] dark:bg-amber-950/40 text-[#d97706] dark:text-amber-300 border border-[#fde68a] dark:border-amber-800 font-bold">
                <span className="w-1 h-1 rounded-full bg-[#f59e0b]" />
                <strong>L</strong> Late
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#faf5ff] dark:bg-purple-950/40 text-[#9333ea] dark:text-purple-300 border border-[#e9d5ff] dark:border-purple-800 font-bold">
                <strong>HD</strong> Half
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#f0f9ff] dark:bg-sky-950/40 text-[#0284c7] dark:text-sky-300 border border-[#bae6fd] dark:border-sky-800 font-bold">
                <strong>LV</strong> Leave
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#fff1f2] dark:bg-rose-950/40 text-[#e11d48] dark:text-rose-300 border border-[#fecdd3] dark:border-rose-800 font-bold">
                <span className="w-1 h-1 rounded-full bg-rose-500" />
                <strong>M!</strong> Missed
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#eef2ff] dark:bg-indigo-950/40 text-[#4f46e5] dark:text-indigo-300 border border-[#c7d2fe] dark:border-indigo-800 font-bold">
                <strong>OD</strong> Duty
              </span>
              <span className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-[#f1f5f9] dark:bg-slate-800 text-[#94a3b8] dark:text-slate-400 border border-[#e2e8f0] dark:border-slate-700 font-bold">
                <strong>WO</strong> Off
              </span>
            </div>
          </div>

          {/* RIGHT COLUMN: TIMING, STATUS & LOCATION INPUTS */}
          <div className="space-y-3">
            {/* Selected Date Summary & Status Picker */}
            <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-[var(--surface-2)]/50 border border-slate-200/90 dark:border-[var(--color-border)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {isMultiSelect ? 'Selected Dates:' : 'Selected Date:'}
                </span>
                {isMultiSelect ? (
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/40 px-2 py-0.5 rounded-lg border border-brand-200 dark:border-brand-800">
                      {selectedDates.length} day(s)
                    </span>
                    {selectedDates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedDates([])}
                        className="text-[10px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-[var(--surface-1)] px-2 py-0.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] shadow-2xs">
                    {date
                      ? new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
                          weekday: 'short',
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Click a day cell'}
                  </span>
                )}
              </div>

              {isMultiSelect && selectedDates.length > 0 && (
                <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto pt-0.5">
                  {selectedDates.map((dStr) => (
                    <span
                      key={dStr}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-200"
                    >
                      {new Date(dStr + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                      <button
                        type="button"
                        onClick={() => setSelectedDates((prev) => prev.filter((x) => x !== dStr))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Attendance Status
                </label>
                <select
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="w-full h-8.5 px-3 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 font-bold cursor-pointer"
                >
                  <option value="present">Present (Full Day)</option>
                  <option value="late">Late Arrival (L)</option>
                  <option value="half_day">Half Day (HD)</option>
                  <option value="absent">Absent (A)</option>
                  <option value="on_leave">On Leave (LV — Deducts Leave Balance)</option>
                  <option value="lwp">Leave Without Pay (LWP — Counts as Absent)</option>
                  <option value="weekly_off">Weekly Off (WO)</option>
                  <option value="holiday">Official Holiday (H)</option>
                  <option value="not_employed">Not Employed / Clear Pre-Joining Record (—)</option>
                </select>
              </div>

              {status === 'on_leave' && (
                <div className="p-2 rounded-lg bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-sky-900 dark:text-sky-200">
                      Leave Balance ({calYear}):
                    </span>
                    <span className={`font-mono font-bold ${
                      (empLeaveBalance?.remaining ?? 0) < (isMultiSelect ? Math.max(1, selectedDates.length) : 1)
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}>
                      {empLeaveBalance ? `${empLeaveBalance.remaining} / ${empLeaveBalance.allocated} remaining` : '0 remaining'}
                    </span>
                  </div>
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value)}
                    className="w-full h-7.5 px-2 rounded-md border border-sky-200 dark:border-sky-800 bg-white dark:bg-[var(--surface-1)] text-[11px] font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="Paid Leave">Paid Leave</option>
                    <option value="Casual Leave">Casual Leave</option>
                    <option value="Sick Leave">Sick Leave</option>
                    <option value="Earned Leave">Earned Leave</option>
                  </select>
                  {(empLeaveBalance?.remaining ?? 0) < (isMultiSelect ? Math.max(1, selectedDates.length) : 1) && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium">
                      Insufficient balance — switch to Leave Without Pay (LWP) if unpaid.
                    </p>
                  )}
                </div>
              )}

              {status === 'lwp' && (
                <div className="p-2 rounded-lg bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-[10px] text-rose-700 dark:text-rose-300 font-medium">
                  LWP counts as Absent (1 day LOP deduction per day) and will NOT deduct from paid leave balance.
                </div>
              )}
            </div>

            {/* Punches & Working Duration */}
            <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-[var(--surface-2)]/50 border border-slate-200/90 dark:border-[var(--color-border)] space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" /> Clock Timing & Duration
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Punch In Time
                  </label>
                  <input
                    type="text"
                    value={punchIn}
                    onChange={(e) => handlePunchInChange(e.target.value)}
                    placeholder="09:30 AM"
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-800 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Punch Out Time
                  </label>
                  <input
                    type="text"
                    value={punchOut}
                    onChange={(e) => handlePunchOutChange(e.target.value)}
                    placeholder="06:30 PM"
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-800 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Working Hours
                  </label>
                  <input
                    type="text"
                    value={workingHours}
                    onChange={(e) => setWorkingHours(e.target.value)}
                    placeholder="9.0 hrs"
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-800 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    <Building className="w-3 h-3 text-slate-400" /> Location Tag
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Manual Override"
                    className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MANDATORY REMARKS FIELD */}
        <div className="rounded-xl p-3 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40">
          <div className="flex items-center justify-between mb-1.5">
            <label className="flex items-center gap-1 text-xs font-bold text-amber-900 dark:text-amber-200">
              <FileText className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              <span>Modification Remarks / Justification</span>
              <span className="text-rose-600 dark:text-rose-400 font-extrabold text-sm">
                * (MANDATORY)
              </span>
            </label>
            <span
              className={`text-[10px] font-mono font-semibold ${
                remarks.trim().length >= 5
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {remarks.trim().length >= 5 ? '✓ Valid' : 'Required (min 5 chars)'}
            </span>
          </div>

          <textarea
            rows={3}
            required
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Mandatory: State the official reason for modifying this attendance (e.g. 'Biometric machine offline during shift punch; verified by departmental supervisor approval')"
            className={`w-full p-2.5 text-xs rounded-lg border bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 resize-none ${
              !remarks.trim() && error
                ? 'border-rose-400 dark:border-rose-600 ring-1 ring-rose-400'
                : 'border-amber-200 dark:border-amber-800/60 focus:ring-amber-500'
            }`}
          />
          <p className="mt-1 text-[11px] text-amber-800/80 dark:text-amber-300/80">
            This justification is strictly audited and permanently visible in the HRMS System Logs.
          </p>
        </div>
      </form>
    </MasterModal>
  );
};
