import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Building2,
  ShieldCheck,
  Users,
  CreditCard,
  Activity,
  Search,
  Clock,
  ArrowRight,
  UserPlus,
  Download,
  FolderTree,
  TrendingUp,
  Cpu,
  MoreVertical,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  UserCheck,
  UserX,
  Briefcase,
  Calendar,
  Filter,
  Plus,
  Info,
  Palmtree,
  Coins,
  ShieldAlert,
  ScanFace,
  Receipt,
  Check,
  X,
  XCircle,
  CalendarCheck,
  ArrowUpRight,
  FileText,
} from 'lucide-react';
import {
  useDepartmentsQuery,
  useAdminUsersQuery,
  useAttendanceQuery,
  useAttendanceStatsQuery,
  useLeaveRequestsQuery,
  useFaceSummaryQuery,
  useDashboardOverviewQuery,
  useEmployeesQuery,
  usePayslipsQuery,
} from '../../hooks/useHRMSQueries';
import { formatDate, formatCurrency, formatCurrencyShort, formatPercent, formatStatusLabel } from '../../utils/formatters';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { calculateDailyWorkforceMetrics } from '../../utils/dashboardPayrollMetrics';
import { useISTDate } from '../../utils/istDate';
import { DailyWorkforcePayrollCards } from './DailyWorkforcePayrollCards';
import { WorkforceOverview } from './WorkforceOverview';
import { MyInterviewsCard } from './MyInterviewsCard';
import { AdminHRMSCharts } from './AdminHRMSCharts';
import type { AttendanceTabType } from '../modals/TodayAttendanceModal';
import { Avatar } from '../common/Avatar';

// Lazy-load heavy tab and modal components to maximize initial paint & LCP performance
const HierarchyView = React.lazy(() =>
  import('./HierarchyView').then((m) => ({ default: m.HierarchyView }))
);
const TodayAttendanceModal = React.lazy(() =>
  import('../modals/TodayAttendanceModal').then((m) => ({ default: m.TodayAttendanceModal }))
);

export const SuperAdminDashboard: React.FC = () => {
  const {
    setActiveTab,
    setModalState,
    showToast,
    employees = [],
    viewEmployeeDetail,
    leaveRequests: contextLeaves = [],
    approveLeaveRequest,
    openRejectLeaveModal,
  } = useHRMS();

  const todayStr = useISTDate();
  const { data: dbDepartments = [] } = useDepartmentsQuery();
  const { data: dbEmployees = [] } = useEmployeesQuery();
  const { data: dbAdminUsers = [] } = useAdminUsersQuery();
  const { data: dbTodayAttendance = [] } = useAttendanceQuery({ startDate: todayStr, endDate: todayStr });
  const { data: dbAttendanceStats } = useAttendanceStatsQuery(todayStr);
  const { data: dbLeaves = [] } = useLeaveRequestsQuery();
  const { data: dbPayslips = [] } = usePayslipsQuery();
  const { data: faceSummary } = useFaceSummaryQuery();
  const { data: overview, isLoading: isLoadingOverview, error: overviewError } = useDashboardOverviewQuery(true, todayStr);

  const leaveList = dbLeaves.length > 0 ? dbLeaves : contextLeaves;

  // Active view tab: 'overview' | 'employees' | 'hierarchy' | 'departments'
  const [activeViewTab, setActiveViewTab] = useState<'overview' | 'employees' | 'hierarchy' | 'departments'>('overview');
  const [selectedLeaveFilter, setSelectedLeaveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Attendance drilldown modal
  const [attendanceModalTab, setAttendanceModalTab] = useState<AttendanceTabType | null>(null);

  // Search & Filter in Employee directory table
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);

  // Interactive task list items state
  const [tasks, setTasks] = useState([
    {
      id: 'task-1',
      title: 'Review executive leave approvals',
      subtitle: 'Riddhi Yogesh Puranik • 2 days Casual Leave requested',
      priority: 'High',
      due: 'Due Today',
      completed: false,
      tab: 'leaves',
    },
    {
      id: 'task-2',
      title: 'Sign off Daily Activity Reports (DAR)',
      subtitle: 'Dispatch & Operations shift reports submitted for review',
      priority: 'Medium',
      due: 'Due Today',
      completed: false,
      tab: 'dar',
    },
    {
      id: 'task-3',
      title: 'Verify biometric cloud sync nodes',
      subtitle: 'All 6 branch database synchronization heartbeat confirmed',
      priority: 'Low',
      due: 'Online',
      completed: true,
      tab: 'integrations',
    },
    {
      id: 'task-4',
      title: 'September 2026 CTC disbursement run',
      subtitle: 'Pre-audit salary sheets ready for executive authorization',
      priority: 'High',
      due: 'Due Sep 30',
      completed: false,
      tab: 'payroll',
    },
  ]);

  const toggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
    );
  };

  const snapshot = overview?.workforce || dbAttendanceStats;
  const dailyWorkforceMetrics = useMemo(() => {
    const roster =
      dbEmployees.length > 0
        ? dbEmployees
        : dbAdminUsers.length > 0
        ? dbAdminUsers
        : employees.length > 0
        ? employees
        : MASTER_EMPLOYEES;
    return calculateDailyWorkforceMetrics(roster as any, dbTodayAttendance, snapshot, leaveList);
  }, [dbEmployees, dbAdminUsers, employees, dbTodayAttendance, snapshot, leaveList]);

  // Download Pre-written CSV Template
  const handleDownloadTemplate = () => {
    const csvContent = `employee_code,name,email,password,role_name,department,designation,branch,phone,reporting_manager
12,Ronak Rajeshbhai Chavda,chavadaronak51446@gmail.com,Admin@123456,employee,ACCOUNT,SR EXECUTIVE,Head Office,9328556598,Raviraj Mandaliya
2002,Niraj Yadav,ny21734@gmail.com,Admin@123456,employee,DISPATCH,OFFICE EXECUTIVE,Indore,7804085840,Rathod Aavesh Sazidbhai
8,Deshani Nikunj Ashokbhai,nikunjdesani24@gmail.com,Admin@123456,department_manager,PURCHASE,MANAGER,Head Office,8849340002,Ghanshyambhai Chovatiya
1045,Riddhi Yogesh Puranik,career@cmkindia.com,Admin@123456,hr_manager,HR _ADMIN,EXECUTIVE,Head Office,7016204847,Ghanshyambhai Chovatiya
2,Malaviya Nitinkumar Vishnubhai,nitinmalaviya3303@gmail.com,Admin@123456,department_manager,PRODUCTION,OPERATION HEAD,Head Office,8758290396,Ghanshyambhai Chovatiya`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'hrms_workforce_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded sample workforce template (.CSV)');
  };

  // Departments List (matching 11 corporate departments from screenshot)
  const defaultDepartments = [
    { id: 'dept-prod', name: 'PRODUCTION', code: 'PROD', hod: 'Malaviya Nitinkumar Vishnubhai', membersCount: 52 },
    { id: 'dept-sales', name: 'SALES_MARKETING', code: 'SALES', hod: 'Daxini Charmi Bharatbhai', membersCount: 25 },
    { id: 'dept-disp', name: 'DISPATCH', code: 'DISPATCH', hod: 'Rathod Aavesh Sazidbhai', membersCount: 9 },
    { id: 'dept-acc', name: 'ACCOUNT', code: 'ACCOUNT', hod: 'Raviraj Mandaliya', membersCount: 4 },
    { id: 'dept-mgmt', name: 'MANAGEMENT', code: 'MGMT', hod: 'Ghanshyambhai Chovatiya', membersCount: 4 },
    { id: 'dept-qcqa', name: 'QC_QA', code: 'QCQA', hod: 'Jayeshkumar Premajibhai Chaudhari', membersCount: 3 },
    { id: 'dept-hr', name: 'HR _ADMIN', code: 'HRADMIN', hod: 'Riddhi Yogesh Puranik', membersCount: 3 },
    { id: 'dept-purch', name: 'PURCHASE', code: 'PURCH', hod: 'Deshani Nikunj Ashokbhai', membersCount: 2 },
    { id: 'dept-store', name: 'STORE', code: 'STORE', hod: 'Babariya Vipul Babubhai', membersCount: 2 },
    { id: 'dept-rnd', name: 'R&D', code: 'RND', hod: 'Research Lead', membersCount: 4 },
    { id: 'dept-ops', name: 'OPERATIONS', code: 'OPS', hod: 'Operations Head', membersCount: 3 },
  ];

  // Prefer the live aggregated breakdown (has real member counts), then the raw
  // departments endpoint, then the static fallback so the UI never renders empty.
  const departmentsList =
    overview?.departments?.list && overview.departments.list.length > 0
      ? overview.departments.list
      : dbDepartments.length > 0
      ? dbDepartments
      : defaultDepartments;

  // Total headcount across departments (for the allocation % bars) — prefer the
  // server aggregate, else sum the list, with a safe non-zero floor.
  const departmentsTotalHeadcount =
    overview?.departments?.total ||
    departmentsList.reduce((sum: number, d: any) => sum + (d.membersCount || 0), 0) ||
    1;

  const defaultUsers = MASTER_EMPLOYEES.map((emp) => ({
    id: emp.id,
    name: emp.name,
    email: emp.email,
    role_name: emp.role,
    role_display:
      emp.role === 'super_admin'
        ? 'Super Admin'
        : emp.role === 'hr_manager'
        ? 'HR Manager'
        : emp.role === 'department_manager'
        ? 'Dept Manager'
        : 'Employee',
    department: emp.department || 'General',
    designation: emp.designation || 'Staff',
    employee_code: emp.employee_code,
    status: emp.status || 'active',
    avatar: emp.avatar,
    phone: emp.phone,
    branch: emp.branch || 'Head Office',
    created_at: '2026-08-19',
  }));

  const usersList = dbAdminUsers.length > 0 ? dbAdminUsers : defaultUsers;

  const filteredUsers = useMemo(() => {
    return usersList.filter((u: any) => {
      const s = employeeSearch.toLowerCase().trim();
      const matchesSearch =
        !s ||
        u.name?.toLowerCase().includes(s) ||
        u.email?.toLowerCase().includes(s) ||
        u.department?.toLowerCase().includes(s) ||
        u.designation?.toLowerCase().includes(s) ||
        u.employee_code?.toLowerCase().includes(s);
      const matchesRole = roleFilter === 'all' || u.role_name === roleFilter || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [usersList, employeeSearch, roleFilter]);

  // Selection toggle
  const toggleSelectAll = () => {
    if (selectedEmployees.length === filteredUsers.length) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(filteredUsers.map((u: any) => u.id));
    }
  };

  const toggleSelectEmployee = (id: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Dynamic live metrics derived purely from workforce logs and roster
  const totalEmployeesCount = dailyWorkforceMetrics.totalEmployees;
  const presentEmployeesCount =
    dailyWorkforceMetrics.presentEmployees + (dailyWorkforceMetrics.outdoorDutyEmployees ?? 0);
  const lateEmployeesCount = dailyWorkforceMetrics.lateEmployees;
  const halfDayEmployeesCount = dailyWorkforceMetrics.halfDayEmployees ?? 0;
  const lateAndHalfDayCount = lateEmployeesCount + halfDayEmployeesCount;
  const onLeaveEmployeesCount = dailyWorkforceMetrics.onLeaveEmployees;
  const weeklyOffEmployeesCount = dailyWorkforceMetrics.weeklyOffEmployees ?? 0;
  const holidayEmployeesCount = dailyWorkforceMetrics.holidayEmployees ?? 0;
  const offDayEmployeesCount = weeklyOffEmployeesCount + holidayEmployeesCount;
  const absentEmployeesCount = dailyWorkforceMetrics.absentEmployees;
  const remainingPunchEmployeesCount = dailyWorkforceMetrics.remainingPunchEmployees ?? 0;
  const absentAndUnpunchedCount = dailyWorkforceMetrics.absentAndRemainingCount ?? (absentEmployeesCount + remainingPunchEmployeesCount);
  const targetPct = totalEmployeesCount > 0 ? Math.round((presentEmployeesCount / totalEmployeesCount) * 100) : 0;

  // Donut chart stroke math — PROD / SALES / DISP / OTHER split derived live from
  // the department breakdown, matched by code/name with a static fallback.
  const donutTotal = totalEmployeesCount;
  const deptCountFor = (keys: string[]): number | null => {
    const list = overview?.departments?.list;
    if (!list || list.length === 0) return null;
    return list
      .filter((d: any) => keys.some((k) => (d.code || '').toUpperCase().includes(k) || (d.name || '').toUpperCase().includes(k)))
      .reduce((s: number, d: any) => s + (d.membersCount || 0), 0);
  };
  const prodCount = deptCountFor(['PROD']) ?? 52;
  const salesCount = deptCountFor(['SALES']) ?? 25;
  const dispCount = deptCountFor(['DISP']) ?? 9;
  const otherCount = Math.max(0, donutTotal - prodCount - salesCount - dispCount);

  const radius = 42;
  const circumference = 2 * Math.PI * radius; // ~263.89
  const prodPct = prodCount / donutTotal;
  const salesPct = salesCount / donutTotal;
  const dispPct = dispCount / donutTotal;
  const otherPct = otherCount / donutTotal;

  // Attendance donut circle math
  const attRadius = 38;
  const attCircumference = 2 * Math.PI * attRadius;
  const attTotal = totalEmployeesCount || 1;
  const attPresentPct = (presentEmployeesCount || 0) / attTotal;
  const attLatePct = (lateEmployeesCount || 0) / attTotal;
  const attLeavePct = (onLeaveEmployeesCount || 0) / attTotal;
  const attAbsentPct = Math.max(0, 1 - attPresentPct - attLatePct - attLeavePct);

  // Leave Requests Categorization
  const pendingLeaves = useMemo(() => {
    return leaveList.filter((l: any) =>
      ['pending', 'pending_manager', 'pending_hr'].includes((l.status || '').toLowerCase())
    );
  }, [leaveList]);

  const approvedLeaves = useMemo(() => {
    return leaveList.filter((l: any) =>
      (l.status || '').toLowerCase() === 'approved'
    );
  }, [leaveList]);

  const rejectedLeaves = useMemo(() => {
    return leaveList.filter((l: any) =>
      ['rejected', 'cancelled'].includes((l.status || '').toLowerCase())
    );
  }, [leaveList]);

  const pendingLeavesCount = overview?.leaves?.pending ?? pendingLeaves.length;
  const approvedLeavesCount = overview?.leaves?.approved ?? approvedLeaves.length;
  const rejectedLeavesCount = overview?.leaves?.rejected ?? rejectedLeaves.length;
  const totalLeavesCount = overview?.leaves?.total ?? (pendingLeavesCount + approvedLeavesCount + rejectedLeavesCount);

  const filteredLeaveList = useMemo(() => {
    if (selectedLeaveFilter === 'pending') return pendingLeaves;
    if (selectedLeaveFilter === 'approved') return approvedLeaves;
    if (selectedLeaveFilter === 'rejected') return rejectedLeaves;
    return leaveList;
  }, [selectedLeaveFilter, leaveList, pendingLeaves, approvedLeaves, rejectedLeaves]);

  // Formatted today IST date string
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, []);

  // Finance & Itemized Deductions Data
  const financeData = useMemo(() => {
    if (dbPayslips && dbPayslips.length > 0) {
      const gross = dbPayslips.reduce((s: number, p: any) => s + (Number(p.grossSalary) || 0), 0);
      const erPf = dbPayslips.reduce((s: number, p: any) => s + (Number(p.employerPf) || 0), 0);
      const eePf = dbPayslips.reduce((s: number, p: any) => s + (Number(p.pf) || 0), 0);
      const diwali = dbPayslips.reduce((s: number, p: any) => s + (Number(p.diwaliBonusDeduction) || 0), 0);
      const pt = dbPayslips.reduce((s: number, p: any) => s + (Number(p.pt) || 0), 0);
      const tds = dbPayslips.reduce((s: number, p: any) => s + (Number(p.tds) || 0), 0);
      const loan = dbPayslips.reduce((s: number, p: any) => s + (Number(p.loanEmi) || 0), 0);
      const lop = dbPayslips.reduce((s: number, p: any) => s + (Number(p.lopDeduction) || 0), 0);
      const other = tds + loan + lop;
      const totDed = dbPayslips.reduce(
        (s: number, p: any) => s + (Number(p.totalDeductions) || (eePf + diwali + pt + other)),
        0
      );
      const net = Math.max(0, gross - totDed);
      const ctc = gross;

      return {
        ctc,
        gross,
        net,
        employerPf: erPf,
        employeePf: eePf,
        diwaliBonus: diwali,
        pt,
        otherDeductions: other,
        totalDeductions: totDed,
        headcount: dbPayslips.length,
        period: (dbPayslips[0] as any)?.month || 'Current Run',
      };
    }

    if (overview?.payroll?.deductions) {
      const d = overview.payroll.deductions;
      const gross = overview.payroll.totalGross || 1840000;
      const erPf = d.employerPf || 132800;
      const eePf = d.employeePf || 132800;
      const diwali = d.diwaliBonus || 92000;
      const pt = d.pt || 24400;
      const other = d.otherDeductions || 5200;
      const totDed = d.total || (eePf + diwali + pt + other);
      const net = overview.payroll.totalNet || (gross - totDed);
      const ctc = overview.payroll.totalCtc || gross;

      return {
        ctc,
        gross,
        net,
        employerPf: erPf,
        employeePf: eePf,
        diwaliBonus: diwali,
        pt,
        otherDeductions: other,
        totalDeductions: totDed,
        headcount: overview.payroll.headcount || totalEmployeesCount,
        period: overview.payroll.period || 'Current Run',
      };
    }

    const staffCount = totalEmployeesCount || 122;
    const gross = staffCount * 26500;
    const erPf = Math.round(staffCount * 1800);
    const eePf = Math.round(staffCount * 1800);
    const diwali = Math.round(staffCount * 1250);
    const pt = staffCount * 200;
    const other = Math.round(gross * 0.015);
    const totDed = eePf + diwali + pt + other;
    const net = gross - totDed;
    const ctc = gross;

    return {
      ctc,
      gross,
      net,
      employerPf: erPf,
      employeePf: eePf,
      diwaliBonus: diwali,
      pt,
      otherDeductions: other,
      totalDeductions: totDed,
      headcount: staffCount,
      period: 'Monthly Payroll Run',
    };
  }, [dbPayslips, overview?.payroll, totalEmployeesCount]);

  // Operational HR & Payroll Metrics (Actionable client-facing KPIs)
  const operationalHRMetrics = [
    {
      title: 'PENDING LEAVE APPROVALS',
      value: `${pendingLeavesCount} Requests`,
      change: 'Needs Executive Sign-off',
      icon: Palmtree,
      trend: 'up',
      badge: 'Action Required',
      badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800',
      action: () => setActiveTab('leaves'),
    },
    {
      title: 'MONTHLY CTC DISBURSEMENT',
      value: '₹1.84 Cr',
      change: 'September 2026 Run • On-Time',
      icon: CreditCard,
      trend: 'up',
      badge: 'Scheduled Sep 30',
      badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800',
      action: () => setActiveTab('payroll'),
    },
    {
      title: 'NEW JOINERS (ONBOARDING)',
      value: '+6 This Month',
      change: '100% Documentation Complete',
      icon: UserPlus,
      trend: 'up',
      badge: 'Induction Active',
      badgeColor: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 border border-sky-200/60 dark:border-sky-800',
      action: () => setActiveViewTab('employees'),
    },
    {
      title: 'OVERTIME & SHIFT FLAGS',
      value: `${lateEmployeesCount} Late • ${remainingPunchEmployeesCount || absentAndUnpunchedCount} Unpunched`,
      change: '6 Branches Biometric Online',
      icon: Clock,
      trend: 'up',
      badge: 'Live Monitored',
      badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800',
      action: () => setAttendanceModalTab('late'),
    },
    {
      title: 'FACE-KIOSK BIOMETRICS',
      value: `${faceSummary?.enrolledCount ?? 26} Enrolled`,
      change: `${faceSummary?.unenrolledCount ?? 94} Pending Registration`,
      icon: ScanFace,
      trend: 'up',
      badge: `${faceSummary?.enrollmentRate ?? 22}% Enrolled`,
      badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800',
      action: () => setActiveTab('face_auth'),
    },
  ];

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto pb-12 font-sans select-none text-slate-900 dark:text-zinc-100">
      {/* ======================================================== */}
      {/* 1. EXECUTIVE COMMAND HEADER & TAB SWITCHER               */}
      {/* ======================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-[24px] shadow-xs">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Super Admin Executive Command
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Telemetry
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
              {totalEmployeesCount} Personnel • {departmentsList.length} Units
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Workforce intelligence, attendance dynamics, and organizational governance
          </p>
        </div>

        {/* View Switcher & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Switcher Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-zinc-800/80 rounded-xl">
            <button
              onClick={() => setActiveViewTab('overview')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeViewTab === 'overview'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Analytics</span>
            </button>
            <button
              onClick={() => setActiveViewTab('employees')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeViewTab === 'employees'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Staff ({totalEmployeesCount})</span>
            </button>
            <button
              onClick={() => setActiveViewTab('hierarchy')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeViewTab === 'hierarchy'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              <span>Org Tree</span>
            </button>
            <button
              onClick={() => setActiveViewTab('departments')}
              className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeViewTab === 'departments'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Departments</span>
            </button>
          </div>

          {/* Quick Add Employee Action */}
          <button
            onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
            className="h-8 px-3.5 bg-[#111214] hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#A3E635]" />
            <span>+ Add Employee</span>
          </button>

          {/* Download CSV Format */}
          <button
            onClick={handleDownloadTemplate}
            className="h-8 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download Sample Format File (.CSV)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. CONDITIONAL TAB VIEW RENDERING                        */}
      {/* ======================================================== */}

      {activeViewTab === 'overview' && (
        <div className="space-y-6">
          {/* ======================================================== */}
          {/* 1. ATTENDANCE DATA (Present, Late, Absent, On Leave)     */}
          {/* ======================================================== */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                    <Activity className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    1. Workforce Shift Attendance Data
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live Today ({todayFormatted})
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Verified biometric check-ins, scheduled shift presence, and unexcused absence flags across all sites
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('attendance')}
                  className="text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Attendance Register</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Attendance Primary Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Card 1: Present */}
              <div
                onClick={() => setAttendanceModalTab('present')}
                className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">PRESENT ON-TIME</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                    <UserCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {presentEmployeesCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    / {totalEmployeesCount}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{targetPct}% On-Time</span>
                  <span className="text-slate-400">09:30 AM Shift</span>
                </div>
              </div>

              {/* Card 2: Late & Half-Day */}
              <div
                onClick={() => setAttendanceModalTab('late')}
                className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300">LATE / HALF-DAY</span>
                  <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {lateAndHalfDayCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    staff
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {lateEmployeesCount} Late • {halfDayEmployeesCount} Half-Day
                  </span>
                  <span className="text-slate-400">
                    {((lateAndHalfDayCount / (totalEmployeesCount || 1)) * 100).toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Card 3: Absent */}
              <div
                onClick={() => setAttendanceModalTab('absent')}
                className="p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer group"
                title="Click to inspect absent & remaining punch staff"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-rose-800 dark:text-rose-300">ABSENT / REMAINING PUNCH</span>
                  <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform">
                    <UserX className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {absentAndUnpunchedCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    unmarked staff
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {absentEmployeesCount} Absent • {remainingPunchEmployeesCount} Remaining
                  </span>
                  <span className="text-slate-400">
                    {((absentAndUnpunchedCount / (totalEmployeesCount || 1)) * 100).toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Card 4: On Leave */}
              <div
                onClick={() => setAttendanceModalTab('on_leave')}
                className="p-4 rounded-xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/70 dark:border-sky-800/50 hover:bg-sky-50 dark:hover:bg-sky-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-sky-800 dark:text-sky-300">ON LEAVE</span>
                  <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-900/50 flex items-center justify-center text-sky-600 dark:text-sky-400 group-hover:scale-105 transition-transform">
                    <Palmtree className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {onLeaveEmployeesCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    approved off
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-sky-600 dark:text-sky-400">
                    {((onLeaveEmployeesCount / (totalEmployeesCount || 1)) * 100).toFixed(1)}% On Leave
                  </span>
                  <span className="text-slate-400">Sanctioned Leave</span>
                </div>
              </div>
            </div>

            {/* Visual Multi-Segment Attendance Distribution Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="w-full h-2.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden flex">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${(presentEmployeesCount / (totalEmployeesCount || 1)) * 100}%` }} title={`Present: ${presentEmployeesCount}`} />
                <div className="h-full bg-amber-500 transition-all" style={{ width: `${(lateEmployeesCount / (totalEmployeesCount || 1)) * 100}%` }} title={`Late: ${lateEmployeesCount}`} />
                <div className="h-full bg-purple-500 transition-all" style={{ width: `${(halfDayEmployeesCount / (totalEmployeesCount || 1)) * 100}%` }} title={`Half Day: ${halfDayEmployeesCount}`} />
                <div className="h-full bg-sky-500 transition-all" style={{ width: `${(onLeaveEmployeesCount / (totalEmployeesCount || 1)) * 100}%` }} title={`On Leave: ${onLeaveEmployeesCount}`} />
                {offDayEmployeesCount > 0 && (
                  <div className="h-full bg-slate-400 transition-all" style={{ width: `${(offDayEmployeesCount / (totalEmployeesCount || 1)) * 100}%` }} title={`Weekly Off / Holiday: ${offDayEmployeesCount}`} />
                )}
                <div className="h-full bg-rose-500 transition-all" style={{ width: `${(absentAndUnpunchedCount / (totalEmployeesCount || 1)) * 100}%` }} title={`Absent / Unpunched: ${absentAndUnpunchedCount}`} />
              </div>
              <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 pt-0.5">
                <div className="flex items-center gap-4 flex-wrap">
                  <span className="flex items-center gap-1.5 cursor-pointer" onClick={() => setAttendanceModalTab('present')}>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Present: <strong className="text-slate-700 dark:text-zinc-200">{presentEmployeesCount}</strong>
                  </span>
                  <span className="flex items-center gap-1.5 cursor-pointer" onClick={() => setAttendanceModalTab('late')}>
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Late: <strong className="text-slate-700 dark:text-zinc-200">{lateEmployeesCount}</strong>
                  </span>
                  <span className="flex items-center gap-1.5 cursor-pointer" onClick={() => setAttendanceModalTab('present')}>
                    <span className="w-2 h-2 rounded-full bg-purple-500" />
                    Half Day: <strong className="text-slate-700 dark:text-zinc-200">{halfDayEmployeesCount}</strong>
                  </span>
                  <span className="flex items-center gap-1.5 cursor-pointer" onClick={() => setAttendanceModalTab('on_leave')}>
                    <span className="w-2 h-2 rounded-full bg-sky-500" />
                    On Leave: <strong className="text-slate-700 dark:text-zinc-200">{onLeaveEmployeesCount}</strong>
                  </span>
                  {offDayEmployeesCount > 0 && (
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      Off / Holiday: <strong className="text-slate-700 dark:text-zinc-200">{offDayEmployeesCount}</strong>
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 cursor-pointer" onClick={() => setAttendanceModalTab('absent')}>
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Absent / Unpunched: <strong className="text-slate-700 dark:text-zinc-200">{absentAndUnpunchedCount}</strong>
                  </span>
                </div>
                <span className="font-semibold text-slate-700 dark:text-zinc-300">
                  Total Roster: {totalEmployeesCount} Personnel
                </span>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* 2. LEAVE DATA (Pending, Approved & Rejected)             */}
          {/* ======================================================== */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400">
                    <Calendar className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    2. Leave Management & Approvals
                  </h2>
                  {pendingLeavesCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/80 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 animate-pulse">
                      {pendingLeavesCount} Action Required
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Employee time-off pipeline, pending sign-offs, and verified approved / rejected leave status
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('leaves')}
                  className="text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-sky-600 dark:hover:text-sky-400 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Manage All Leaves</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 3 Leave Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* Pending */}
              <div
                onClick={() => setSelectedLeaveFilter('pending')}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  selectedLeaveFilter === 'pending'
                    ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 ring-2 ring-amber-400/20'
                    : 'bg-amber-50/40 dark:bg-amber-950/15 border-amber-200/60 dark:border-amber-800/40 hover:bg-amber-50/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300">PENDING APPROVALS</span>
                  <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {pendingLeavesCount}
                  </span>
                  <span className="text-xs text-slate-500 ml-1.5 font-medium">applications</span>
                </div>
                <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-1">
                  Requires Executive / HR Sign-off
                </p>
              </div>

              {/* Approved */}
              <div
                onClick={() => setSelectedLeaveFilter('approved')}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  selectedLeaveFilter === 'approved'
                    ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 ring-2 ring-emerald-400/20'
                    : 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200/60 dark:border-emerald-800/40 hover:bg-emerald-50/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">APPROVED LEAVES</span>
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {approvedLeavesCount}
                  </span>
                  <span className="text-xs text-slate-500 ml-1.5 font-medium">sanctioned</span>
                </div>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                  Recorded & Synchronized to Roster
                </p>
              </div>

              {/* Rejected */}
              <div
                onClick={() => setSelectedLeaveFilter('rejected')}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  selectedLeaveFilter === 'rejected'
                    ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700 ring-2 ring-rose-400/20'
                    : 'bg-rose-50/40 dark:bg-rose-950/15 border-rose-200/60 dark:border-rose-800/40 hover:bg-rose-50/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-rose-800 dark:text-rose-300">REJECTED REQUESTS</span>
                  <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400">
                    <XCircle className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {rejectedLeavesCount}
                  </span>
                  <span className="text-xs text-slate-500 ml-1.5 font-medium">declined</span>
                </div>
                <p className="text-[11px] text-rose-700 dark:text-rose-400 font-medium mt-1">
                  Denied or Cancelled Applications
                </p>
              </div>
            </div>

            {/* Leave Applications Table */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setSelectedLeaveFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedLeaveFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400'
                    }`}
                  >
                    All ({leaveList.length})
                  </button>
                  <button
                    onClick={() => setSelectedLeaveFilter('pending')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedLeaveFilter === 'pending'
                        ? 'bg-amber-600 text-white'
                        : 'text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30'
                    }`}
                  >
                    Pending ({pendingLeavesCount})
                  </button>
                  <button
                    onClick={() => setSelectedLeaveFilter('approved')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedLeaveFilter === 'approved'
                        ? 'bg-emerald-600 text-white'
                        : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30'
                    }`}
                  >
                    Approved ({approvedLeavesCount})
                  </button>
                  <button
                    onClick={() => setSelectedLeaveFilter('rejected')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedLeaveFilter === 'rejected'
                        ? 'bg-rose-600 text-white'
                        : 'text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30'
                    }`}
                  >
                    Rejected ({rejectedLeavesCount})
                  </button>
                </div>

                <span className="text-[11px] text-slate-400">
                  Showing top {Math.min(5, filteredLeaveList.length)} of {filteredLeaveList.length}
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200/80 dark:border-zinc-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-zinc-950/60 text-slate-500 border-b border-slate-200/80 dark:border-zinc-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Employee</th>
                      <th className="py-2.5 px-3 font-semibold">Leave Type</th>
                      <th className="py-2.5 px-3 font-semibold">Duration / Dates</th>
                      <th className="py-2.5 px-3 font-semibold">Reason</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {filteredLeaveList.slice(0, 5).map((l: any, idx: number) => {
                      const isPending = ['pending', 'pending_manager', 'pending_hr'].includes((l.status || '').toLowerCase());
                      const isApproved = (l.status || '').toLowerCase() === 'approved';
                      const empName = l.employee?.user?.name || l.employeeName || l.name || 'Employee';
                      const empCode = l.employee?.employeeCode || l.employeeCode || `EMP-${100 + idx}`;
                      const empAvatar = l.employee?.user?.avatar || l.avatar;
                      const empDept = l.employee?.department || l.department || 'General';

                      return (
                        <tr key={l.id || idx} className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <Avatar src={empAvatar} name={empName} className="w-7 h-7 rounded-full text-xs" />
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white leading-tight truncate">{empName}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{empCode} • {empDept}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                              {l.type || l.leaveType || 'Casual Leave'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium text-slate-800 dark:text-zinc-200">
                              {formatDate(l.startDate, 'short')} - {formatDate(l.endDate, 'short')}
                            </span>
                            <span className="text-[10px] text-slate-400 ml-1.5 font-bold">({l.days || 1}d)</span>
                          </td>
                          <td className="py-2.5 px-3 max-w-[180px] truncate text-slate-600 dark:text-zinc-400" title={l.reason}>
                            {l.reason || 'Personal leave request'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isPending
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200'
                                  : isApproved
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200'
                              }`}
                            >
                              {isPending ? 'Pending Review' : isApproved ? 'Approved' : 'Rejected'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {isPending ? (
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => {
                                    if (approveLeaveRequest) {
                                      approveLeaveRequest(l.id);
                                      showToast(`Approved leave for ${empName}`);
                                    }
                                  }}
                                  className="p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900 dark:text-emerald-300 transition-colors cursor-pointer"
                                  title="Approve Leave"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    if (openRejectLeaveModal) {
                                      openRejectLeaveModal(l.id);
                                    }
                                  }}
                                  className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:hover:bg-rose-900 dark:text-rose-300 transition-colors cursor-pointer"
                                  title="Reject Leave"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setActiveTab('leaves')}
                                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                              >
                                View
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredLeaveList.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                          No leave applications found in this category.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* 3. FINANCE DATA (CTC, Deductions Table & Net Take-Home)  */}
          {/* ======================================================== */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400">
                    <CreditCard className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    3. Workforce Finance, CTC & Deduction Architecture
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100/80 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800">
                    {financeData.period}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Gross Cost-to-Company (CTC), itemized statutory & festival deductions, and verified net salary disbursements
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('payroll')}
                  className="text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-teal-600 dark:hover:text-teal-400 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Open Payroll Console</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 3 Top Financial Highlight Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* 1. Monthly CTC */}
              <div className="p-5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/60 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300">TOTAL MONTHLY CTC</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                      Gross + ER PF
                    </span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 tabular-nums tracking-tight">
                    ₹{financeData.ctc.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="pt-3 border-t border-indigo-200/60 dark:border-indigo-800/40 mt-3 flex items-center justify-between text-xs text-indigo-900 dark:text-indigo-300 font-medium">
                  <span>Annualized Run</span>
                  <span className="font-bold text-slate-900 dark:text-white">₹{((financeData.ctc * 12) / 10000000).toFixed(2)} Cr</span>
                </div>
              </div>

              {/* 2. Total Deductions */}
              <div className="p-5 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-300">TOTAL DEDUCTIONS</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                      Statutory & Funds
                    </span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 tabular-nums tracking-tight">
                    ₹{financeData.totalDeductions.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="pt-3 border-t border-amber-200/60 dark:border-amber-800/40 mt-3 flex items-center justify-between text-xs text-amber-900 dark:text-amber-300 font-medium">
                  <span>Deduction Rate</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    {financeData.gross > 0 ? ((financeData.totalDeductions / financeData.gross) * 100).toFixed(1) : 0}% of Gross
                  </span>
                </div>
              </div>

              {/* 3. Net Take-Home */}
              <div className="p-5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/60 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">NET TAKE-HOME PAY</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                      Disbursed
                    </span>
                  </div>
                  <p className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums tracking-tight">
                    ₹{financeData.net.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="pt-3 border-t border-emerald-200/60 dark:border-emerald-800/40 mt-3 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-300 font-medium">
                  <span>Take-Home Ratio</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {financeData.gross > 0 ? ((financeData.net / financeData.gross) * 100).toFixed(1) : 0}% of Gross
                  </span>
                </div>
              </div>
            </div>

            {/* DEDUCTION TABLE */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-slate-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Itemized Workforce Deduction Audit Table
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-xs text-slate-600 dark:text-zinc-300 font-medium">
                  Active Headcount: <strong className="text-slate-900 dark:text-white font-semibold">{financeData.headcount}</strong> personnel
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200/90 dark:border-zinc-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-zinc-950/70 text-slate-600 dark:text-zinc-300 border-b border-slate-200 dark:border-zinc-800 font-semibold">
                    <tr>
                      <th className="py-3 px-3.5">Deduction Component</th>
                      <th className="py-3 px-3">Classification</th>
                      <th className="py-3 px-3">Statutory Benchmark & Policy</th>
                      <th className="py-3 px-3.5 text-right font-semibold">Monthly Amount</th>
                      <th className="py-3 px-3 text-right font-semibold">% of CTC</th>
                      <th className="py-3 px-3 text-center font-semibold">Audit Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {/* Row 1: PF Employer */}
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-blue-500" />
                          PF Employer Contribution
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">EPF (3.67%) + EPS (8.33%) statutory company contribution</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800">
                          Employer Statutory
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-zinc-400">
                        12% of Basic Salary (Statutory Mandate)
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums text-sm tracking-tight">
                        ₹{financeData.employerPf.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-zinc-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.employerPf / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          EPFO Compliant
                        </span>
                      </td>
                    </tr>

                    {/* Row 2: PF Employee */}
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-indigo-500" />
                          PF Employee Deduction
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">Deducted from gross salary for employee PF account</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800">
                          Employee Statutory
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-zinc-400">
                        12% of Basic Salary (Withheld & Remitted)
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums text-sm tracking-tight">
                        ₹{financeData.employeePf.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-zinc-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.employeePf / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Withheld
                        </span>
                      </td>
                    </tr>

                    {/* Row 3: Diwali Bonus */}
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          Diwali Bonus Fund Cut / Provision
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">Monthly allocation / deduction for annual festive payout</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800">
                          Festive Savings Fund
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-zinc-400">
                        8.33% Basic Accrual / Configured Monthly Cut
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums text-sm tracking-tight">
                        ₹{financeData.diwaliBonus.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-zinc-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.diwaliBonus / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Escrow Accrued
                        </span>
                      </td>
                    </tr>

                    {/* Row 4: Professional Tax (PT) */}
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-purple-500" />
                          Professional Tax (PT)
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">State tax deduction under Indian state tax slabs</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800">
                          State Statutory
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-zinc-400">
                        ₹200 / Month Standard Statutory Slab
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums text-sm tracking-tight">
                        ₹{financeData.pt.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-zinc-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.pt / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Tax Compliant
                        </span>
                      </td>
                    </tr>

                    {/* Row 5: Other Deductions */}
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-slate-500" />
                          Other Deductions (TDS, Loan EMI & LOP)
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">TDS income tax withholding, active loan EMIs, and unapproved absence LOP</p>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border border-slate-200/60 dark:border-zinc-700">
                          Tax, Loans & Recoveries
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-zinc-400">
                        Income Tax Act TDS + Active Loan EMIs + Unapproved Absences
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums text-sm tracking-tight">
                        ₹{financeData.otherDeductions.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-zinc-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.otherDeductions / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Settled
                        </span>
                      </td>
                    </tr>

                    {/* Summary Row 1: TOTAL DEDUCTIONS */}
                    <tr className="bg-amber-50/50 dark:bg-amber-950/20 font-bold border-t-2 border-slate-200 dark:border-zinc-700">
                      <td className="py-3.5 px-3.5 text-slate-900 dark:text-white text-xs font-bold uppercase tracking-wider" colSpan={3}>
                        TOTAL DEDUCTIONS FROM PAYROLL
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-bold text-amber-700 dark:text-amber-400 tabular-nums text-base tracking-tight">
                        ₹{financeData.totalDeductions.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.totalDeductions / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                          Verified
                        </span>
                      </td>
                    </tr>

                    {/* Summary Row 2: NET TAKE-HOME PAY */}
                    <tr className="bg-emerald-50/70 dark:bg-emerald-950/30 font-bold border-t border-emerald-200/80 dark:border-emerald-800/60">
                      <td className="py-3.5 px-3.5 text-emerald-950 dark:text-emerald-200 text-xs font-bold uppercase tracking-wider" colSpan={3}>
                        NET TAKE-HOME SALARY (DISBURSED TO WORKFORCE)
                      </td>
                      <td className="py-3.5 px-3.5 text-right font-black text-emerald-700 dark:text-emerald-400 tabular-nums text-base sm:text-lg tracking-tight">
                        ₹{financeData.net.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {financeData.ctc > 0 ? ((financeData.net / financeData.ctc) * 100).toFixed(1) : 0}%
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">
                          100% Payout
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* 4. ALL OTHER THINGS RELATED TO HRMS                      */}
          {/* ======================================================== */}
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                <Building2 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  4. HRMS Operations, Department Roster & Hardware Telemetry
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Departmental capacity, biometric machine sync, executive tasks, and personnel master directory
                </p>
              </div>
            </div>

            {/* 2-Column Grid: Departments & Telemetry + Tasks */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Card 1: Department Distribution */}
              <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-500" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Department Allocation ({departmentsList.length} Units)
                    </h3>
                  </div>
                  <button
                    onClick={() => setActiveViewTab('departments')}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    View All Units →
                  </button>
                </div>

                <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
                  {departmentsList.slice(0, 6).map((dept: any, idx: number) => {
                    const headcount = dept.membersCount || 0;
                    const pct = Math.min(100, Math.round((headcount / departmentsTotalHeadcount) * 100));
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-zinc-200 truncate max-w-[180px]">
                            {dept.name}
                          </span>
                          <span className="text-slate-500 font-mono text-[11px] tabular-nums">
                            {headcount} staff • {pct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-slate-900 dark:bg-white rounded-full transition-all"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Card 2: Biometric & Face-Kiosk Hardware Status */}
              <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-3.5 flex flex-col justify-between">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-slate-500" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Hardware & Biometric Machine Telemetry
                    </h3>
                  </div>
                  <button
                    onClick={() => setActiveTab('integrations')}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    Manage Nodes →
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/70 dark:border-zinc-700/60">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-zinc-400">Branch Sync</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <p className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      6 / 6
                    </p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                      100% Nodes Online
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/70 dark:border-zinc-700/60">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-zinc-400">Face Kiosk Auth</span>
                      <ScanFace className="w-3.5 h-3.5 text-sky-500" />
                    </div>
                    <p className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                      {faceSummary?.enrolledCount ?? 26}
                    </p>
                    <p className="text-[10px] text-sky-600 dark:text-sky-400 font-medium mt-0.5">
                      {faceSummary?.unenrolledCount ?? 94} Pending Registration
                    </p>
                  </div>
                </div>

                {/* Interactive Executive Checklist */}
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">Executive Action Checklist</span>
                  <div className="space-y-1.5 max-h-[140px] overflow-y-auto">
                    {tasks.slice(0, 3).map((task) => (
                      <div
                        key={task.id}
                        onClick={() => toggleTask(task.id)}
                        className="p-2 rounded-lg border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800/40 flex items-center justify-between cursor-pointer text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={task.completed}
                            onChange={() => toggleTask(task.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-3.5 h-3.5 rounded accent-slate-900 cursor-pointer"
                          />
                          <span className={`truncate ${task.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-zinc-200 font-medium'}`}>
                            {task.title}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 shrink-0 ml-2">
                          {task.due}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Assigned Interviews Hero Widget (shown if admin has interviews) */}
            <MyInterviewsCard />
          </div>

          {/* ======================================================== */}
          {/* 5. DAILY ACTIVITY REPORTS (DAR) TRACKING & COMPLIANCE    */}
          {/* ======================================================== */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                    <FileText className="w-4 h-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    5. Daily Activity Reports (DAR) Tracking & Compliance
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100/80 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    Cutoff: 11:59 PM
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                  Individual work log submissions, verification status, supervisor reviews, and departmental compliance
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('dar')}
                  className="text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Open DAR Register & Review</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* DAR Primary Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Submitted Today */}
              <div
                onClick={() => setActiveTab('dar')}
                className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-800/50 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-800 dark:text-blue-300">SUBMITTED TODAY</span>
                  <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {overview?.dar?.submittedToday ?? 0}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    / {overview?.dar?.expectedToday ?? totalEmployeesCount}
                  </span>
                </div>
                <div className="mt-2 text-[11px] text-blue-700 dark:text-blue-400 font-semibold">
                  {overview?.dar?.complianceRate ?? 0}% on-time submission rate
                </div>
              </div>

              {/* Pending / Missing Today */}
              <div
                onClick={() => setActiveTab('dar')}
                className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300">PENDING SUBMISSION</span>
                  <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {overview?.dar?.notSubmitted ?? 0}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    employees
                  </span>
                </div>
                <div className="mt-2 text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                  Awaiting 11:59 PM IST cutoff
                </div>
              </div>

              {/* Late Submissions */}
              <div
                onClick={() => setActiveTab('dar')}
                className="p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-rose-800 dark:text-rose-300">LATE SUBMISSIONS</span>
                  <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {overview?.dar?.late ?? 0}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    past cutoff
                  </span>
                </div>
                <div className="mt-2 text-[11px] text-rose-700 dark:text-rose-400 font-semibold">
                  Submitted after 24h window
                </div>
              </div>

              {/* Rejected / Needs Revision */}
              <div
                onClick={() => setActiveTab('dar')}
                className="p-4 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-800/50 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-purple-800 dark:text-purple-300">REJECTED / REVISION</span>
                  <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/50 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform">
                    <XCircle className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {overview?.dar?.rejected ?? 0}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 ml-1.5">
                    reports
                  </span>
                </div>
                <div className="mt-2 text-[11px] text-purple-700 dark:text-purple-400 font-semibold">
                  Awaiting employee re-submission
                </div>
              </div>
            </div>

            {/* Recent Submissions & 7-Day Trend */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
              {/* Latest Submissions List (2 cols) */}
              <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-800/20 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">Recent DAR Submissions</span>
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">Real-time individual filings</span>
                </div>
                {overview?.dar?.latestSubmissions && overview.dar.latestSubmissions.length > 0 ? (
                  <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {overview.dar.latestSubmissions.slice(0, 5).map((sub: any) => (
                      <div key={sub.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar src={sub.avatar} name={sub.employeeName} className="w-7 h-7 rounded-full shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {sub.employeeName}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                              {sub.employeeCode} • {sub.department}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-mono text-slate-600 dark:text-zinc-300">
                            {sub.totalHoursWorked || 8} hrs
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            sub.status === 'approved' || sub.status === 'reviewed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : sub.status === 'late'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : sub.status === 'rejected'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}>
                            {sub.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400 dark:text-zinc-500">
                    No Daily Activity Reports filed yet today.
                  </div>
                )}
              </div>

              {/* 7-Day Compliance Trend (1 col) */}
              <div className="p-4 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/40 dark:bg-zinc-800/20 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">7-Day Submission Trend</span>
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    {overview?.dar?.complianceRate ?? 0}% Today
                  </span>
                </div>
                <div className="space-y-2 pt-1">
                  {overview?.dar?.trend && overview.dar.trend.length > 0 ? (
                    overview.dar.trend.map((t: any) => (
                      <div key={t.date} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono text-slate-600 dark:text-zinc-400">{t.date.slice(5)}</span>
                          <span className="font-bold text-slate-800 dark:text-zinc-200">{t.submitted} reports ({t.complianceRate}%)</span>
                        </div>
                        <div className="w-full bg-slate-200/70 dark:bg-zinc-700/50 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-blue-600 dark:bg-blue-500 h-full rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(100, t.complianceRate)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-6 text-center text-xs text-slate-400 dark:text-zinc-500">
                      Trend analytics will appear once logs are submitted.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* D. BOTTOM FULL-WIDTH WORKFORCE TABLE                     */}
          {/* ======================================================== */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  Workforce Employee Directory
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Showing active personnel roster, departments, and credentials
                </p>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadTemplate}
                  className="h-8 px-3 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Format (.CSV)</span>
                </button>
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                  className="h-8 px-3.5 bg-[#111214] hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#A3E635]" />
                  <span>Add Employee</span>
                </button>
              </div>
            </div>

            {/* Toolbar: Search + Filters */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 flex-1 max-w-sm">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    placeholder="Search employee name, code, email, department..."
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-slate-400 transition-all"
                  />
                </div>

                <div className="relative">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-8 pl-8 pr-3 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-300 outline-none cursor-pointer"
                  >
                    <option value="all">All Roles</option>
                    <option value="super_admin">Super Admin</option>
                    <option value="hr_manager">HR Manager</option>
                    <option value="department_manager">Dept Manager</option>
                    <option value="employee">Employee</option>
                  </select>
                  <Filter className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto border-t border-slate-100 dark:border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-500 font-semibold">
                    <th className="py-3 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={selectedEmployees.length === filteredUsers.length && filteredUsers.length > 0}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded accent-slate-900 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Code</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Designation</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3">Branch</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {filteredUsers.slice(0, 10).map((user: any, idx: number) => {
                    const isSelected = selectedEmployees.includes(user.id);
                    const isSuper = user.role_name === 'super_admin' || user.role === 'super_admin';
                    const isHR = user.role_name === 'hr_manager' || user.role === 'hr_manager';
                    const isMgr = user.role_name === 'department_manager' || user.role === 'department_manager';

                    return (
                      <tr
                        key={user.id || idx}
                        className={`h-14 transition-colors ${
                          isSelected ? 'bg-slate-50/80 dark:bg-zinc-800/40' : 'hover:bg-slate-50/60 dark:hover:bg-zinc-800/30'
                        }`}
                      >
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectEmployee(user.id)}
                            className="w-4 h-4 rounded accent-slate-900 cursor-pointer"
                          />
                        </td>

                        {/* Employee Identity */}
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={user.avatar}
                              name={user.name}
                              className="w-8 h-8 rounded-full shrink-0 ring-1 ring-slate-200 dark:ring-zinc-700"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white leading-tight truncate">
                                {user.name}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-zinc-300 tabular-nums">
                          {user.employee_code || `EMP-${1000 + idx}`}
                        </td>

                        <td className="py-3 px-3 font-medium text-slate-800 dark:text-zinc-200">
                          {user.department}
                        </td>

                        <td className="py-3 px-3 text-slate-600 dark:text-zinc-400 font-medium">
                          {user.designation}
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
                              isSuper
                                ? 'bg-[#111214] text-white'
                                : isHR
                                ? 'bg-[#A3E635] text-[#111214]'
                                : isMgr
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {user.role_display || user.role_name || 'Employee'}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-slate-500 font-medium">
                          {user.branch || 'Head Office'}
                        </td>

                        <td className="py-3 px-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400">
                            Active
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => viewEmployeeDetail(user)}
                            className="px-3 py-1.5 text-xs font-bold bg-[#111214] hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-[#111214] rounded-lg shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1 active:scale-95"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination / Summary */}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100 dark:border-zinc-800">
              <span>Showing {Math.min(10, filteredUsers.length)} of {usersList.length} employees</span>
              <button
                onClick={() => setActiveViewTab('employees')}
                className="text-slate-700 dark:text-zinc-300 font-semibold hover:underline"
              >
                View Full Roster ({usersList.length}) →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB: FULL EMPLOYEE DIRECTORY & BULK ADD --- */}
      {activeViewTab === 'employees' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 shadow-2xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Workforce Employee Directory
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Manage all active staff, provision single employee accounts, or bulk import via Excel file
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleDownloadTemplate}
                className="px-4 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Template (.CSV)</span>
              </button>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                className="px-4 py-2 bg-[#111214] hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#A3E635]" />
                <span>Add Employee / Bulk Excel</span>
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee name, work email, code, department..."
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-xl text-xs font-bold text-slate-700 dark:text-zinc-200 outline-none cursor-pointer"
              >
                <option value="all">All Roles</option>
                <option value="super_admin">Super Admin</option>
                <option value="hr_manager">HR Manager</option>
                <option value="department_manager">Dept Manager</option>
                <option value="employee">Employee</option>
              </select>
            </div>
          </div>

          {/* Full Table */}
          <div className="border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Designation</th>
                    <th className="p-3.5">Role</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {filteredUsers.map((user: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={user.avatar}
                            name={user.name}
                            className="w-8 h-8 rounded-full shrink-0"
                          />
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white text-xs">{user.name}</p>
                            <p className="text-[11px] text-slate-400">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono font-bold text-slate-700 dark:text-zinc-300">
                        {user.employee_code || `EMP-${1000 + idx}`}
                      </td>
                      <td className="p-3.5 font-medium">{user.department}</td>
                      <td className="p-3.5 text-slate-500">{user.designation}</td>
                      <td className="p-3.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800">
                          {user.role_display || user.role_name || 'Employee'}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Active
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => viewEmployeeDetail(user)}
                          className="px-3 py-1.5 text-xs font-bold bg-[#111214] hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-[#111214] rounded-lg shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1 active:scale-95"
                        >
                          View Dossier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB: ORG HIERARCHY TREE --- */}
      {activeViewTab === 'hierarchy' && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-6 shadow-2xs">
          <React.Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading organizational hierarchy...</div>}>
            <HierarchyView />
          </React.Suspense>
        </div>
      )}

      {/* --- TAB: DEPARTMENTS MANAGEMENT --- */}
      {activeViewTab === 'departments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Corporate Departments
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Departmental headcount allocation and manpower split
              </p>
            </div>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, createDepartment: true }))}
              className="h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>+ Create Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departmentsList.map((dept: any, idx: number) => {
              const headcount = dept.membersCount || 0;
              const pct = Math.min(100, Math.round((headcount / departmentsTotalHeadcount) * 100));

              return (
                <div
                  key={idx}
                  className="p-5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 shadow-2xs flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[11px] font-bold bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 px-2 py-0.5 rounded border border-slate-200/60 dark:border-zinc-700">
                        {dept.code}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {dept.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                      HOD: <span className="font-semibold text-slate-800 dark:text-zinc-200">{dept.hod || 'Appointed Director'}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Headcount</span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">{headcount} Staff</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-slate-900 dark:bg-white rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Attendance Drill-Down Modal */}
      {attendanceModalTab && (
        <React.Suspense fallback={null}>
          <TodayAttendanceModal
            isOpen={true}
            onClose={() => setAttendanceModalTab(null)}
            metrics={dailyWorkforceMetrics}
            initialTab={attendanceModalTab}
            onViewEmployeeDetail={viewEmployeeDetail}
            onNavigateTab={setActiveTab}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export default SuperAdminDashboard;
