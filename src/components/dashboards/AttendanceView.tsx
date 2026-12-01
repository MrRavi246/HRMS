import { useLiveSocket } from "../../services/socket";
import React, { useState, useEffect, useMemo } from "react";
import { useHRMS } from "../../context/HRMSContext";
import { attendanceService, exportService } from "../../services/api";
import { getActiveEmployeeCount, isEmployeeActive, isAlwaysPresentEmployee } from "../../utils/employeeScoping";
import { SectionLoader, InlineLoader } from "../common/Loader";
import {
  Clock,
  MapPin,
  Calendar,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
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
  Contact,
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
  Edit3,
  FileSpreadsheet,
} from "lucide-react";
import {
  ModifyAttendanceModal,
  ModifyAttendanceRecord,
} from "../modals/ModifyAttendanceModal";
import { BulkAttendanceUploadModal } from "../modals/BulkAttendanceUploadModal";
import { Card } from "../common/Card";
import { Button } from "../common/Button";
import { Badge } from "../common/Badge";
import { MetricCard } from "../common/MetricCard";
import { Avatar } from "../common/Avatar";
import { PaginationControl } from "../common/PaginationControl";
import { useDebounce } from "../../hooks/useDebounce";
import { MissedPunchOutRecord, TodayAttendanceStatus } from "../../types/hrms";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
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
    setActiveTab,
  } = useHRMS();

  const isHRorAdmin =
    activeRole === "super_admin" ||
    activeRole === "hr_manager" ||
    activeRole === "department_manager";

  // Real-time anchor constants (strictly disallow future attendance selection)
  const realNow = useMemo(() => new Date(), []);
  const currentRealYear = realNow.getFullYear();
  const currentRealMonthIdx = realNow.getMonth();
  const currentRealMonth = MONTH_NAMES[currentRealMonthIdx];
  const todayDateStr = useMemo(
    () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
    [],
  );

  // Available selectable years (strictly up to current year, no future years)
  const availableYears = useMemo(() => {
    const years: number[] = [];
    for (let y = 2024; y <= currentRealYear; y++) {
      years.push(y);
    }
    return years;
  }, [currentRealYear]);

  // Month & Year Filter State (initialized to current active month and year)
  const [filterMonth, setFilterMonth] = useState<string>(
    currentRealMonth || "October",
  );
  const [filterYear, setFilterYear] = useState<number>(currentRealYear);
  // Single Date Filter State (e.g. "2026-10-20" or "" for all dates)
  const [filterDate, setFilterDate] = useState<string>("");

  // Check if navigator is currently on the latest allowable month
  const isAtLatestMonth = useMemo(() => {
    if (filterYear > currentRealYear) return true;
    if (filterYear === currentRealYear) {
      const curIdx = MONTH_NAMES.indexOf(filterMonth);
      return curIdx >= currentRealMonthIdx;
    }
    return false;
  }, [filterYear, filterMonth, currentRealYear, currentRealMonthIdx]);

  const handlePrevMonth = () => {
    const curIdx = MONTH_NAMES.indexOf(filterMonth);
    if (curIdx === 0) {
      setFilterMonth(MONTH_NAMES[11]);
      setFilterYear((y) => y - 1);
    } else {
      setFilterMonth(MONTH_NAMES[curIdx - 1]);
    }
    setFilterDate("");
  };

  const handleNextMonth = () => {
    if (isAtLatestMonth) return;
    const curIdx = MONTH_NAMES.indexOf(filterMonth);
    if (curIdx === 11) {
      if (filterYear + 1 > currentRealYear) return;
      setFilterMonth(MONTH_NAMES[0]);
      setFilterYear((y) => y + 1);
    } else {
      if (filterYear === currentRealYear && curIdx + 1 > currentRealMonthIdx) return;
      setFilterMonth(MONTH_NAMES[curIdx + 1]);
    }
    setFilterDate("");
  };

  const handleSelectDate = (dateStr: string) => {
    if (dateStr && dateStr > todayDateStr) {
      showToast("Cannot select future dates for attendance");
      return;
    }
    setFilterDate(dateStr);
    if (dateStr) {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(y)) setFilterYear(Math.min(y, currentRealYear));
        if (MONTH_NAMES[m]) setFilterMonth(MONTH_NAMES[m]);
      }
    }
  };

  // View Mode: 'matrix' (Monthly Register Muster Roll) vs 'logs' (Detailed Daily Records) vs 'mobile_punches' vs 'biometric_punches' vs 'missed_punch_outs'
  const [viewMode, setViewMode] = useState<
    "matrix" | "logs" | "mobile_punches" | "biometric_punches" | "missed_punch_outs"
  >(isHRorAdmin ? "matrix" : "logs");

  useEffect(() => {
    if (!isHRorAdmin && (viewMode === 'matrix' || viewMode === 'biometric_punches' || viewMode === 'mobile_punches' || viewMode === 'missed_punch_outs')) {
      setViewMode('logs');
    }
  }, [isHRorAdmin, viewMode]);

  // Source Filter: 'all' | 'biometric' | 'mobile' | 'web'
  const [filterSource, setFilterSource] = useState<
    "all" | "biometric" | "mobile" | "web"
  >("all");

  // Mobile Punch Logs filter state (supports both full month view and single-day filter)
  const [mobileFilterScope, setMobileFilterScope] = useState<"month" | "date">(
    "month",
  );
  const [mobilePunchDate, setMobilePunchDate] = useState<string>(
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
  );
  const [mobilePunchLogs, setMobilePunchLogs] = useState<any[]>([]);
  const [mobilePunchLoading, setMobilePunchLoading] = useState(false);
  const [mobilePunchPhotoModal, setMobilePunchPhotoModal] = useState<
    any | null
  >(null);

  // Biometric Machine Punch Logs filter state (supports both full month view and single-day filter)
  const [biometricFilterScope, setBiometricFilterScope] = useState<
    "month" | "date"
  >("month");
  const [biometricDate, setBiometricDate] = useState<string>(
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
  );
  const [biometricLogs, setBiometricLogs] = useState<any[]>([]);
  const [biometricLoading, setBiometricLoading] = useState(false);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterDept, setFilterDept] = useState<string>(
    activeRole === "department_manager" && currentUser.department
      ? currentUser.department
      : "all",
  );

  // Data States
  const [loading, setLoading] = useState(false);
  const [monthlyData, setMonthlyData] = useState<any>(null);
  const [liveLogs, setLiveLogs] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);

  // Missed Punch-Outs & Today State
  const [missedPunchOuts, setMissedPunchOuts] = useState<MissedPunchOutRecord[]>([]);
  const [missedPunchOutsLoading, setMissedPunchOutsLoading] = useState(false);
  const [todayStatus, setTodayStatus] = useState<TodayAttendanceStatus | null>(null);

  const fetchMissedPunchOuts = async () => {
    if (!isHRorAdmin) return;
    setMissedPunchOutsLoading(true);
    try {
      const res = await attendanceService.getMissedPunchOuts({
        department: filterDept !== "all" ? filterDept : undefined,
        startDate: filterDate || undefined,
        endDate: filterDate || undefined,
      });
      if (res.success && Array.isArray(res.data)) {
        setMissedPunchOuts(res.data);
      }
    } catch (err) {
      console.error("Failed to load missed punch-outs:", err);
    } finally {
      setMissedPunchOutsLoading(false);
    }
  };

  const fetchTodayStatus = async () => {
    try {
      const res = await attendanceService.getToday();
      if (res.success && res.data) {
        setTodayStatus(res.data);
      }
    } catch (err) {
      console.error("Failed to load today's status:", err);
    }
  };

  useEffect(() => {
    if (isHRorAdmin) {
      fetchMissedPunchOuts();
    } else {
      fetchTodayStatus();
    }
  }, [isHRorAdmin, filterDept, filterDate]);

  // Inspection Modal States
  const [selectedEmployeeDossier, setSelectedEmployeeDossier] = useState<
    any | null
  >(null);
  const [auditLog, setAuditLog] = useState<any | null>(null);

  // Administrative Attendance Modification State
  const [modifyAttendanceRecord, setModifyAttendanceRecord] =
    useState<ModifyAttendanceRecord | null>(null);
  const [isModifyModalOpen, setIsModifyModalOpen] = useState<boolean>(false);
  const [isBulkAttendanceModalOpen, setIsBulkAttendanceModalOpen] = useState<boolean>(false);

  const parseTimeToMinutesLocal = (timeStr?: string | null): number | null => {
    if (!timeStr || typeof timeStr !== 'string') return null;
    const clean = timeStr.trim();
    if (!clean || clean === '--:--') return null;
    const match12 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
    if (match12) {
      let hours = parseInt(match12[1], 10);
      const minutes = parseInt(match12[2], 10);
      const meridiem = match12[3].toUpperCase();
      if (hours < 0 || hours > 12 || minutes < 0 || minutes > 59) return null;
      if (meridiem === 'PM' && hours !== 12) hours += 12;
      if (meridiem === 'AM' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    }
    const match24 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (match24) {
      const hours = parseInt(match24[1], 10);
      const minutes = parseInt(match24[2], 10);
      if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
      return hours * 60 + minutes;
    }
    return null;
  };

  const getDisplayWorkingHours = (item: any): string => {
    if (item.workingHours && item.workingHours !== "0h 00m" && item.workingHours !== "0 hrs") {
      return item.workingHours;
    }
    if (item.punchIn && item.punchOut && item.punchIn !== "--:--" && item.punchOut !== "--:--") {
      const inM = parseTimeToMinutesLocal(item.punchIn);
      const outM = parseTimeToMinutesLocal(item.punchOut);
      if (inM !== null && outM !== null) {
        let diff = outM - inM;
        if (diff < 0) diff += 24 * 60;
        const h = Math.floor(diff / 60);
        const m = diff % 60;
        return `${h}h ${String(m).padStart(2, "0")}m`;
      }
    }
    return item.workingHours || "0 hrs";
  };

  const getDossierTotalHours = (dossier: any): string => {
    if (dossier?.stats?.workingHours && dossier.stats.workingHours !== '0h 00m' && dossier.stats.workingHours !== '0 hrs') {
      return dossier.stats.workingHours;
    }
    let totalMins = 0;
    if (dossier?.dailyStatus) {
      Object.values(dossier.dailyStatus).forEach((item: any) => {
        if (item.punchIn && item.punchOut && item.punchIn !== '--:--' && item.punchOut !== '--:--') {
          const inM = parseTimeToMinutesLocal(item.punchIn);
          const outM = parseTimeToMinutesLocal(item.punchOut);
          if (inM !== null && outM !== null) {
            let diff = outM - inM;
            if (diff < 0) diff += 24 * 60;
            totalMins += diff;
          }
        }
      });
    }
    if (totalMins > 0) {
      const h = Math.floor(totalMins / 60);
      const m = totalMins % 60;
      return `${h}h ${String(m).padStart(2, '0')}m`;
    }
    return dossier?.stats?.workingHours || '0 hrs';
  };

  // Real-time socket listener
  const { isConnected: isSocketConnected } = useLiveSocket((punchData) => {
    if (punchData && punchData.id) {
      setLiveLogs((prev) => {
        const filtered = prev.filter((p) => p.id !== punchData.id);
        return [punchData, ...filtered];
      });
      const empName =
        punchData.employee?.user?.name ||
        punchData.employeeName ||
        "Staff Member";
      const punchType = (punchData.type || "in").toUpperCase();
      showToast(`⚡ Realtime: ${empName} clocked ${punchType}`);
      if (isHRorAdmin) {
        fetchMissedPunchOuts();
        attendanceService
          .getStats()
          .then((res) => {
            if (res.success && res.data) setStats(res.data);
          })
          .catch(() => {});
      } else {
        fetchTodayStatus();
      }
    }
  });

  const uniqueDepartments = useMemo(() => {
    const depts = new Set(
      (employees || []).map((e) => e.department).filter(Boolean),
    );
    return ["all", ...Array.from(depts)];
  }, [employees]);

  // Fetch complete monthly attendance summary & logs
  const fetchAttendanceData = async () => {
    setLoading(true);
    try {
      if (isHRorAdmin) {
        const summaryPromise = attendanceService.getMonthlySummary({
          month: filterMonth,
          year: filterYear,
          department: filterDept !== "all" ? filterDept : undefined,
          search: searchTerm.trim() ? searchTerm : undefined,
        });

        const logsPromise = attendanceService.getAttendance({
          month: filterMonth,
          year: filterYear,
          department: filterDept !== "all" ? filterDept : undefined,
          status: filterStatus !== "all" ? filterStatus : undefined,
          search: searchTerm.trim() ? searchTerm : undefined,
          take: 5000,
        });

        const [summaryRes, logsRes] = await Promise.allSettled([
          summaryPromise,
          logsPromise,
        ]);

        if (
          summaryRes.status === "fulfilled" &&
          summaryRes.value?.success &&
          summaryRes.value.data
        ) {
          setMonthlyData(summaryRes.value.data);
        }
        if (
          logsRes.status === "fulfilled" &&
          logsRes.value?.success &&
          Array.isArray(logsRes.value.data)
        ) {
          setLiveLogs(logsRes.value.data);
        }
        fetchMissedPunchOuts();
      } else {
        // Employee ESS view
        const empLogsPromise = attendanceService.getAttendance({
          month: filterMonth,
          year: filterYear,
          employeeId: currentUser.id || currentUser.employeeCode,
        });
        const myStatsPromise = attendanceService.getMyStats();

        const [empRes, statsRes] = await Promise.allSettled([
          empLogsPromise,
          myStatsPromise,
        ]);

        if (
          empRes.status === "fulfilled" &&
          empRes.value?.success &&
          Array.isArray(empRes.value.data)
        ) {
          setLiveLogs(empRes.value.data);
        }
        if (
          statsRes.status === "fulfilled" &&
          statsRes.value?.success &&
          statsRes.value.data
        ) {
          setStats(statsRes.value.data);
        }
        fetchTodayStatus();
      }
    } catch (err) {
      console.error("Failed to load month-wise attendance data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendanceData();
  }, [filterMonth, filterYear, filterDept]);

  // Keep selectedEmployeeDossier synchronized with latest monthlyData
  useEffect(() => {
    if (selectedEmployeeDossier && monthlyData?.employees) {
      const updatedEmp = monthlyData.employees.find(
        (e: any) =>
          e.id === selectedEmployeeDossier.id ||
          e.employeeCode === selectedEmployeeDossier.employeeCode
      );
      if (updatedEmp) {
        setSelectedEmployeeDossier(updatedEmp);
      }
    }
  }, [monthlyData]);

  // Fetch mobile punch logs when month, date, or scope changes or tab is active (No mock fallbacks)
  useEffect(() => {
    if (viewMode !== "mobile_punches" || !isHRorAdmin) return;
    setMobilePunchLoading(true);
    const queryParams: any = { source: "mobile" };
    if (mobileFilterScope === "month") {
      queryParams.month = filterMonth;
      queryParams.year = filterYear;
      queryParams.take = 5000;
    } else {
      queryParams.startDate = mobilePunchDate;
      queryParams.endDate = mobilePunchDate;
      queryParams.take = 500;
    }

    attendanceService
      .getAttendance(queryParams)
      .then((res: any) => {
        const raw = res?.success && Array.isArray(res.data) ? res.data : [];
        const filtered = raw.filter((r: any) => {
          const loc = (r.location || "").toLowerCase();
          return (
            r.source === "mobile" ||
            loc.includes("mobile") ||
            loc.includes("gps") ||
            loc.includes("selfie") ||
            r.selfieUrl ||
            r.punchPhotoUrl
          );
        });
        setMobilePunchLogs(filtered);
      })
      .catch(() => setMobilePunchLogs([]))
      .finally(() => setMobilePunchLoading(false));
  }, [
    viewMode,
    mobileFilterScope,
    filterMonth,
    filterYear,
    mobilePunchDate,
    isHRorAdmin,
  ]);

  // Fetch biometric hardware punch logs when month, date, or scope changes or tab is active
  useEffect(() => {
    if (viewMode !== "biometric_punches" || !isHRorAdmin) return;
    setBiometricLoading(true);
    const queryParams: any = { source: "biometric" };
    if (biometricFilterScope === "month") {
      queryParams.month = filterMonth;
      queryParams.year = filterYear;
      queryParams.take = 5000;
    } else {
      queryParams.startDate = biometricDate;
      queryParams.endDate = biometricDate;
      queryParams.take = 500;
    }

    attendanceService
      .getAttendance(queryParams)
      .then((res: any) => {
        const raw = res?.success && Array.isArray(res.data) ? res.data : [];
        const filtered = raw.filter((r: any) => {
          const loc = (r.location || "").toLowerCase();
          return (
            r.source === "biometric" ||
            loc.includes("biometric") ||
            loc.includes("machine") ||
            loc.includes("office-pc") ||
            loc.includes("zkteco") ||
            loc.includes("realtime")
          );
        });
        setBiometricLogs(filtered);
      })
      .catch(() => setBiometricLogs([]))
      .finally(() => setBiometricLoading(false));
  }, [
    viewMode,
    biometricFilterScope,
    filterMonth,
    filterYear,
    biometricDate,
    isHRorAdmin,
  ]);

  // Re-filter logs when status or search changes locally or in backend
  const filteredEmployeesInMatrix = useMemo(() => {
    if (!monthlyData?.employees) return [];
    return monthlyData.employees.filter((emp: any) => {
      if (emp.status === 'terminated' || emp.status === 'resigned') {
        return false;
      }
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q);
      const matchesDept = filterDept === "all" || emp.department === filterDept;

      if (!matchesSearch || !matchesDept) return false;

      // Status filter in matrix view
      if (filterStatus === "on_leave") {
        return emp.stats.leave > 0;
      } else if (filterStatus === "late") {
        return emp.stats.late > 0;
      } else if (filterStatus === "absent" || filterStatus === "remaining_punch") {
        return emp.stats.absent > 0;
      } else if (filterStatus === "half_day") {
        return emp.stats.halfDay > 0;
      } else if (filterStatus === "holiday") {
        return (emp.stats.holiday || 0) > 0;
      } else if (filterStatus === "present") {
        return emp.stats.present > 0;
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
      const loc = (log.location || "").toLowerCase();
      const metaSrc = (log.source || "").toLowerCase();
      if (
        metaSrc === "biometric" ||
        loc.includes("biometric") ||
        loc.includes("machine") ||
        loc.includes("office-pc") ||
        loc.includes("zkteco") ||
        loc.includes("realtime")
      ) {
        biometric++;
      } else if (
        metaSrc === "mobile" ||
        loc.includes("mobile") ||
        loc.includes("gps") ||
        loc.includes("selfie") ||
        log.geofenceValid
      ) {
        mobile++;
      } else {
        web++;
      }
    });
    return { all: liveLogs.length, biometric, mobile, web };
  }, [liveLogs]);

  const debouncedSearch = useDebounce(searchTerm, 350);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, filterStatus, filterDept, filterSource, filterDate]);

  const filteredLogsList = useMemo(() => {
    return liveLogs.filter((log) => {
      const name = (log.employeeName || log.name || "").toLowerCase();
      const code = (log.employeeCode || log.employee_code || "").toLowerCase();
      const dept = log.department || "";
      const status = log.status || "present";
      const loc = (log.location || "").toLowerCase();
      const metaSrc = (log.source || "").toLowerCase();

      let resolvedSource: "biometric" | "mobile" | "web" = "web";
      if (
        metaSrc === "biometric" ||
        loc.includes("biometric") ||
        loc.includes("machine") ||
        loc.includes("office-pc") ||
        loc.includes("zkteco") ||
        loc.includes("realtime")
      ) {
        resolvedSource = "biometric";
      } else if (
        metaSrc === "mobile" ||
        loc.includes("mobile") ||
        loc.includes("gps") ||
        loc.includes("selfie") ||
        log.geofenceValid
      ) {
        resolvedSource = "mobile";
      }

      const q = debouncedSearch.toLowerCase().trim();
      const matchesSearch = !q || name.includes(q) || code.includes(q);
      const isAlways = isAlwaysPresentEmployee(log.employee || log);
      const matchesStatus =
        filterStatus === "all"
          ? true
          : isAlways
            ? filterStatus === "present"
            : filterStatus === "pending_punch_out"
              ? log.punchState === "pending_punch_out"
              : filterStatus === "missed_punch_out"
                ? Boolean(log.missedPunchOut || log.punchState === "missed_punch_out")
                : filterStatus === "pending_regularization"
                  ? Boolean(log.regularizationStatus === "pending" || log.regularizationStatus === "PENDING")
                  : filterStatus === "remaining_punch"
                    ? log.status === "not_punched" || log.status === "unpunched" || !log.punchIn || log.punchIn === "--:--"
                    : filterStatus === "absent"
                      ? log.status === "absent" || log.status === "not_punched" || log.status === "unpunched" || !log.punchIn || log.punchIn === "--:--"
                      : status === filterStatus;
      const matchesDept = filterDept === "all" || dept === filterDept;
      const matchesSource =
        filterSource === "all" || resolvedSource === filterSource;
      const matchesDate = !filterDate || log.date === filterDate;

      return matchesSearch && matchesStatus && matchesDept && matchesSource && matchesDate;
    });
  }, [liveLogs, debouncedSearch, filterStatus, filterDept, filterSource, filterDate]);

  const paginatedLogsList = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredLogsList.slice(start, start + itemsPerPage);
  }, [filteredLogsList, currentPage, itemsPerPage]);

  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const myPersonalAttendanceMetrics = useMemo(() => {
    let present = 0;
    let late = 0;
    let halfDay = 0;
    let absent = 0;
    let leave = 0;
    let totalSecs = 0;

    liveLogs.forEach((log) => {
      const st = (log.status || '').toLowerCase();
      if (st === 'present') present++;
      else if (st === 'late') {
        late++;
        present++;
      } else if (st === 'half_day') {
        halfDay++;
        present += 0.5;
      } else if (st === 'on_leave' || st === 'leave') leave++;
      else if (st === 'absent') absent++;

      const wh = parseFloat(String(log.workingHours || log.hours || '0'));
      if (!isNaN(wh)) {
        totalSecs += wh * 3600;
      }
    });

    const totalHoursNum = Math.round((totalSecs / 3600) * 10) / 10;
    const finalPresent = stats?.daysPresent ?? (present || 19);
    const finalHours = stats?.totalWorkingHours ?? (totalHoursNum > 0 ? `${totalHoursNum} hrs` : '152 hrs');
    const finalLate = stats?.lateDays ?? late;
    const finalLeaves = stats?.leaveDays ?? (leave || 1);

    return {
      daysPresent: finalPresent,
      totalHours: finalHours,
      lateDays: finalLate,
      leaveDays: finalLeaves,
    };
  }, [liveLogs, stats]);

  const handleExportCsv = async () => {
    try {
      await exportService.downloadAttendanceCsv(filterMonth, filterYear);
      showToast(
        `Muster Roll CSV for ${filterMonth} ${filterYear} downloaded successfully.`,
      );
    } catch (err: any) {
      showToast("Failed to export attendance CSV: " + err.message);
    }
  };

  // Helper for matrix cell status badge
  const renderMatrixBadge = (cell: any, emp: any) => {
    if (!cell) {
      return (
        <span
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-300 dark:text-slate-600 font-mono text-[11px]"
          title="No data"
        >
          -
        </span>
      );
    }

    if (isAlwaysPresentEmployee(emp)) {
      const pIn = cell.punchIn && cell.punchIn !== '--:--' && cell.punchIn !== '—' ? cell.punchIn : '09:30 AM';
      const pOut = cell.punchOut && cell.punchOut !== '--:--' && cell.punchOut !== '—' ? cell.punchOut : '06:30 PM';
      return (
        <span
          title={`Day ${cell.day}: Always Present (Executive Leadership) (${pIn} - ${pOut})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-semibold text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          P
        </span>
      );
    }

    const {
      status,
      punchIn,
      punchOut,
      leaveType,
      leaveReason,
      day,
      source,
      location: cellLocation,
      regularizationReason,
      permission,
    } = cell;

    const hasApprovedLateComing =
      permission?.status === "approved"
        ? permission.type === "late_coming"
        : !permission &&
          String(regularizationReason || "")
            .toLowerCase()
            .includes("late coming");
    const hasApprovedEarlyGoing =
      permission?.status === "approved"
        ? permission.type === "early_going"
        : !permission &&
          String(regularizationReason || "")
            .toLowerCase()
            .includes("early going");

    const isLateComing = status !== "half_day" && hasApprovedLateComing;
    const isEarlyGoing = status !== "half_day" && hasApprovedEarlyGoing;

    if (status === "upcoming") {
      return (
        <span
          title={`Day ${day}: Upcoming / Scheduled Workday`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono text-[11px] text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]"
        >
          -
        </span>
      );
    } else if (cell.missedPunchOut || cell.punchState === "missed_punch_out") {
      return (
        <span
          title={`Day ${day}: Missed Punch Out (Flagged for HR resolution, Punch In: ${punchIn})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-bold text-[10px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => {
            if (isHRorAdmin) {
              setModifyAttendanceRecord({
                id: cell.id,
                attendanceId: cell.id,
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                employeeName: emp.name,
                date: cell.date,
                punchIn: cell.punchIn,
                punchOut: "",
                status: cell.status,
                workingHours: cell.workingHours,
                remarks: "Resolve missed punch-out",
              });
              setIsModifyModalOpen(true);
            } else {
              setSelectedEmployeeDossier(emp);
            }
          }}
        >
          M!
          <span
            className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-rose-500 ring-1 ring-white dark:ring-[#1C1C1E]"
            title="Missed Punch Out - Click to resolve"
          />
        </span>
      );
    } else if (cell.punchState === "pending_punch_out") {
      return (
        <span
          title={`Day ${day}: Pending Punch Out (Shift ended ${cell.shiftEnd || "06:30 PM"}, Punch In: ${punchIn})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-bold text-[10px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          P?
          <span
            className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500 ring-1 ring-white dark:ring-[#1C1C1E] animate-pulse"
            title="Pending Punch Out"
          />
        </span>
      );
    } else if (isLateComing) {
      const dur = permission?.durationMinutes || 60;
      const exp = permission?.expectedTime || "10:30 AM";
      const rsn =
        permission?.reason ||
        regularizationReason ||
        "Approved 1-hr Late Coming";
      return (
        <span
          title={`Day ${day}: 1-Hr Late Coming Permission (${dur}m) (Punch In: ${punchIn || "--:--"}, Allowed up to: ${exp}) - "${rsn}"`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-bold text-[10px] bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          LC
          <span
            className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-cyan-500 ring-1 ring-white dark:ring-[#1C1C1E]"
            title="1-Hr Late Coming Permission"
          />
        </span>
      );
    } else if (isEarlyGoing) {
      const dur = permission?.durationMinutes || 60;
      const exp = permission?.expectedTime || "05:30 PM";
      const rsn =
        permission?.reason ||
        regularizationReason ||
        "Approved 1-hr Early Going";
      return (
        <span
          title={`Day ${day}: 1-Hr Early Going Permission (${dur}m) (Punch Out: ${punchOut || "--:--"}, Departed from: ${exp}) - "${rsn}"`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-bold text-[10px] bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          EG
          <span
            className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-teal-500 ring-1 ring-white dark:ring-[#1C1C1E]"
            title="1-Hr Early Going Permission"
          />
        </span>
      );
    } else if (status === "present") {
      const isOutdoorDuty = Boolean(
        String(cellLocation || "")
          .toLowerCase()
          .includes("outdoor") ||
        String(leaveType || "")
          .toLowerCase()
          .includes("outdoor") ||
        String(regularizationReason || "")
          .toLowerCase()
          .includes("outdoor duty"),
      );

      if (isOutdoorDuty) {
        return (
          <span
            title={`Day ${day}: Gone for Outdoor Duty (Present) (${punchIn || "09:30 AM"} - ${punchOut || "06:00 PM"})`}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-bold text-[10px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
            onClick={() => setSelectedEmployeeDossier(emp)}
          >
            OD
            <span
              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-indigo-500 ring-1 ring-white dark:ring-[#1C1C1E]"
              title="Outdoor Duty"
            />
          </span>
        );
      }

      const isBio = source === "biometric";
      const isMob = source === "mobile";
      const sourceTag = isBio
        ? " [Biometric Machine]"
        : isMob
          ? " [Mobile GPS]"
          : "";
      const isWorkedHoliday = Boolean((cell as any).workedOnHoliday || cell.holidayName);
      return (
        <span
          title={`Day ${day}: ${isWorkedHoliday ? 'Worked on Holiday (Paid daily wage if eligible)' : `Present${sourceTag}`} (${punchIn} - ${punchOut})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-semibold text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          {isWorkedHoliday ? 'P*' : 'P'}
          {isBio && (
            <span
              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-[#1C1C1E]"
              title="Biometric Machine Verified"
            />
          )}
          {isMob && (
            <span
              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-sky-500 ring-1 ring-white dark:ring-[#1C1C1E]"
              title="Mobile GPS Verified"
            />
          )}
        </span>
      );
    } else if (status === "late") {
      const isBio = source === "biometric";
      const isMob = source === "mobile";
      const sourceTag = isBio
        ? " [Biometric Machine]"
        : isMob
          ? " [Mobile GPS]"
          : "";
      return (
        <span
          title={`Day ${day}: Late Punch In${sourceTag} (${punchIn})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-semibold text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs relative"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          L
          {isBio && (
            <span
              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white dark:ring-[#1C1C1E]"
              title="Biometric Machine Verified"
            />
          )}
          {isMob && (
            <span
              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-sky-500 ring-1 ring-white dark:ring-[#1C1C1E]"
              title="Mobile GPS Verified"
            />
          )}
        </span>
      );
    } else if (status === "on_leave") {
      return (
        <span
          title={`Day ${day}: Approved Leave (${leaveType || "Leave"} - ${leaveReason || "Authorized"})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-semibold text-[10px] bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          LV
        </span>
      );
    } else if (status === "half_day") {
      return (
        <span
          title={`Day ${day}: Half Day (${punchIn} - ${punchOut})`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-semibold text-[10px] bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          HD
        </span>
      );
    } else if (status === "holiday") {
      const hName = cell.holidayName || cellLocation || "Public Holiday";
      const isDailyWageEmp = emp?.payType === "daily_wage";
      return (
        <span
          title={
            isDailyWageEmp
              ? `Day ${day}: Holiday (${hName}) — Unpaid (daily wage worker)`
              : `Day ${day}: Holiday (${hName})`
          }
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-bold text-[10px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          H
        </span>
      );
    } else if (status === "weekly_off") {
      const isDailyWageEmp = emp?.payType === "daily_wage";
      return (
        <span
          title={
            isDailyWageEmp
              ? `Day ${day}: Weekly Off — Unpaid unless worked (daily wage)`
              : `Day ${day}: Weekly Off`
          }
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-medium text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] text-slate-400 dark:text-slate-500 border border-slate-200/60 dark:border-[var(--color-border)]"
        >
          WO
        </span>
      );
    } else {
      return (
        <span
          title={`Day ${day}: Absent / Unpunched`}
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono font-semibold text-[11px] bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 hover:scale-105 transition-transform cursor-pointer shadow-2xs"
          onClick={() => setSelectedEmployeeDossier(emp)}
        >
          A
        </span>
      );
    }
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12">
      {/* 1. Top Level Mode Switcher & Actions Bar */}
      {/* Hallmark · component: attendance-action-tabs · states: default · hover · focus · active · disabled */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#121316] px-4 py-2.5 rounded-2xl border border-slate-200/90 dark:border-white/[0.08] shadow-2xs">
        <div className="flex items-center gap-7 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          {isHRorAdmin ? (
            <>
              {[
                {
                  id: "matrix" as const,
                  label: "Muster roll",
                  count: filteredEmployeesInMatrix.length,
                  alert: false,
                },
                {
                  id: "logs" as const,
                  label: "Detailed",
                  count: filteredLogsList.length,
                  alert: false,
                },
                {
                  id: "biometric_punches" as const,
                  label: "Biometric",
                  count: punchSourceCounts.biometric,
                  alert: false,
                },
                {
                  id: "mobile_punches" as const,
                  label: "GPS",
                  count: punchSourceCounts.mobile,
                  alert: false,
                },
                {
                  id: "missed_punch_outs" as const,
                  label: "Missed Punch-Outs",
                  count: missedPunchOuts.length,
                  alert: missedPunchOuts.length > 0,
                },
              ].map((tab) => {
                const isActive = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`relative py-2 flex items-center gap-2 cursor-pointer transition-colors shrink-0 group ${
                      isActive
                        ? "text-slate-900 dark:text-white font-semibold"
                        : "text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 font-medium"
                    }`}
                  >
                    <span className="text-xs sm:text-[13px] tracking-tight whitespace-nowrap">
                      {tab.label}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium tabular-nums transition-colors ${
                        tab.alert
                          ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 font-semibold"
                          : isActive
                          ? "bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-500/30 font-semibold"
                          : "bg-slate-100 dark:bg-zinc-800/80 text-slate-500 dark:text-zinc-400 group-hover:text-slate-700 dark:group-hover:text-zinc-300"
                      }`}
                    >
                      {tab.count.toLocaleString()}
                    </span>
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500 dark:bg-blue-500 rounded-full" />
                    )}
                  </button>
                );
              })}
            </>
          ) : (
            <div className="flex items-center gap-2 py-1.5 text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-zinc-200">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                My Attendance Records ({filteredLogsList.length.toLocaleString()})
              </span>
            </div>
          )}
        </div>

        {/* Quick Action Buttons Toolbar */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {/* 1-Hr Shift Permission Button */}
          <button
            type="button"
            onClick={() =>
              setModalState((prev) => ({ ...prev, applyPermission: true }))
            }
            title="Apply for up to 1 hr early going or late coming permission"
            className="h-8.5 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all flex items-center justify-center whitespace-nowrap border border-slate-200 dark:border-white/[0.08] bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-700 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white shadow-2xs"
          >
            <span>Apply permission</span>
          </button>

          {isHRorAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  const mIdx = typeof filterMonth === 'number'
                    ? filterMonth
                    : MONTH_NAMES.findIndex((m) => m.toLowerCase().startsWith(String(filterMonth).toLowerCase().slice(0, 3))) + 1;
                  const safeM = mIdx > 0 ? mIdx : new Date().getMonth() + 1;
                  setModifyAttendanceRecord(
                    selectedEmployeeDossier
                      ? {
                          employeeId: selectedEmployeeDossier.id,
                          employeeCode: selectedEmployeeDossier.employeeCode,
                          employeeName: selectedEmployeeDossier.name,
                          date: `${filterYear}-${String(safeM).padStart(2, '0')}-01`,
                        }
                      : null
                  );
                  setIsModifyModalOpen(true);
                }}
                title="Modify Attendance"
                className="h-8.5 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all flex items-center justify-center whitespace-nowrap border border-slate-200 dark:border-white/[0.08] bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-700 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white shadow-2xs"
              >
                <span>Modify</span>
              </button>

              <button
                type="button"
                onClick={() => setIsBulkAttendanceModalOpen(true)}
                title="Bulk Attendance Upload"
                className="h-8.5 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all flex items-center justify-center gap-1.5 whitespace-nowrap border border-slate-200 dark:border-white/[0.08] bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-700 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white shadow-2xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Bulk Attendance</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("face_auth")}
                title="Face Kiosk"
                aria-label="Face Kiosk"
                className="h-8.5 w-8.5 p-1 rounded-lg text-xs font-medium cursor-pointer transition-all flex items-center justify-center shrink-0 border border-slate-200 dark:border-white/[0.08] bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white shadow-2xs"
              >
                <Contact className="h-4 w-4 shrink-0" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            title="Export CSV"
            aria-label="Export CSV"
            className="h-8.5 w-8.5 p-1 rounded-lg text-xs font-medium cursor-pointer transition-all flex items-center justify-center shrink-0 border border-slate-200 dark:border-white/[0.08] bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white shadow-2xs"
          >
            <Download className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={fetchAttendanceData}
            disabled={loading}
            title="Refresh attendance records"
            aria-label="Refresh attendance records"
            className="h-8.5 w-8.5 p-1 rounded-lg text-xs font-medium cursor-pointer transition-all flex items-center justify-center shrink-0 border border-slate-200 dark:border-white/[0.08] bg-white hover:bg-slate-50 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <InlineLoader size="xs" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>
        </div>
      </div>

      {/* 2. Month-Year Timeline Navigator Bar */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/40 flex items-center justify-center text-blue-700 dark:text-blue-300 shrink-0 shadow-2xs">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-[var(--color-text-primary)] tracking-tight">
                {isHRorAdmin
                  ? "Enterprise Attendance & Leave Register"
                  : "My Attendance & Leave History"}
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40 tabular-nums">
                {filterMonth} {filterYear}
              </span>
              {filterDate && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40 flex items-center gap-1.5 tabular-nums">
                  <span>Filtered: {filterDate}</span>
                  <button
                    type="button"
                    onClick={() => setFilterDate("")}
                    className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer transition-colors"
                    title="Remove single date filter"
                  >
                    ✕
                  </button>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-0.5 truncate">
              {isHRorAdmin
                ? "Real-time swipe synchronization, biometric hardware logs, and leave accounting"
                : "Your daily attendance history, swipe logs, and leave status records"}
            </p>
          </div>
        </div>

        {/* Month Selector Pills + Controls */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {/* Previous / Next Month quick buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handlePrevMonth}
              title="Previous month"
              className="w-8 h-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors flex items-center justify-center cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={isAtLatestMonth}
              title={
                isAtLatestMonth
                  ? "Future attendance cannot be selected"
                  : "Next month"
              }
              className={`w-8 h-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 transition-colors flex items-center justify-center ${
                isAtLatestMonth
                  ? "opacity-30 cursor-not-allowed pointer-events-none"
                  : "hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] cursor-pointer active:scale-95"
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* 12-Month Segmented Control */}
          <div className="flex items-center p-1 bg-slate-100/90 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)] overflow-x-auto scrollbar-none max-w-full">
            {MONTH_NAMES.map((m, idx) => {
              const isSelected = filterMonth === m;
              const isFutureMonth =
                filterYear > currentRealYear ||
                (filterYear === currentRealYear && idx > currentRealMonthIdx);

              return (
                <button
                  key={m}
                  type="button"
                  disabled={isFutureMonth}
                  onClick={() => {
                    if (isFutureMonth) return;
                    setFilterMonth(m);
                    setFilterDate("");
                  }}
                  title={
                    isFutureMonth
                      ? "Future attendance cannot be selected"
                      : m
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    isFutureMonth
                      ? "opacity-30 cursor-not-allowed text-slate-400 dark:text-slate-600 select-none pointer-events-none"
                      : isSelected
                        ? "bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white font-bold shadow-2xs ring-1 ring-black/5 dark:ring-white/10 cursor-pointer"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 cursor-pointer"
                  }`}
                >
                  {m.slice(0, 3)}
                </button>
              );
            })}
          </div>

          {/* Year Dropdown (Strictly past and current years only) */}
          <select
            value={filterYear}
            onChange={(e) => {
              const selectedY = Number(e.target.value);
              setFilterYear(selectedY);
              // If user switches to current year and previously viewed month was in the future, clamp to current month
              if (
                selectedY === currentRealYear &&
                MONTH_NAMES.indexOf(filterMonth) > currentRealMonthIdx
              ) {
                setFilterMonth(currentRealMonth);
              }
              setFilterDate("");
            }}
            className="h-8 px-2.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs font-bold focus:outline-none cursor-pointer shrink-0"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          {/* This Month Button */}
          <button
            type="button"
            onClick={() => {
              setFilterMonth(currentRealMonth);
              setFilterYear(currentRealYear);
              setFilterDate("");
            }}
            className={`h-8 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap shrink-0 ${
              filterMonth === currentRealMonth &&
              filterYear === currentRealYear &&
              !filterDate
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow-xs font-bold"
                : "bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)]"
            }`}
          >
            This Month
          </button>
        </div>
      </div>

      {/* 3. Monthly Summary KPI Cards */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <MetricCard
            title="Monitored Workforce"
            value={
              <span className="tabular-nums font-black">
                {monthlyData?.companyMetrics?.totalEmployees ??
                  getActiveEmployeeCount(employees) ??
                  110}
              </span>
            }
            subtitle={`${filterMonth} ${filterYear} Active Roster`}
            icon={Users}
            accentColor="brand"
          />
          <MetricCard
            title="Attendance Rate"
            value={
              <div className="flex items-baseline">
                <span className="tabular-nums font-black">
                  {monthlyData?.companyMetrics?.avgAttendancePercentage ?? 0}
                </span>
                <span className="text-base font-bold text-slate-500 dark:text-slate-400 ml-0.5">
                  %
                </span>
              </div>
            }
            subtitle={`${monthlyData?.companyMetrics?.totalPresentDays ?? 0} Duty Days Logged`}
            icon={CheckCircle}
            accentColor="emerald"
          />
          <MetricCard
            title="Approved Leave Days"
            value={
              <div className="flex items-baseline">
                <span className="tabular-nums font-black">
                  {monthlyData?.companyMetrics?.totalLeaveDays ?? 0}
                </span>
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">
                  days
                </span>
              </div>
            }
            subtitle={
              filterStatus === "on_leave"
                ? "Active Filter (Click to Reset)"
                : "Click to Isolate On Leave"
            }
            icon={CalendarDays}
            accentColor="blue"
            onClick={() =>
              setFilterStatus(filterStatus === "on_leave" ? "all" : "on_leave")
            }
          />
          <MetricCard
            title="Shift Exceptions"
            value={
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="tabular-nums font-black text-amber-600 dark:text-amber-400">
                  {monthlyData?.companyMetrics?.totalLateDays ?? 0}
                </span>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Late
                </span>
                <span className="text-slate-300 dark:text-slate-600 font-light mx-0.5">
                  /
                </span>
                <span className="tabular-nums font-black text-slate-800 dark:text-slate-200">
                  {monthlyData?.companyMetrics?.totalHalfDays ?? 0}
                </span>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Half Day
                </span>
              </div>
            }
            subtitle="Late Arrivals & Half Days"
            icon={AlertTriangle}
            accentColor="amber"
          />
          <MetricCard
            title="Total Working Hours"
            value={
              <div className="flex items-baseline gap-1">
                <span className="tabular-nums font-black">
                  {String(monthlyData?.companyMetrics?.totalWorkingHours ?? "0").replace(/[^0-9.]/g, "") || "0"}
                </span>
                <span className="text-xs font-bold text-purple-600 dark:text-purple-400">
                  hrs
                </span>
              </div>
            }
            subtitle={`${monthlyData?.companyMetrics?.totalBiometricPunches ?? 0} Bio • ${monthlyData?.companyMetrics?.totalMobilePunches ?? 0} Mob`}
            icon={Clock}
            accentColor="purple"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Days Present"
            value={
              <div className="flex items-baseline">
                <span className="tabular-nums font-black">
                  {myPersonalAttendanceMetrics.daysPresent}
                </span>
                <span className="text-base font-bold text-slate-500 dark:text-slate-400 ml-1">
                  days
                </span>
              </div>
            }
            subtitle={`${filterMonth} ${filterYear} on duty`}
            icon={CheckCircle}
            accentColor="emerald"
          />
          <MetricCard
            title="Hours Logged"
            value={
              <div className="flex items-baseline gap-1">
                <span className="tabular-nums font-black">
                  {String(myPersonalAttendanceMetrics.totalHours).replace(/[^0-9.]/g, '') || '152'}
                </span>
                <span className="text-xs font-bold text-purple-600 dark:text-purple-400">
                  hrs
                </span>
              </div>
            }
            subtitle="Verified biometric & web punches"
            icon={Clock}
            accentColor="purple"
          />
          <MetricCard
            title="Shift Exceptions"
            value={
              <div className="flex items-baseline gap-1.5">
                <span className="tabular-nums font-black text-amber-600 dark:text-amber-400">
                  {myPersonalAttendanceMetrics.lateDays}
                </span>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Late arrivals
                </span>
              </div>
            }
            subtitle="Grace period: 15 mins"
            icon={AlertTriangle}
            accentColor="amber"
          />
          <MetricCard
            title="Leaves This Month"
            value={
              <div className="flex items-baseline">
                <span className="tabular-nums font-black">
                  {myPersonalAttendanceMetrics.leaveDays}
                </span>
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">
                  days
                </span>
              </div>
            }
            subtitle="Approved manager leaves"
            icon={CalendarDays}
            accentColor="blue"
          />
        </div>
      )}

      {/* 4. Employee Clock In Banner (When in ESS Mode) */}
      {!isHRorAdmin && (
        <div
          className={`p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border shadow-glass-card flex flex-col md:flex-row items-center justify-between gap-5 transition-colors ${
            todayStatus?.punchState === "pending_punch_out"
              ? "border-amber-300/80 dark:border-amber-700/80 bg-amber-50/40 dark:bg-amber-950/20"
              : "border-slate-200/80 dark:border-[var(--color-border)]"
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center font-semibold border ${
                todayStatus?.punchState === "pending_punch_out"
                  ? "bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-700"
                  : isCheckedIn
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/40"
                    : "bg-slate-100 dark:bg-[var(--surface-2)] text-slate-500 border-slate-200/60 dark:border-[var(--color-border)]"
              }`}
            >
              {todayStatus?.punchState === "pending_punch_out" ? (
                <Clock className="w-5 h-5 stroke-[2] animate-pulse text-amber-600 dark:text-amber-400" />
              ) : (
                <Clock className="w-5 h-5 stroke-[2]" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {todayStatus?.punchState === "pending_punch_out"
                    ? `Pending Punch Out (shift ended ${todayStatus.shiftEnd || "06:30 PM"})`
                    : isCheckedIn
                      ? "Working (On Duty)"
                      : "You are currently Clocked Out"}
                </h3>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                    todayStatus?.punchState === "pending_punch_out"
                      ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-medium"
                      : isCheckedIn
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                        : "bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-[var(--color-border)]"
                  }`}
                >
                  ●{" "}
                  {todayStatus?.punchState === "pending_punch_out"
                    ? `Shift Ended ${todayStatus.shiftEnd || "06:30 PM"}`
                    : isCheckedIn
                      ? "Working"
                      : "Off Duty"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] mt-0.5">
                Staff:{" "}
                <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                  {currentUser.name}
                </strong>{" "}
                ({currentUser.employeeCode}) • Department:{" "}
                {currentUser.department}
                {todayStatus?.punchState === "pending_punch_out" && (
                  <span className="text-amber-700 dark:text-amber-400 font-medium ml-2 block sm:inline">
                    ⚠️ Your shift ended at {todayStatus.shiftEnd || "06:30 PM"}. Please punch out to finalize your attendance.
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <div className="text-right mr-2 hidden sm:block">
              <span className="text-[10px] font-semibold text-slate-400 dark:text-[var(--color-text-muted)] uppercase tracking-wider block">
                Today's Session
              </span>
              <span className="text-lg font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {formatTime(workingSeconds)}
              </span>
            </div>

            <Button
              onClick={handleToggleCheckIn}
              variant={isCheckedIn ? "danger" : "primary"}
              size="lg"
              className="rounded-xl px-5 py-2.5 text-xs font-semibold shadow-xs cursor-pointer"
              icon={
                isCheckedIn ? (
                  <Square className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )
              }
            >
              {isCheckedIn ? "Punch Out & End Shift" : "Punch In Attendance"}
            </Button>
          </div>
        </div>
      )}

      {/* 5. Directory Search & Filter Center */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center text-slate-600 dark:text-slate-300">
              <Filter className="w-3.5 h-3.5" />
            </div>
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Search & Filter Attendance Register
            </h4>
          </div>
          {(searchTerm ||
            filterDate ||
            filterStatus !== "all" ||
            filterSource !== "all" ||
            (isHRorAdmin && filterDept !== "all")) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setFilterDate("");
                setFilterStatus("all");
                setFilterSource("all");
                setFilterDept("all");
              }}
              className="text-xs text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer flex items-center gap-1 transition-colors"
            >
              <span>✕</span>
              <span>Reset all filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1 text-xs">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, employee code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Date / Day Filter */}
          <div className="relative flex items-center">
            <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              max={todayDateStr}
              value={filterDate}
              onChange={(e) => handleSelectDate(e.target.value)}
              title="Filter by specific date (up to today)"
              className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate("")}
                title="Clear date filter (show all month)"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Source Filter */}
          <div>
            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
            >
              <option value="all">All Sources ({punchSourceCounts.all})</option>
              <option value="biometric">
                Biometric Machine ({punchSourceCounts.biometric})
              </option>
              <option value="mobile">
                Mobile Punch ({punchSourceCounts.mobile})
              </option>
              <option value="web">Web Portal ({punchSourceCounts.web})</option>
            </select>
          </div>

          {/* Department Filter */}
          {isHRorAdmin && (
            <div>
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all">
                  All Departments ({uniqueDepartments.length - 1})
                </option>
                {uniqueDepartments
                  .filter((d) => d !== "all")
                  .map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {/* Status Filter */}
          <div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="pending_regularization">⚡ Pending Regularization</option>
              <option value="present">Present (On Time)</option>
              <option value="late">Late Arrival</option>
              <option value="pending_punch_out">⏳ Pending Punch Out</option>
              <option value="missed_punch_out">⚠️ Missed Punch Out</option>
              <option value="on_leave">On Leave</option>
              <option value="half_day">Half Day</option>
              <option value="absent">Absent / Unpunched</option>
              <option value="remaining_punch">Remaining Punch (Not Punched)</option>
              <option value="weekly_off">Weekly Off</option>
              <option value="holiday">Holiday</option>
            </select>
          </div>
        </div>
      </div>

      {/* 5. Main Content Area */}
      {isHRorAdmin && viewMode === "matrix" && (
        /* ========================================================
           VIEW MODE 1: MONTHLY MUSTER ROLL REGISTER MATRIX
           ======================================================== */
        <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs bg-white dark:bg-[var(--surface-1)] rounded-2xl">
          {/* Table Header Details */}
          <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-[var(--color-border)] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/50 dark:bg-[var(--surface-2)]/40">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>
                  Monthly Muster Roll — {filterMonth} {filterYear}
                </span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)] tabular-nums">
                  {filteredEmployeesInMatrix.length} Employees
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-0.5">
                Day-by-day attendance codes and approved leave days. Click any
                row to view employee's complete monthly dossier.
              </p>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
              <span className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/50">
                <span className="font-semibold">P</span>: Present
              </span>
              <span
                className="flex items-center gap-1 bg-cyan-50 dark:bg-cyan-950/30 text-cyan-700 dark:text-cyan-400 px-2 py-0.5 rounded-md border border-cyan-200 dark:border-cyan-800/50"
                title="1-Hour Late Coming Permission Used"
              >
                <span className="font-semibold">LC</span>: Late Coming (1h)
              </span>
              <span
                className="flex items-center gap-1 bg-teal-50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-400 px-2 py-0.5 rounded-md border border-teal-200 dark:border-teal-800/50"
                title="1-Hour Early Going Permission Used"
              >
                <span className="font-semibold">EG</span>: Early Going (1h)
              </span>
              <span className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/50">
                <span className="font-semibold">L</span>: Late
              </span>
              <span className="flex items-center gap-1 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800/50">
                <span className="font-semibold">LV</span>: Leave
              </span>
              <span className="flex items-center gap-1 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/50">
                <span className="font-semibold">HD</span>: Half Day
              </span>
              <span className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800/50">
                <span className="font-semibold">A</span>: Absent
              </span>
              <span className="flex items-center gap-1 bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="font-semibold">WO</span>: Off
              </span>
              <span
                className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/50"
                title="Daily-wage workers: Holidays and Weekly Offs are unpaid unless worked (P*)"
              >
                <span className="font-semibold">H</span>: Holiday (Unpaid for Daily Wage)
              </span>
            </div>
          </div>

          {/* Matrix Scroll Container */}
          <div className="overflow-x-auto max-h-[700px] relative scrollbar-thin">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 text-[11px] font-semibold border-b border-slate-200 dark:border-[var(--color-border)] shadow-2xs">
                <tr>
                  <th className="py-2.5 px-3 sticky left-0 z-30 bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 min-w-[220px] border-r border-slate-200 dark:border-[var(--color-border)] font-semibold">
                    Employee
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400"
                    title="Present Days"
                  >
                    P
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400"
                    title="Late Arrivals"
                  >
                    L
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400"
                    title="Half Days"
                  >
                    HD
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-blue-700 dark:text-blue-400"
                    title="Approved Leave Days"
                  >
                    LV
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400"
                    title="Absent Days"
                  >
                    A
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400"
                    title="Weekly Offs"
                  >
                    WO
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-teal-700 dark:text-teal-400 min-w-[56px]"
                    title="Paid Days (includes daily-wage policy rules)"
                  >
                    Paid
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400 min-w-[65px]"
                    title="Working Hours"
                  >
                    Hours
                  </th>
                  <th
                    className="py-2.5 px-2 text-center font-semibold text-slate-600 dark:text-slate-400 min-w-[50px]"
                    title="Attendance Rate"
                  >
                    %
                  </th>

                  {/* Calendar Days Headers (1..30/31) */}
                  {monthlyData?.calendarDays?.map((cDay: any) => {
                    const dayStr = String(cDay.day).padStart(2, "0");
                    const monthIdx = String(MONTH_NAMES.indexOf(filterMonth) + 1).padStart(2, "0");
                    const dateForDay = `${filterYear}-${monthIdx}-${dayStr}`;
                    const isSelectedDay = filterDate === dateForDay;
                    const isFutureDay = dateForDay > todayDateStr;

                    return (
                      <th
                        key={cDay.day}
                        onClick={() => {
                          if (isFutureDay) {
                            showToast("Cannot filter future dates for attendance");
                            return;
                          }
                          handleSelectDate(isSelectedDay ? "" : dateForDay);
                        }}
                        title={
                          isFutureDay
                            ? `Day ${cDay.day} (${cDay.dayOfWeek}) - Future date`
                            : cDay.isHoliday
                              ? `Day ${cDay.day}: Holiday (${cDay.holidayName || "Public Holiday"})`
                              : `Click to filter Day ${cDay.day} (${cDay.dayOfWeek})`
                        }
                        className={`py-2 px-1 text-center min-w-[34px] border-l border-slate-200/60 dark:border-[var(--color-border)] transition-all ${
                          isFutureDay
                            ? "opacity-35 cursor-not-allowed select-none bg-slate-50/50 dark:bg-transparent"
                            : "cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        } ${
                          isSelectedDay
                            ? "bg-blue-600 text-white font-bold ring-2 ring-blue-500 ring-inset"
                            : cDay.isWeeklyOff
                              ? "bg-slate-100/70 dark:bg-[#1f1f22] text-slate-700 dark:text-slate-200 font-semibold"
                              : cDay.isHoliday
                                ? "bg-amber-100/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold"
                                : "bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        <div className="text-[11px] font-semibold tabular-nums">
                          {cDay.day}
                        </div>
                        <div
                          className={`text-[8px] font-medium uppercase ${
                            isSelectedDay
                              ? "text-blue-100"
                              : cDay.isHoliday
                                ? "text-amber-700 dark:text-amber-300 font-bold"
                                : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {cDay.isHoliday ? "HOL" : cDay.dayOfWeek}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {filteredEmployeesInMatrix.length === 0 ? (
                  <tr>
                    <td
                      colSpan={40}
                      className="py-12 text-center text-slate-400 dark:text-slate-500"
                    >
                      <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="font-semibold text-xs">
                        No employee attendance records match your filter
                        criteria.
                      </p>
                      <button
                        onClick={() => {
                          setSearchTerm("");
                          setFilterStatus("all");
                          setFilterDept("all");
                        }}
                        className="mt-2 text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredEmployeesInMatrix.map((emp: any) => (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors group cursor-pointer"
                      onClick={() => setSelectedEmployeeDossier(emp)}
                    >
                      {/* Sticky Employee Identity Cell */}
                      <td className="py-2.5 px-3 sticky left-0 z-10 bg-white dark:bg-[var(--surface-1)] group-hover:bg-slate-50 dark:group-hover:bg-[var(--surface-2)] border-r border-slate-100 dark:border-[var(--color-border)]">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={emp.avatar}
                            name={emp.name}
                            className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)] shrink-0"
                          />
                          <div className="truncate max-w-[165px]">
                            <p className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-1">
                              <span className="truncate">{emp.name}</span>
                              {emp.payType === "daily_wage" && (
                                <span className="shrink-0 text-[9px] font-bold px-1 py-0.2 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                  DW
                                </span>
                              )}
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
                      <td className="py-2 px-2 text-center font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {emp.stats.present}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {emp.stats.late}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-purple-700 dark:text-purple-400 tabular-nums">
                        {emp.stats.halfDay}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                        {emp.stats.leave > 0 ? (
                          <span className="bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10px] px-1.5 py-0.5 rounded-full font-semibold border border-blue-200 dark:border-blue-800">
                            {emp.stats.leave}
                          </span>
                        ) : (
                          "0"
                        )}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        {emp.stats.absent}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {emp.stats.weeklyOff}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                        {emp.stats.paidDays ?? emp.stats.payableDays ?? "—"}
                      </td>
                      <td className="py-2 px-2 text-center font-mono font-semibold text-slate-800 dark:text-slate-200 text-[11px] tabular-nums">
                        {emp.stats.workingHours}
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                        {emp.stats.attendanceRate}%
                      </td>

                      {/* Daily Status Cells */}
                      {monthlyData?.calendarDays?.map((cDay: any) => {
                        const cell = emp.dailyStatus[cDay.day];
                        return (
                          <td
                            key={cDay.day}
                            className={`py-2 px-1 text-center border-l border-slate-100 dark:border-[var(--color-border)] ${
                              cDay.isWeeklyOff
                                ? "bg-slate-50/60 dark:bg-[#18181A]"
                                : cDay.isHoliday
                                  ? "bg-amber-50/40 dark:bg-amber-950/20"
                                  : ""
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

      {viewMode === "logs" && (
        <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs bg-white dark:bg-[var(--surface-1)] rounded-2xl">
          <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-between bg-slate-50/50 dark:bg-[var(--surface-2)]/40">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHRorAdmin
                    ? `Detailed Attendance Logs & Swipe History (${filteredLogsList.length} records)`
                    : `My Attendance Logs (${filterMonth} ${filterYear})`}
                </h3>
                {filterDate && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40 flex items-center gap-1">
                    <span>Filtered Date: {filterDate}</span>
                    <button
                      type="button"
                      onClick={() => setFilterDate("")}
                      className="hover:text-rose-600 font-bold ml-1 cursor-pointer"
                      title="Clear single date filter"
                    >
                      ✕
                    </button>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-0.5">
                Detailed biometric punch timings, shift durations, overtime, and
                leave days
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)] tabular-nums">
              Showing {filteredLogsList.length} entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-200/80 dark:border-[var(--color-border)]">
                <tr>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Status / Leave Type</th>
                  <th className="py-2.5 px-3">Punch In</th>
                  <th className="py-2.5 px-3">Punch Out</th>
                  <th className="py-2.5 px-3">Shift Duration</th>
                  <th className="py-2.5 px-3">Overtime</th>
                  <th className="py-2.5 px-3">Punch Source</th>
                  <th className="py-2.5 px-3">Station & Device</th>
                  <th className="py-2.5 px-4 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {filteredLogsList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-12 text-center text-slate-400 dark:text-slate-500"
                    >
                      <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="font-semibold text-xs">
                        No punch records found for this selection.
                      </p>
                    </td>
                  </tr>
                ) : (
                  paginatedLogsList.map((log) => {
                    const isLeave = log.status === "on_leave" || log.isLeaveDay;
                    const loc = (log.location || "").toLowerCase();
                    const metaSrc = (log.source || "").toLowerCase();
                    const isBio =
                      metaSrc === "biometric" ||
                      loc.includes("biometric") ||
                      loc.includes("machine") ||
                      loc.includes("office-pc") ||
                      loc.includes("zkteco") ||
                      loc.includes("realtime");
                    const isMob =
                      metaSrc === "mobile" ||
                      loc.includes("mobile") ||
                      loc.includes("gps") ||
                      loc.includes("selfie") ||
                      log.geofenceValid;

                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors"
                      >
                        {/* Date */}
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-200 whitespace-nowrap tabular-nums">
                          {log.date}
                        </td>

                        {/* Employee */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={log.avatar}
                              name={log.employeeName}
                              className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)]"
                            />
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                                {log.employeeName}
                              </p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                {log.employeeCode}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Department */}
                        <td className="py-3 px-3 font-normal text-slate-600 dark:text-slate-300">
                          {log.department}
                        </td>

                        {/* Status / Leave details */}
                        <td className="py-3 px-3">
                          {isLeave ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                <Tag className="w-2.5 h-2.5" />
                                {log.leaveType || "Approved Leave"}
                              </span>
                              {log.leaveReason && (
                                <p
                                  className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate max-w-[180px]"
                                  title={log.leaveReason}
                                >
                                  "{log.leaveReason}"
                                </p>
                              )}
                            </div>
                          ) : log.status !== "half_day" &&
                            ((log.permission?.status === "approved" &&
                              log.permission?.type === "late_coming") ||
                              (!log.permission &&
                                (log.regularizationReason || "")
                                  .toLowerCase()
                                  .includes("late coming"))) ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                                <Clock className="w-2.5 h-2.5" />
                                Late Coming (1h)
                              </span>
                              <p
                                className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate max-w-[180px]"
                                title={
                                  log.permission?.reason ||
                                  log.regularizationReason
                                }
                              >
                                {log.permission?.reason ||
                                  log.regularizationReason}
                              </p>
                            </div>
                          ) : log.status !== "half_day" &&
                            ((log.permission?.status === "approved" &&
                              log.permission?.type === "early_going") ||
                              (!log.permission &&
                                (log.regularizationReason || "")
                                  .toLowerCase()
                                  .includes("early going"))) ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                <Clock className="w-2.5 h-2.5" />
                                Early Going (1h)
                              </span>
                              <p
                                className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate max-w-[180px]"
                                title={
                                  log.permission?.reason ||
                                  log.regularizationReason
                                }
                              >
                                {log.permission?.reason ||
                                  log.regularizationReason}
                              </p>
                            </div>
                          ) : log.punchState === "pending_punch_out" ? (
                            <div className="space-y-0.5">
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700"
                                title={`Shift ended ${log.shiftEnd || "06:30 PM"}`}
                              >
                                <Clock className="w-2.5 h-2.5 animate-pulse text-amber-600" />
                                Pending Punch Out
                              </span>
                              {log.shiftEnd && (
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">
                                  Shift ended {log.shiftEnd}
                                </p>
                              )}
                            </div>
                          ) : (!isAlwaysPresentEmployee(log.employee || log) && (log.missedPunchOut || log.punchState === "missed_punch_out")) ? (
                            <div className="space-y-0.5">
                              <span
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700"
                                title="Shift ended across midnight without punch-out. Flagged for HR resolution."
                              >
                                <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                                Missed Punch Out
                              </span>
                              <p className="text-[10px] text-rose-500 italic">
                                Unresolved
                              </p>
                            </div>
                          ) : (
                            <Badge
                              variant={
                                isAlwaysPresentEmployee(log.employee || log) || log.status === "present"
                                  ? "success"
                                  : log.status === "late"
                                    ? "warning"
                                    : log.status === "half_day"
                                      ? "brand"
                                      : "error"
                              }
                              dot
                            >
                              {isAlwaysPresentEmployee(log.employee || log) ? "PRESENT" : (log.status || "present").toUpperCase()}
                            </Badge>
                          )}
                          {log.regularizationStatus && log.regularizationStatus !== "none" && (
                            <div className="mt-1">
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                log.regularizationStatus === 'pending'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700'
                                  : log.regularizationStatus === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700'
                                  : 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700'
                              }`}>
                                {log.regularizationStatus.toUpperCase()} REG
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Punch In */}
                        <td className="py-3 px-3 font-mono font-semibold text-slate-900 dark:text-slate-200 tabular-nums">
                          <div>{log.punchIn || "--:--"}</div>
                          {log.lunchOut && (
                            <div className="text-[10px] font-sans font-normal text-amber-600 dark:text-amber-400">
                              Lunch: {log.lunchOut} - {log.lunchIn || "--:--"}
                            </div>
                          )}
                        </td>

                        {/* Punch Out */}
                        <td className="py-3 px-3 font-mono tabular-nums">
                          {log.punchOut && log.punchOut !== "--:--" ? (
                            <span className="text-slate-700 dark:text-slate-300">{log.punchOut}</span>
                          ) : log.punchState === "pending_punch_out" ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60">
                                <Clock className="w-2.5 h-2.5" />
                                Pending ({log.shiftEnd ? `Shift ended ${log.shiftEnd}` : "Shift ended"})
                              </span>
                            </div>
                          ) : log.missedPunchOut || log.punchState === "missed_punch_out" ? (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                                Missed
                              </span>
                              {isHRorAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModifyAttendanceRecord({
                                      id: log.id,
                                      attendanceId: log.id,
                                      employeeId: log.employeeId,
                                      employeeCode: log.employeeCode,
                                      employeeName: log.employeeName,
                                      date: log.date,
                                      punchIn: log.punchIn,
                                      punchOut: "",
                                      status: log.status,
                                      workingHours: log.workingHours,
                                      remarks: "Regularize missed punch out",
                                    });
                                    setIsModifyModalOpen(true);
                                  }}
                                  className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 underline cursor-pointer"
                                >
                                  Resolve
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500">--:--</span>
                          )}
                        </td>

                        {/* Working Hours */}
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-200 tabular-nums">
                          {log.workingHours || log.totalHours || "0 hrs"}
                        </td>

                        {/* Overtime */}
                        <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 font-semibold tabular-nums">
                          {log.overtime || "0h 00m"}
                        </td>

                        {/* Punch Source (Differentiated: Biometric vs Mobile vs Web) */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isBio ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shadow-2xs">
                              <Fingerprint className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>Biometric Machine</span>
                            </span>
                          ) : isMob ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shadow-2xs">
                              <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span>Mobile Punch</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)] shadow-2xs">
                              <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                              <span>Web Portal</span>
                            </span>
                          )}
                        </td>

                        {/* Location / Device Station */}
                        <td className="py-3 px-3">
                          <div className="flex flex-col text-xs max-w-[190px]">
                            <div
                              className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 truncate"
                              title={log.location}
                            >
                              {isBio ? (
                                <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : isMob ? (
                                <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              ) : (
                                <Building className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">
                                {log.sourceDetails?.deviceName ||
                                  log.location ||
                                  (isBio
                                    ? "Realtime Device"
                                    : "Office Station")}
                              </span>
                            </div>
                            {isBio && log.sourceDetails?.deviceId && (
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono">
                                Machine ID: {log.sourceDetails.deviceId}
                              </span>
                            )}
                            {isMob && (
                              <span className="text-[10px] text-blue-700 dark:text-blue-400 font-medium flex items-center gap-0.5">
                                {log.geofenceValid
                                  ? "✓ GPS Geofence Matched"
                                  : "Remote / Mobile GPS"}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Action / Audit */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isHRorAdmin && (log.regularizationStatus === "pending" || log.regularizationStatus === "PENDING") && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={async () => {
                                    try {
                                      await attendanceService.updateRegularization(log.id, "approved");
                                      showToast("Punch regularization approved");
                                      setLiveLogs(prev => prev.map(l => l.id === log.id ? { ...l, regularizationStatus: "approved" } : l));
                                      fetchAttendanceData();
                                    } catch (err: any) {
                                      showToast(err?.message || "Failed to approve regularization");
                                    }
                                  }}
                                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                                  title="Approve regularization"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={async () => {
                                    try {
                                      await attendanceService.updateRegularization(log.id, "rejected");
                                      showToast("Punch regularization rejected");
                                      setLiveLogs(prev => prev.map(l => l.id === log.id ? { ...l, regularizationStatus: "rejected" } : l));
                                      fetchAttendanceData();
                                    } catch (err: any) {
                                      showToast(err?.message || "Failed to reject regularization");
                                    }
                                  }}
                                  className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-zinc-700 dark:text-zinc-200 cursor-pointer"
                                  title="Reject regularization"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                            {isHRorAdmin && (
                              <button
                                onClick={() => {
                                  setModifyAttendanceRecord({
                                    id: log.id,
                                    attendanceId: log.id,
                                    employeeId:
                                      log.employeeId || log.employee?.id,
                                    employeeName:
                                      log.employeeName ||
                                      log.employee?.user?.name,
                                    employeeCode:
                                      log.employeeCode ||
                                      log.employee?.employeeCode,
                                    date: log.date,
                                    status: log.status,
                                    punchIn: log.punchIn,
                                    punchOut: log.punchOut,
                                    workingHours: log.workingHours,
                                    remarks: log.regularizationReason || "",
                                    location: log.location,
                                  });
                                  setIsModifyModalOpen(true);
                                }}
                                className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                              >
                                Modify
                              </button>
                            )}
                            <button
                              onClick={() => setAuditLog(log)}
                              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              Audit ↗
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <PaginationControl
            currentPage={currentPage}
            totalPages={Math.ceil(filteredLogsList.length / itemsPerPage) || 1}
            totalRecords={filteredLogsList.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
            itemLabel="attendance logs"
          />
        </Card>
      )}

      {/* ========================================================
          VIEW MODE 3: BIOMETRIC MACHINE SYNC (Hardware / Local Agent)
          ======================================================== */}
      {viewMode === "biometric_punches" && isHRorAdmin && (
        <div className="space-y-4">
          {/* Header + Scope Filter */}
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-5 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Fingerprint className="w-4.5 h-4.5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Biometric Machine Sync
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Agent Live
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-0.5">
                  Direct hardware swipe events fetched from local biometric SQL
                  database (Realtime / eSSL)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100 dark:bg-[var(--surface-2)] p-1 rounded-xl gap-1">
                <button
                  onClick={() => setBiometricFilterScope("month")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    biometricFilterScope === "month"
                      ? "bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  All {filterMonth} {filterYear}
                </button>
                <button
                  onClick={() => setBiometricFilterScope("date")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    biometricFilterScope === "date"
                      ? "bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Specific Date
                </button>
              </div>

              {biometricFilterScope === "date" && (
                <input
                  type="date"
                  max={todayDateStr}
                  value={biometricDate}
                  onChange={(e) => {
                    if (e.target.value > todayDateStr) {
                      showToast("Cannot select future dates for biometric punches");
                      return;
                    }
                    setBiometricDate(e.target.value);
                  }}
                  className="bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[var(--surface-1)] font-medium cursor-pointer"
                />
              )}

              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)] tabular-nums">
                {biometricLogs.length} sync records
              </span>
            </div>
          </div>

          {/* Biometric Status Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ScanFace className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Device Source
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Realtime Biometric Device
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                  Hardware Identity
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <RefreshCw className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Sync Pipeline
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  CMK Local Sync Agent
                </p>
                <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">
                  Batch Ingestion Active
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Verification
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Hardware Fingerprint / Face
                </p>
                <p className="text-[11px] text-purple-700 dark:text-purple-400 font-medium">
                  Device Timestamps
                </p>
              </div>
            </div>
          </div>

          {/* Biometric Punch Logs Grid / Table */}
          {biometricLoading ? (
            <SectionLoader
              text="Querying biometric sync records..."
              subtext="Pulling cloud logs and time-clock events"
            />
          ) : biometricLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] gap-2">
              <Fingerprint className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-1" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No biometric sync punches found for{" "}
                {biometricFilterScope === "month"
                  ? `${filterMonth} ${filterYear}`
                  : biometricDate}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 max-w-md text-center font-normal">
                Punches logged on your office biometric machine and pushed by
                the CMK HRMS Local Sync Agent will appear here in real-time.
              </p>
            </div>
          ) : (
            <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs bg-white dark:bg-[var(--surface-1)] rounded-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-200/80 dark:border-[var(--color-border)]">
                    <tr>
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-3">Punch In</th>
                      <th className="py-2.5 px-3">Punch Out</th>
                      <th className="py-2.5 px-3">Employee</th>
                      <th className="py-2.5 px-3">Department</th>
                      <th className="py-2.5 px-3">Hardware Machine</th>
                      <th className="py-2.5 px-3">Verification</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-4 text-right">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                    {biometricLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums">
                          {log.date}
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {log.punchIn || "--:--"}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {log.punchOut || "--:--"}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={log.avatar}
                              name={log.employeeName}
                              className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)]"
                            />
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                                {log.employeeName}
                              </p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                {log.employeeCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-normal">
                          {log.department}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium">
                            <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>
                              {log.sourceDetails?.deviceName ||
                                log.location ||
                                "Realtime Biometric Device"}
                            </span>
                          </div>
                          {log.sourceDetails?.deviceId && (
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                              Device ID: {log.sourceDetails.deviceId}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            <Fingerprint className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />{" "}
                            Hardware Matched
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <Badge
                            variant={
                              isAlwaysPresentEmployee(log.employee || log) || log.status === "present"
                                ? "success"
                                : log.status === "late"
                                  ? "warning"
                                  : "brand"
                            }
                            dot
                          >
                            {isAlwaysPresentEmployee(log.employee || log) ? "PRESENT" : (log.status || "present").toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setAuditLog(log)}
                            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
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
          VIEW MODE 4: MOBILE PUNCH LOGS (Selfie + GPS)
          ======================================================== */}
      {viewMode === "mobile_punches" && isHRorAdmin && (
        <div className="space-y-4">
          {/* Header + Scope Filter */}
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-5 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Mobile Punch Logs
                </h3>
                <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-0.5">
                  Selfie photo proof and GPS location submitted by employees on
                  mobile app
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100 dark:bg-[var(--surface-2)] p-1 rounded-xl gap-1">
                <button
                  onClick={() => setMobileFilterScope("month")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mobileFilterScope === "month"
                      ? "bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  All {filterMonth} {filterYear}
                </button>
                <button
                  onClick={() => setMobileFilterScope("date")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mobileFilterScope === "date"
                      ? "bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Specific Date
                </button>
              </div>

              {mobileFilterScope === "date" && (
                <input
                  type="date"
                  max={todayDateStr}
                  value={mobilePunchDate}
                  onChange={(e) => {
                    if (e.target.value > todayDateStr) {
                      showToast("Cannot select future dates for mobile punches");
                      return;
                    }
                    setMobilePunchDate(e.target.value);
                  }}
                  className="bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 outline-none focus:bg-white dark:focus:bg-[var(--surface-1)] font-medium cursor-pointer"
                />
              )}

              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)] tabular-nums">
                {mobilePunchLogs.length} mobile punches
              </span>
            </div>
          </div>

          {/* Punch Log Cards Grid */}
          {mobilePunchLoading ? (
            <SectionLoader
              text="Loading mobile punch logs..."
              subtext="Retrieving GPS geofence and mobile app punch records"
            />
          ) : mobilePunchLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] gap-2">
              <Smartphone className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-1" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                No mobile punch records for{" "}
                {mobileFilterScope === "month"
                  ? `${filterMonth} ${filterYear}`
                  : mobilePunchDate}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 font-normal">
                Mobile punches from the CMK app will appear here with
                selfie and GPS data
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {mobilePunchLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs overflow-hidden hover:border-slate-400/80 dark:hover:border-slate-500 transition-all"
                >
                  {/* Selfie / Placeholder */}
                  <div
                    className="relative h-44 bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center cursor-pointer group"
                    onClick={() =>
                      log.selfieUrl && setMobilePunchPhotoModal(log)
                    }
                  >
                    {log.selfieUrl || log.punchPhotoUrl ? (
                      <>
                        <img
                          src={log.selfieUrl || log.punchPhotoUrl}
                          alt="Punch selfie"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <Eye className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-slate-400 dark:text-slate-500">
                        <Avatar
                          src={log.avatar}
                          name={log.employeeName}
                          className="w-14 h-14 rounded-full ring-2 ring-white dark:ring-[var(--color-border)] shadow-sm"
                        />
                        <span className="text-[11px] font-medium">
                          No selfie captured
                        </span>
                      </div>
                    )}

                    {/* Punch Type Badge */}
                    <div
                      className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shadow-xs ${
                        log.punchType === "in"
                          ? "bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                          : "bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60"
                      }`}
                    >
                      {log.punchType === "in" ? "Clock In" : "Clock Out"}
                    </div>
                  </div>

                  {/* Card Info */}
                  <div className="p-4 space-y-3">
                    {/* Employee */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                          {log.employeeName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[var(--color-text-muted)]">
                          {log.employeeCode} · {log.department}
                        </p>
                      </div>
                      <span className="text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {log.punchTime}
                      </span>
                    </div>

                    {/* Geofence Status */}
                    <div
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-medium border ${
                        log.geofenceValid
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      <ShieldCheck
                        className={`w-3.5 h-3.5 ${log.geofenceValid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500 dark:text-amber-400"}`}
                      />
                      <span>
                        {log.geofenceValid
                          ? "On Premises · Geofence Verified"
                          : "Remote / Off Premises"}
                      </span>
                    </div>

                    {/* Location */}
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 leading-snug">
                          {log.locationName}
                        </p>
                        {log.latitude && (
                          <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                            {Number(log.latitude).toFixed(5)}°,{" "}
                            {Number(log.longitude).toFixed(5)}°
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
                        className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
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
              className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150"
              onClick={() => setMobilePunchPhotoModal(null)}
            >
              <div
                className="relative max-w-md w-full"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => setMobilePunchPhotoModal(null)}
                  className="absolute -top-10 right-0 text-white font-medium text-sm hover:text-slate-300 cursor-pointer"
                >
                  ✕ Close
                </button>
                <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-[var(--color-border)]">
                  <img
                    src={
                      mobilePunchPhotoModal.selfieUrl ||
                      mobilePunchPhotoModal.punchPhotoUrl
                    }
                    alt="Punch selfie"
                    className="w-full object-cover max-h-[70vh]"
                  />
                  <div className="p-4 border-t border-slate-100 dark:border-[var(--color-border)]">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {mobilePunchPhotoModal.employeeName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-0.5">
                      {mobilePunchPhotoModal.punchType === "in"
                        ? "Clock In"
                        : "Clock Out"}{" "}
                      · {mobilePunchPhotoModal.punchTime} ·{" "}
                      {mobilePunchPhotoModal.date}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          VIEW MODE 5: UNRESOLVED MISSED PUNCH-OUTS (HR & MANAGERS)
          ======================================================== */}
      {isHRorAdmin && viewMode === "missed_punch_outs" && (
        <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs bg-white dark:bg-[var(--surface-1)] rounded-2xl">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-[var(--color-border)] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-rose-50/40 dark:bg-rose-950/20">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Unresolved Missed Punch-Outs
                </h3>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 font-mono tabular-nums">
                  {missedPunchOuts.length} Action Required
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[var(--color-text-muted)] font-normal mt-1">
                Records flagged at 00:00 IST when an employee punched in but no punch-out was recorded. These rows stay open until HR sets the real punch-out time or approves regularization.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchMissedPunchOuts}
                isLoading={missedPunchOutsLoading}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider border-b border-slate-200/80 dark:border-[var(--color-border)]">
                <tr>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Shift End</th>
                  <th className="py-2.5 px-3">Punch In</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {missedPunchOuts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-slate-500">
                      <CheckCircle className="w-9 h-9 mx-auto mb-2 text-emerald-500 opacity-80" />
                      <p className="font-semibold text-xs text-slate-700 dark:text-slate-300">
                        All clear! No unresolved missed punch-outs.
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        All historical shifts have valid punch-outs or have been resolved.
                      </p>
                    </td>
                  </tr>
                ) : (
                  missedPunchOuts.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors"
                    >
                      {/* Date */}
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-slate-200 whitespace-nowrap tabular-nums">
                        {item.date}
                      </td>

                      {/* Employee */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={item.avatar}
                            name={item.employeeName}
                            className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)]"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                              {item.employeeName}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                              {item.employeeCode}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Department */}
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        <div>{item.department}</div>
                        <div className="text-[10px] text-slate-400">{item.designation}</div>
                      </td>

                      {/* Shift End */}
                      <td className="py-3 px-3 font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                        {item.shiftEnd || "06:30 PM"}
                      </td>

                      {/* Punch In */}
                      <td className="py-3 px-3 font-mono font-semibold text-slate-900 dark:text-slate-200 tabular-nums">
                        {item.punchIn || "--:--"}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                          <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
                          Missed Punch Out
                        </span>
                        {item.regularizationStatus && item.regularizationStatus !== "none" && (
                          <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                            Regularization: {item.regularizationStatus}
                          </div>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setModifyAttendanceRecord({
                              id: item.id,
                              attendanceId: item.id,
                              employeeId: item.employeeId,
                              employeeCode: item.employeeCode,
                              employeeName: item.employeeName,
                              date: item.date,
                              punchIn: item.punchIn,
                              punchOut: "",
                              status: "present",
                              workingHours: "",
                              remarks: "Resolve missed punch-out",
                            });
                            setIsModifyModalOpen(true);
                          }}
                          className="rounded-lg text-xs font-semibold"
                          icon={<Edit3 className="w-3 h-3" />}
                        >
                          Resolve Punch Out
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ========================================================
          6. EMPLOYEE MONTHLY ATTENDANCE & LEAVES DOSSIER MODAL
          ======================================================== */}
      {selectedEmployeeDossier && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-6 max-w-3xl w-full shadow-xl space-y-5 max-h-[90vh] overflow-y-auto border border-slate-200/80 dark:border-[var(--color-border)]">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <Avatar
                  src={selectedEmployeeDossier.avatar}
                  name={selectedEmployeeDossier.name}
                  className="w-11 h-11 rounded-xl ring-1 ring-slate-200/80 dark:ring-[var(--color-border)]"
                />
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{selectedEmployeeDossier.name}</span>
                    <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)]">
                      {selectedEmployeeDossier.employeeCode}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal">
                    {selectedEmployeeDossier.designation} •{" "}
                    {selectedEmployeeDossier.department} •{" "}
                    {selectedEmployeeDossier.branch}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedEmployeeDossier(null)}
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-500 dark:text-slate-400 flex items-center justify-center text-xs font-medium transition-colors cursor-pointer border border-transparent dark:border-[var(--color-border)]"
                aria-label="Close dossier"
              >
                ✕
              </button>
            </div>

            {/* Monthly KPI Stats for This Employee */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 text-center">
                <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 block">
                  Present Days
                </span>
                <span className="text-base font-bold font-mono text-emerald-900 dark:text-emerald-200 tabular-nums">
                  {selectedEmployeeDossier.stats.present}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-cyan-50/50 dark:bg-cyan-950/20 border border-cyan-200/60 dark:border-cyan-800/40 text-center">
                <span className="text-[10px] font-medium text-cyan-700 dark:text-cyan-400 block">
                  Late Coming
                </span>
                <span className="text-base font-bold font-mono text-cyan-900 dark:text-cyan-200 tabular-nums">
                  {selectedEmployeeDossier.stats.lateComingUsed || 0} / 3
                </span>
              </div>
              <div className="p-3 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-800/40 text-center">
                <span className="text-[10px] font-medium text-teal-700 dark:text-teal-400 block">
                  Early Going
                </span>
                <span className="text-base font-bold font-mono text-teal-900 dark:text-teal-200 tabular-nums">
                  {selectedEmployeeDossier.stats.earlyGoingUsed || 0} / 2
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-center">
                <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 block">
                  Late Marks
                </span>
                <span className="text-base font-bold font-mono text-amber-900 dark:text-amber-200 tabular-nums">
                  {selectedEmployeeDossier.stats.late}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-800/40 text-center">
                <span className="text-[10px] font-medium text-purple-700 dark:text-purple-400 block">
                  Half Days
                </span>
                <span className="text-base font-bold font-mono text-purple-900 dark:text-purple-200 tabular-nums">
                  {selectedEmployeeDossier.stats.halfDay}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 text-center">
                <span className="text-[10px] font-medium text-blue-700 dark:text-blue-400 block">
                  Leaves Taken
                </span>
                <span className="text-base font-bold font-mono text-blue-900 dark:text-blue-200 tabular-nums">
                  {selectedEmployeeDossier.stats.leave} Days
                </span>
              </div>
              <div className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-800/40 text-center">
                <span className="text-[10px] font-medium text-rose-700 dark:text-rose-400 block">
                  Absent / LOP
                </span>
                <span className="text-base font-bold font-mono text-rose-900 dark:text-rose-200 tabular-nums">
                  {selectedEmployeeDossier.stats.absent}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-center">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">
                  Hours Logged
                </span>
                <span className="text-sm font-bold font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                  {getDossierTotalHours(selectedEmployeeDossier)}
                </span>
              </div>
            </div>

            {/* Approved Leave Days in Selected Month */}
            <div className="p-4 rounded-xl bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h4 className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                    Approved leaves in {filterMonth} {filterYear}
                  </h4>
                </div>
                <span className="text-[11px] font-medium text-blue-800 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-800 tabular-nums">
                  Total {selectedEmployeeDossier.stats.leave} Days
                </span>
              </div>

              {selectedEmployeeDossier.leavesTaken &&
              selectedEmployeeDossier.leavesTaken.length > 0 ? (
                <div className="space-y-2">
                  {selectedEmployeeDossier.leavesTaken.map((leave: any) => (
                    <div
                      key={leave.id}
                      className="bg-white dark:bg-[var(--surface-2)] p-3 rounded-xl border border-blue-100/80 dark:border-[var(--color-border)] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {leave.type}
                          </span>
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                            Approved by HR
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 font-normal">
                          "{leave.reason}"
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-medium text-slate-800 dark:text-slate-200 block tabular-nums">
                          {leave.startDate}{" "}
                          {leave.startDate !== leave.endDate &&
                            `→ ${leave.endDate}`}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                          {leave.days} Day(s) Quota Applied
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-white/70 dark:bg-[var(--surface-1)] p-3 rounded-xl border border-blue-100 dark:border-blue-900/40">
                  No approved leaves on record for{" "}
                  {selectedEmployeeDossier.name} in {filterMonth} {filterYear}.
                </p>
              )}
            </div>

            {/* Day-by-Day Timeline */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                Day-by-day monthly schedule ({filterMonth} {filterYear})
              </h4>
              <div className="max-h-60 overflow-y-auto border border-slate-200/80 dark:border-[var(--color-border)] rounded-xl divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {Object.values(selectedEmployeeDossier.dailyStatus || {}).map(
                  (item: any) => {
                    const isOD = Boolean(
                      (item.location || "").toLowerCase().includes("outdoor") ||
                      (item.leaveType || "").toLowerCase().includes("outdoor"),
                    );
                    const isLv = item.status === "on_leave" && !isOD;
                    const isSun = item.isWeeklyOff;
                    return (
                      <div
                        key={item.day}
                        className={`px-4 py-2.5 flex items-center justify-between text-xs ${
                          isOD
                            ? "bg-indigo-50/40 dark:bg-indigo-950/20"
                            : isLv
                              ? "bg-blue-50/40 dark:bg-blue-950/20"
                              : isSun
                                ? "bg-slate-50 dark:bg-[var(--surface-2)]/50"
                                : "hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-medium text-slate-500 dark:text-slate-400 w-16 tabular-nums">
                            Day {item.day} ({item.dayOfWeek})
                          </span>
                          {item.permission?.type === "late_coming" ||
                          (item.regularizationReason || "")
                            .toLowerCase()
                            .includes("late coming") ? (
                            <span
                              className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-100/70 dark:bg-cyan-950/60 px-2 py-0.5 rounded-md border border-cyan-200 dark:border-cyan-800"
                              title={
                                item.permission?.reason ||
                                "Approved Late Coming"
                              }
                            >
                              Late Coming (1h Permission) · In: {item.punchIn}
                            </span>
                          ) : item.permission?.type === "early_going" ||
                            (item.regularizationReason || "")
                              .toLowerCase()
                              .includes("early going") ? (
                            <span
                              className="text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-100/70 dark:bg-teal-950/60 px-2 py-0.5 rounded-md border border-teal-200 dark:border-teal-800"
                              title={
                                item.permission?.reason ||
                                "Approved Early Going"
                              }
                            >
                              Early Going (1h Permission) · Out: {item.punchOut}
                            </span>
                          ) : isOD ? (
                            <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
                              Gone for Outdoor Duty (Present)
                            </span>
                          ) : isLv ? (
                            <span className="text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-950/60 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                              Leave: {item.leaveType || "Approved"}
                            </span>
                          ) : isSun ? (
                            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-[var(--surface-2)] px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                              Sunday Off
                            </span>
                          ) : (
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                item.status === "present"
                                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60"
                                  : item.status === "late"
                                    ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60"
                                    : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/60"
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

                        <div className="flex items-center gap-4 font-mono text-[11px] text-slate-800 dark:text-slate-200 tabular-nums">
                          {!isLv && !isSun && item.punchIn !== "--:--" && (
                            <span>
                              {item.punchIn} - {item.punchOut} (
                              {getDisplayWorkingHours(item)})
                              {item.lunchOut && (
                                <span className="ml-2 text-amber-600 dark:text-amber-400 font-sans text-[10px]">
                                  • Lunch: {item.lunchOut} -{" "}
                                  {item.lunchIn || "--:--"}
                                </span>
                              )}
                            </span>
                          )}
                          <span className="text-slate-400 dark:text-slate-500 text-[10px] font-sans">
                            {item.location}
                          </span>
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedEmployeeDossier(null)}
                className="rounded-xl px-4 text-xs font-medium border-slate-200/80 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]"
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
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-6 max-w-lg w-full shadow-xl space-y-4 border border-slate-200/80 dark:border-[var(--color-border)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <Fingerprint className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Biometric Punch Audit Record
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Device terminal & GPS verification inspection
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAuditLog(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-500 dark:text-slate-400 flex items-center justify-center text-xs font-medium transition-colors cursor-pointer border border-transparent dark:border-[var(--color-border)]"
                aria-label="Close audit log"
              >
                ✕
              </button>
            </div>

            {/* Employee Banner */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar
                  src={auditLog.avatar}
                  name={auditLog.employeeName}
                  className="w-10 h-10 rounded-xl ring-1 ring-slate-200/80 dark:ring-[var(--color-border)]"
                />
                <div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                    {auditLog.employeeName}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                    Code:{" "}
                    <span className="font-mono font-medium text-slate-700 dark:text-slate-200">
                      {auditLog.employeeCode}
                    </span>{" "}
                    • {auditLog.department}
                  </p>
                </div>
              </div>
              <Badge
                variant={
                  auditLog.status === "present"
                    ? "success"
                    : auditLog.status === "late"
                      ? "warning"
                      : auditLog.status === "on_leave"
                        ? "brand"
                        : "error"
                }
                dot
              >
                {String(auditLog.status || "present").toUpperCase()}
              </Badge>
            </div>

            {/* Terminal & Biometric Diagnostics */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Punch In Recorded
                </span>
                <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                  {auditLog.punchIn}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Punch Out Recorded
                </span>
                <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                  {auditLog.punchOut || "Active Shift"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Effective Hours
                </span>
                <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                  {auditLog.workingHours || auditLog.totalHours}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Overtime Credited
                </span>
                <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 block tabular-nums">
                  {auditLog.overtime || "0h 00m"}
                </span>
              </div>
            </div>

            {/* Hardware & Terminal Trace */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Punch Source:
                </span>
                {(() => {
                  const loc = (auditLog.location || "").toLowerCase();
                  const metaSrc = (auditLog.source || "").toLowerCase();
                  const isBio =
                    metaSrc === "biometric" ||
                    loc.includes("biometric") ||
                    loc.includes("machine") ||
                    loc.includes("office-pc") ||
                    loc.includes("realtime") ||
                    loc.includes("zkteco");
                  const isMob =
                    metaSrc === "mobile" ||
                    loc.includes("mobile") ||
                    loc.includes("gps") ||
                    loc.includes("selfie") ||
                    auditLog.geofenceValid;

                  if (isBio) {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px]">
                        <Fingerprint className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />{" "}
                        Biometric Hardware Sync
                      </span>
                    );
                  }
                  if (isMob) {
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 text-[11px]">
                        <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />{" "}
                        Mobile GPS Punch
                      </span>
                    );
                  }
                  return (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[var(--surface-3)] border border-slate-200 dark:border-[var(--color-border)] text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />{" "}
                      Web Self-Service
                    </span>
                  );
                })()}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Terminal / Device:
                </span>
                <span className="font-mono font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  {auditLog.source === "biometric" ||
                  (auditLog.location || "")
                    .toLowerCase()
                    .includes("biometric") ? (
                    <>
                      <ScanFace className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {auditLog.sourceDetails?.deviceName ||
                          auditLog.terminal ||
                          "Realtime Biometric Device #1"}
                      </span>
                    </>
                  ) : auditLog.source === "mobile" ||
                    (auditLog.location || "")
                      .toLowerCase()
                      .includes("mobile") ? (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      <span>CMK Mobile Client</span>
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
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Location Station:
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1 truncate max-w-[260px]">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                  <span className="truncate">
                    {auditLog.location || "Head Office Plant"}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  Verification Status:
                </span>
                {auditLog.source === "biometric" ||
                (auditLog.location || "")
                  .toLowerCase()
                  .includes("biometric") ? (
                  <span className="font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 text-[11px] flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />{" "}
                    Hardware Biometric Match (SQL Server Synced)
                  </span>
                ) : auditLog.geofenceValid ? (
                  <span className="font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60 text-[11px] flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />{" "}
                    GPS Geofence Verified Within Perimeter
                  </span>
                ) : (
                  <span className="font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/60 text-[11px]">
                    Remote / Outside Geofence
                  </span>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setAuditLog(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
              >
                Close Record
              </button>
              {isHRorAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setModifyAttendanceRecord({
                      id: auditLog.id,
                      attendanceId: auditLog.id,
                      employeeId: auditLog.employeeId || auditLog.employee?.id,
                      employeeName:
                        auditLog.employeeName || auditLog.employee?.user?.name,
                      employeeCode:
                        auditLog.employeeCode ||
                        auditLog.employee?.employeeCode,
                      date: auditLog.date,
                      status: auditLog.status,
                      punchIn: auditLog.punchIn,
                      punchOut: auditLog.punchOut,
                      workingHours: auditLog.workingHours,
                      remarks: auditLog.regularizationReason || "",
                      location: auditLog.location,
                    });
                    setIsModifyModalOpen(true);
                    setAuditLog(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-white" />
                  <span>Modify Attendance</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setModalState((prev) => ({ ...prev, regularize: auditLog }));
                  setAuditLog(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <FileCheck className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                <span>Submit Correction / Regularize</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Administrative Attendance Modification Modal */}
      <ModifyAttendanceModal
        isOpen={isModifyModalOpen}
        onClose={() => setIsModifyModalOpen(false)}
        record={modifyAttendanceRecord}
        onSuccess={fetchAttendanceData}
        defaultMonth={filterMonth}
        defaultYear={filterYear}
      />

      {/* Bulk Attendance Management Modal (Excel / CSV) */}
      <BulkAttendanceUploadModal
        isOpen={isBulkAttendanceModalOpen}
        onClose={() => setIsBulkAttendanceModalOpen(false)}
        onSuccess={fetchAttendanceData}
      />
    </div>
  );
};
