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
  Briefcase,
  Calendar,
  Filter,
  Plus,
  Info,
  Palmtree,
  Coins,
  ShieldAlert,
  ScanFace,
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
} from '../../hooks/useHRMSQueries';
import { formatDate, formatCurrency, formatCurrencyShort, formatPercent, formatStatusLabel } from '../../utils/formatters';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { calculateDailyWorkforceMetrics } from '../../utils/dashboardPayrollMetrics';
import { DailyWorkforcePayrollCards } from './DailyWorkforcePayrollCards';
import { WorkforceOverview } from './WorkforceOverview';
import { MyInterviewsCard } from './MyInterviewsCard';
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
  } = useHRMS();

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const { data: dbDepartments = [] } = useDepartmentsQuery();
  const { data: dbEmployees = [] } = useEmployeesQuery();
  const { data: dbAdminUsers = [] } = useAdminUsersQuery();
  const { data: dbTodayAttendance = [] } = useAttendanceQuery({ startDate: todayStr, endDate: todayStr });
  const { data: dbRecentAttendance = [] } = useAttendanceQuery({ take: 100 });
  const { data: dbAttendanceStats } = useAttendanceStatsQuery();
  const { data: dbLeaves = [] } = useLeaveRequestsQuery();
  const { data: faceSummary } = useFaceSummaryQuery();
  const { data: overview } = useDashboardOverviewQuery();

  const leaveList = dbLeaves.length > 0 ? dbLeaves : contextLeaves;

  // Active view tab: 'overview' | 'employees' | 'hierarchy' | 'departments'
  const [activeViewTab, setActiveViewTab] = useState<'overview' | 'employees' | 'hierarchy' | 'departments'>('overview');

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

  const dailyWorkforceMetrics = useMemo(() => {
    const roster =
      dbEmployees.length > 0
        ? dbEmployees
        : dbAdminUsers.length > 0
        ? dbAdminUsers
        : employees.length > 0
        ? employees
        : MASTER_EMPLOYEES;
    const attData = dbTodayAttendance.length > 0 ? dbTodayAttendance : dbRecentAttendance;
    return calculateDailyWorkforceMetrics(roster as any, attData, dbAttendanceStats, leaveList);
  }, [dbEmployees, dbAdminUsers, employees, dbTodayAttendance, dbRecentAttendance, dbAttendanceStats, leaveList]);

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
  const presentEmployeesCount = dailyWorkforceMetrics.presentEmployees;
  const lateEmployeesCount = dailyWorkforceMetrics.lateEmployees;
  const onLeaveEmployeesCount = dailyWorkforceMetrics.onLeaveEmployees;
  const absentEmployeesCount = dailyWorkforceMetrics.absentEmployees;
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

  // Pending leaves count — prefer the server aggregate, then derive from the
  // leave list (pending at any approval stage), then the static fallback.
  const pendingLeavesCount = useMemo(() => {
    if (typeof overview?.leaves?.pending === 'number') return overview.leaves.pending;
    const pending = leaveList.filter((l: any) =>
      ['pending', 'pending_manager', 'pending_hr'].includes(l.status)
    );
    return pending.length > 0 ? pending.length : 3;
  }, [overview, leaveList]);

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
      value: `${lateEmployeesCount} Late • ${absentEmployeesCount} Unpunched`,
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
      {/* 1. TOP HERO BANNER & GOVERNANCE AUDIT CARD (From Image)  */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Blue / Navy Ocean Hero Banner */}
        <div
          className="lg:col-span-8 rounded-[28px] p-7 sm:p-8 relative overflow-hidden shadow-sm flex flex-col justify-between min-h-[250px] text-white"
          style={{
            background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 50%, #075985 100%)',
          }}
        >
          {/* Subtle geometric circles */}
          <div className="absolute right-0 bottom-0 pointer-events-none opacity-20">
            <svg width="260" height="220" viewBox="0 0 260 220" fill="none">
              <circle cx="200" cy="180" r="120" stroke="currentColor" strokeWidth="16" />
              <circle cx="200" cy="180" r="170" stroke="currentColor" strokeWidth="10" />
            </svg>
          </div>

          <div className="z-10">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-black uppercase tracking-widest bg-[#111214] text-white px-3 py-1 rounded-full shadow-xs">
                SUPER ADMIN COMMAND CENTER
              </span>
              <span className="text-xs font-semibold opacity-90 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                Enterprise Production Node v2.6
              </span>
            </div>

            <div className="mt-4">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
                Enterprise Global Governance & Workforce
              </h1>
            </div>
          </div>

          {/* Quick Action Buttons inside Hero */}
          <div className="flex flex-wrap items-center gap-2.5 mt-6 z-10">
            <button
              onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
              className="py-2.5 px-4 sm:px-5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-[#A3E635]" />
              <span>Add Employee (UI / Bulk Excel)</span>
            </button>

            <button
              onClick={handleDownloadTemplate}
              className="py-2.5 px-4 rounded-full bg-white/95 hover:bg-white text-[#111214] font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              title="Download Pre-written Sample Format File (.CSV)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Format File</span>
            </button>

            <button
              onClick={() => setModalState((prev) => ({ ...prev, createDepartment: true }))}
              className="py-2.5 px-4 rounded-full bg-white/30 hover:bg-white/40 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>+ New Department</span>
            </button>

            <button
              onClick={() => setActiveTab('face_auth')}
              className="py-2.5 px-4 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              title="View face-kiosk app enrolled employees and captured photos"
            >
              <ScanFace className="w-3.5 h-3.5" />
              <span>Face-Kiosk Biometrics</span>
            </button>
          </div>
        </div>

        {/* Workforce by Department (Donut Chart) Card */}
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 rounded-[28px] border border-slate-200/90 dark:border-zinc-800 p-6 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Workforce by Department
            </h3>
            <button
              onClick={handleDownloadTemplate}
              className="text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-slate-900 border border-slate-200 dark:border-zinc-700 px-2.5 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          </div>

          {/* Donut Chart Visual */}
          <div className="my-3 flex items-center justify-center relative">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg className="w-44 h-44 -rotate-90" viewBox="0 0 100 100">
                {/* Circle 1: Production (Minimal Blue) */}
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth="13"
                  strokeDasharray={`${circumference * prodPct} ${circumference * (1 - prodPct)}`}
                  strokeDashoffset="0"
                  className="transition-all duration-300"
                >
                  <title>{`Production: ${prodCount} staff (${Math.round(prodPct * 100)}%)`}</title>
                </circle>
                {/* Circle 2: Sales (Minimal Teal) */}
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#0D9488"
                  strokeWidth="13"
                  strokeDasharray={`${circumference * salesPct} ${circumference * (1 - salesPct)}`}
                  strokeDashoffset={-circumference * prodPct}
                  className="transition-all duration-300"
                >
                  <title>{`Sales: ${salesCount} staff (${Math.round(salesPct * 100)}%)`}</title>
                </circle>
                {/* Circle 3: Dispatch (Warm Amber) */}
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="13"
                  strokeDasharray={`${circumference * dispPct} ${circumference * (1 - dispPct)}`}
                  strokeDashoffset={-circumference * (prodPct + salesPct)}
                  className="transition-all duration-300"
                >
                  <title>{`Dispatch: ${dispCount} staff (${Math.round(dispPct * 100)}%)`}</title>
                </circle>
                {/* Circle 4: Others (Neutral Slate) */}
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="13"
                  strokeDasharray={`${circumference * otherPct} ${circumference * (1 - otherPct)}`}
                  strokeDashoffset={-circumference * (prodPct + salesPct + dispPct)}
                  className="transition-all duration-300"
                >
                  <title>{`Other: ${otherCount} staff (${Math.round(otherPct * 100)}%)`}</title>
                </circle>
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="text-2xl font-bold text-slate-900 dark:text-white leading-none tabular-nums">
                  {totalEmployeesCount}
                </span>
                <span className="text-[11px] text-slate-400 font-medium uppercase mt-1 tracking-wider">
                  Staff
                </span>
              </div>
            </div>
          </div>

          {/* Bottom 4-Column Legend matching screenshot */}
          <div className="grid grid-cols-4 gap-1.5 pt-3 border-t border-slate-100 dark:border-zinc-800 text-center">
            <div title={`Production: ${prodCount} staff`}>
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#3B82F6] shrink-0" />
                <span>PROD</span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{prodCount}</p>
            </div>
            <div title={`Sales: ${salesCount} staff`}>
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#0D9488] shrink-0" />
                <span>SALES</span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{salesCount}</p>
            </div>
            <div title={`Dispatch: ${dispCount} staff`}>
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#F59E0B] shrink-0" />
                <span>DISP</span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{dispCount}</p>
            </div>
            <div title={`Other: ${otherCount} staff`}>
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 dark:text-zinc-400 font-bold uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#94A3B8] shrink-0" />
                <span>OTHER</span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{otherCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. SUB-NAVIGATION PILL TABS (From Screenshot)            */}
      {/* ======================================================== */}
      <div className="flex items-center gap-2 p-1.5 bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl shadow-2xs overflow-x-auto">
        <button
          onClick={() => setActiveViewTab('overview')}
          className={`py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
            activeViewTab === 'overview'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Executive Governance</span>
        </button>

        <button
          onClick={() => setActiveViewTab('employees')}
          className={`py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
            activeViewTab === 'employees'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Employee Directory & Bulk Add</span>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-sky-500 text-white tabular-nums">
            {totalEmployeesCount}
          </span>
        </button>

        <button
          onClick={() => setActiveViewTab('hierarchy')}
          className={`py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
            activeViewTab === 'hierarchy'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <FolderTree className="w-3.5 h-3.5" />
          <span>Org Hierarchy Tree</span>
        </button>

        <button
          onClick={() => setActiveViewTab('departments')}
          className={`py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
            activeViewTab === 'departments'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Departments Management</span>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-200 tabular-nums">
            {departmentsList.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('face_auth')}
          className="py-2 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition-all cursor-pointer text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-emerald-500/20"
          title="Face-Kiosk app enrolled vs unenrolled employees"
        >
          <ScanFace className="w-3.5 h-3.5" />
          <span>Face-Kiosk Biometrics</span>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500 text-white tabular-nums">
            {faceSummary?.enrolledCount ?? 26} Enrolled
          </span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 3. CONDITIONAL TAB VIEW RENDERING                        */}
      {/* ======================================================== */}

      {activeViewTab === 'overview' && (
        <div className="space-y-6">
          {/* Assigned Interviews Hero Widget (shown only if admin has interview assignments) */}
          <MyInterviewsCard />

          {/* ======================================================== */}
          {/* A. WORKFORCE OVERVIEW (Replaced UI from Reference Design)*/}
          {/* ======================================================== */}
          <WorkforceOverview
            metrics={dailyWorkforceMetrics}
            branchCount={overview?.branches?.count ?? 6}
            pendingLeavesCount={pendingLeavesCount}
            monthlyCTC={overview?.payroll?.totalGrossFormatted ?? '₹1.84 crore'}
            ctcPeriod={overview?.payroll?.period ?? 'Sep run · 30 Sep'}
            newJoinersCount={overview?.newJoiners?.thisMonth ?? 6}
            onViewEmployeeDetail={viewEmployeeDetail}
            onNavigateTab={(tab) => {
              if (tab === 'employees') setActiveViewTab('employees');
              else setActiveTab(tab);
            }}
            onViewAllStaff={() => setActiveViewTab('employees')}
          />

          {/* ======================================================== */}
          {/* C. EXECUTIVE GOVERNANCE & ATTENDANCE PIPELINE (50% - 50%) */}
          {/* ======================================================== */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Card 1: Executive Tasks & Governance Sign-offs */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Executive Governance Tasks
                  </h3>
                  <Info className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                  className="text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:text-slate-900 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Task</span>
                </button>
              </div>

              {/* Tasks List */}
              <div className="space-y-2.5 my-1">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => toggleTask(task.id)}
                    className="p-3 rounded-lg border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 transition-colors flex items-start gap-3 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTask(task.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-4 h-4 mt-0.5 rounded accent-slate-900 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-bold leading-tight truncate ${
                          task.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {task.subtitle}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            task.priority === 'High'
                              ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                              : task.priority === 'Medium'
                              ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                          }`}
                        >
                          {task.priority}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {task.due}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 2: Attendance & Shift Pipeline */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-xl p-5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Attendance & Shift Pipeline
                  </h3>
                  <Info className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <button
                  onClick={() => setAttendanceModalTab('total')}
                  className="text-xs text-slate-500 hover:text-slate-800 transition-colors"
                >
                  View Details
                </button>
              </div>

              {/* Vertical arrangement: Donut Circle Graph on top, breakdown data list below */}
              <div className="flex flex-col items-center">
                {/* Donut Circle Graph */}
                <div className="relative w-36 h-36 my-2 flex items-center justify-center">
                  <svg className="w-36 h-36 -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={attRadius}
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-100 dark:text-zinc-800"
                      strokeWidth="11"
                    />
                    {/* Circle 1: Present (Emerald) */}
                    <circle
                      cx="50"
                      cy="50"
                      r={attRadius}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="11"
                      strokeDasharray={`${attCircumference * attPresentPct} ${attCircumference * (1 - attPresentPct)}`}
                      strokeDashoffset="0"
                    />
                    {/* Circle 2: Late (Amber) */}
                    <circle
                      cx="50"
                      cy="50"
                      r={attRadius}
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="11"
                      strokeDasharray={`${attCircumference * attLatePct} ${attCircumference * (1 - attLatePct)}`}
                      strokeDashoffset={-attCircumference * attPresentPct}
                    />
                    {/* Circle 3: Approved Leaves (Sky) */}
                    <circle
                      cx="50"
                      cy="50"
                      r={attRadius}
                      fill="none"
                      stroke="#0EA5E9"
                      strokeWidth="11"
                      strokeDasharray={`${attCircumference * attLeavePct} ${attCircumference * (1 - attLeavePct)}`}
                      strokeDashoffset={-attCircumference * (attPresentPct + attLatePct)}
                    />
                    {/* Circle 4: Absent (Rose) */}
                    <circle
                      cx="50"
                      cy="50"
                      r={attRadius}
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="11"
                      strokeDasharray={`${attCircumference * attAbsentPct} ${attCircumference * (1 - attAbsentPct)}`}
                      strokeDashoffset={-attCircumference * (attPresentPct + attLatePct + attLeavePct)}
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-black text-slate-900 dark:text-white leading-none tabular-nums">
                      {targetPct}%
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                      On-Time
                    </span>
                  </div>
                </div>

                {/* Stages List Below */}
                <div className="w-full space-y-2.5 mt-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
                  <div
                    onClick={() => setAttendanceModalTab('present')}
                    className="flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          Present On-Time
                        </p>
                        <p className="text-[10px] text-slate-400">{presentEmployeesCount} staff • {Math.round(attPresentPct * 100)}% On-Time</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-28">
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round(attPresentPct * 100)}%` }} />
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums">{Math.round(attPresentPct * 100)}%</span>
                    </div>
                  </div>

                  <div
                    onClick={() => setAttendanceModalTab('late')}
                    className="flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                          Late Arrivals
                        </p>
                        <p className="text-[10px] text-slate-400">{lateEmployeesCount} staff • After 09:30 AM</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-28">
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.max(5, Math.round(attLatePct * 100))}%` }} />
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums">{(attLatePct * 100).toFixed(1)}%</span>
                    </div>
                  </div>

                  <div
                    onClick={() => setAttendanceModalTab('on_leave')}
                    className="flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                          Approved Leaves
                        </p>
                        <p className="text-[10px] text-slate-400">{onLeaveEmployeesCount} staff • {(attLeavePct * 100).toFixed(1)}% Off</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-28">
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-sky-500 rounded-full" style={{ width: `${Math.round(attLeavePct * 100)}%` }} />
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums">{(attLeavePct * 100).toFixed(0)}%</span>
                    </div>
                  </div>

                  <div
                    onClick={() => setAttendanceModalTab('absent')}
                    className="flex items-center justify-between text-xs cursor-pointer group p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                          Absent / Unpunched
                        </p>
                        <p className="text-[10px] text-slate-400">{absentEmployeesCount} staff • {(attAbsentPct * 100).toFixed(1)}% Off</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-28">
                      <div className="flex-1 h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-rose-500 rounded-full" style={{ width: `${Math.round(attAbsentPct * 100)}%` }} />
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 w-8 text-right tabular-nums">{Math.round(attAbsentPct * 100)}%</span>
                    </div>
                  </div>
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
