import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  CalendarCheck,
  CreditCard,
  Briefcase,
  TrendingUp,
  ArrowUpRight,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
  FileText,
  Sparkles,
  Search,
  Filter,
  Mail,
  Phone,
  MapPin,
  Building,
  ShieldCheck,
  UserPlus,
  UserMinus,
  RefreshCw,
  GitFork,
  Lock,
  Key,
  Smartphone,
  LayoutGrid,
  List,
  Calendar,
  X,
  Award,
  CheckCircle,
  CalendarPlus,
} from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { SectionLoader } from '../common/Loader';
import { Badge } from '../common/Badge';
import { Avatar } from '../common/Avatar';
import { PaginationControl } from '../common/PaginationControl';
import { useDebounce } from '../../hooks/useDebounce';
import { employeeService, BackendEmployee } from '../../services/api';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { ManageUserRoleModal } from '../modals/ManageUserRoleModal';
import { ResetPasswordModal } from '../modals/ResetPasswordModal';
import { LetterWizardModal } from '../modals/LetterWizardModal';
import { MobilePunchAccessModal } from '../modals/MobilePunchAccessModal';

import { getEmployeesUnderManager, getColleaguesForEmployee, normalizeDeptName, canViewEmployeeProfile, getActiveEmployees, isEmployeeActive } from '../../utils/employeeScoping';
import { formatDate, formatStatusLabel, getStatusBadgeTheme } from '../../utils/formatters';

function formatJoinDate(dateStr?: string): string {
  if (!dateStr) return 'Active';
  return formatDate(dateStr, 'monthYear');
}

function formatDepartment(dept?: string): string {
  if (!dept) return 'General';
  return dept
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getDeptTheme(dept?: string) {
  const d = (dept || '').toUpperCase();
  if (d.includes('MANAGEMENT') || d.includes('DIRECTOR') || d.includes('EXEC')) {
    return {
      bg: 'bg-purple-50 dark:bg-purple-950/30',
      text: 'text-purple-700 dark:text-purple-300',
      border: 'border-purple-200 dark:border-purple-800/60',
      dot: 'bg-purple-500',
      banner: 'from-purple-500/10 via-slate-50 to-white dark:from-purple-950/20 dark:via-transparent dark:to-transparent',
    };
  }
  if (d.includes('SALES') || d.includes('MARKETING')) {
    return {
      bg: 'bg-amber-50 dark:bg-amber-950/30',
      text: 'text-amber-700 dark:text-amber-300',
      border: 'border-amber-200 dark:border-amber-800/60',
      dot: 'bg-amber-500',
      banner: 'from-amber-500/10 via-slate-50 to-white dark:from-amber-950/20 dark:via-transparent dark:to-transparent',
    };
  }
  if (d.includes('PROD') || d.includes('PLANT') || d.includes('OPERATION')) {
    return {
      bg: 'bg-emerald-50 dark:bg-emerald-950/30',
      text: 'text-emerald-700 dark:text-emerald-300',
      border: 'border-emerald-200 dark:border-emerald-800/60',
      dot: 'bg-emerald-500',
      banner: 'from-emerald-500/10 via-slate-50 to-white dark:from-emerald-950/20 dark:via-transparent dark:to-transparent',
    };
  }
  if (d.includes('IT') || d.includes('TECH') || d.includes('DEV') || d.includes('SUPPORT')) {
    return {
      bg: 'bg-sky-50 dark:bg-sky-950/30',
      text: 'text-sky-700 dark:text-sky-300',
      border: 'border-sky-200 dark:border-sky-800/60',
      dot: 'bg-sky-500',
      banner: 'from-sky-500/10 via-slate-50 to-white dark:from-sky-950/20 dark:via-transparent dark:to-transparent',
    };
  }
  if (d.includes('FINANCE') || d.includes('ACCOUNT')) {
    return {
      bg: 'bg-teal-50 dark:bg-teal-950/30',
      text: 'text-teal-700 dark:text-teal-300',
      border: 'border-teal-200 dark:border-teal-800/60',
      dot: 'bg-teal-500',
      banner: 'from-teal-500/10 via-slate-50 to-white dark:from-teal-950/20 dark:via-transparent dark:to-transparent',
    };
  }
  if (d.includes('HR') || d.includes('HUMAN')) {
    return {
      bg: 'bg-rose-50 dark:bg-rose-950/30',
      text: 'text-rose-700 dark:text-rose-300',
      border: 'border-rose-200 dark:border-rose-800/60',
      dot: 'bg-rose-500',
      banner: 'from-rose-500/10 via-slate-50 to-white dark:from-rose-950/20 dark:via-transparent dark:to-transparent',
    };
  }
  return {
    bg: 'bg-slate-100 dark:bg-white/5',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-white/10',
    dot: 'bg-slate-400',
    banner: 'from-slate-500/10 via-slate-50 to-white dark:from-white/5 dark:via-transparent dark:to-transparent',
  };
}

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    activeRole,
    leaveRequests,
    approveLeaveRequest,
    rejectLeaveRequest,
    openRejectLeaveModal,
    attendanceRecords,
    candidates,
    setActiveTab,
    setModalState,
    showToast,
    viewEmployeeDetail,
    openExitEmployeeModal,
  } = useHRMS();

  const [activeSubTab, setActiveSubTab] = useState<'directory' | 'overview'>('directory');
  const [employees, setEmployees] = useState<BackendEmployee[]>(MASTER_EMPLOYEES);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedUserForRole, setSelectedUserForRole] = useState<any | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [resetPasswordEmp, setResetPasswordEmp] = useState<BackendEmployee | null>(null);
  const [isMobilePunchModalOpen, setIsMobilePunchModalOpen] = useState(false);

  // Letter Wizard Modal State
  const [letterModal, setLetterModal] = useState<{
    isOpen: boolean;
    type: 'offer' | 'appointment' | 'confirmation' | 'termination';
    employeeId?: string;
    candidateName?: string;
  }>({ isOpen: false, type: 'appointment' });

  // Confirm Probation Modal State
  const [confirmProbationModal, setConfirmProbationModal] = useState<{
    isOpen: boolean;
    employee: any | null;
    notes: string;
    isSubmitting: boolean;
  }>({ isOpen: false, employee: null, notes: '', isSubmitting: false });

  // Extend Probation Modal State
  const [extendProbationModal, setExtendProbationModal] = useState<{
    isOpen: boolean;
    employee: any | null;
    months: number;
    reason: string;
    isSubmitting: boolean;
  }>({ isOpen: false, employee: null, months: 1, reason: '', isSubmitting: false });

  // Helper functions for probation
  const isEmployeeProbation = (emp: any) =>
    emp.probationStatus === 'probation' ||
    emp.confirmationStatus === 'probation' ||
    emp.isProbation === true ||
    emp.status === 'probation';

  const getProbationDaysLeft = (emp: any): number | null => {
    const end = emp.probationEndDate || emp.probation_end_date;
    if (!end) return null;
    const endDate = new Date(end);
    const now = new Date();
    const diffTime = endDate.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Role-based scope filter
  // Dept Manager defaults to 'my_team' (employees under manager)
  // Employee defaults to 'my_colleagues' (department colleagues)
  // HR/Super Admin defaults to 'all' (all 107 enterprise employees)
  const [viewScope, setViewScope] = useState<'my_team' | 'my_colleagues' | 'all'>(
    activeRole === 'department_manager'
      ? 'my_team'
      : activeRole === 'employee'
      ? 'my_colleagues'
      : 'all'
  );

  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      const res = await employeeService.getEmployees({
        department: selectedDept !== 'all' ? selectedDept : undefined,
        status: selectedStatus !== 'all' && selectedStatus !== 'probation' ? selectedStatus : undefined,
        search: searchQuery || undefined,
      });
      if (res.success && Array.isArray(res.data)) {
        setEmployees(res.data);
      } else {
        setEmployees(MASTER_EMPLOYEES);
      }
    } catch (err) {
      console.warn('Backend API error or offline, fallback to master employee dataset', err);
      setEmployees(MASTER_EMPLOYEES);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmProbationSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!confirmProbationModal.employee) return;
    const emp = confirmProbationModal.employee;
    setConfirmProbationModal((prev) => ({ ...prev, isSubmitting: true }));
    try {
      await employeeService.confirmEmployee(emp.id, { remarks: confirmProbationModal.notes });
      showToast(`✓ ${emp.name} is now confirmed as Permanent employee. 18 days annual leave allocated.`);
      setConfirmProbationModal({ isOpen: false, employee: null, notes: '', isSubmitting: false });
      await fetchEmployees();
      // Prompt to generate confirmation letter
      setLetterModal({
        isOpen: true,
        type: 'confirmation',
        employeeId: emp.id,
        candidateName: emp.name,
      });
    } catch (err: any) {
      showToast(err.message || 'Failed to confirm employee probation');
      setConfirmProbationModal((prev) => ({ ...prev, isSubmitting: false }));
    }
  };

  const handleExtendProbationSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!extendProbationModal.employee) return;
    const emp = extendProbationModal.employee;
    if (!extendProbationModal.reason.trim()) {
      showToast('Please provide a valid reason for extending probation.');
      return;
    }
    setExtendProbationModal((prev) => ({ ...prev, isSubmitting: true }));
    try {
      await employeeService.extendProbation(emp.id, {
        months: extendProbationModal.months,
        reason: extendProbationModal.reason,
      });
      showToast(`✓ ${emp.name}'s probation has been extended by ${extendProbationModal.months} month(s).`);
      setExtendProbationModal({ isOpen: false, employee: null, months: 1, reason: '', isSubmitting: false });
      await fetchEmployees();
    } catch (err: any) {
      showToast(err.message || 'Failed to extend employee probation');
      setExtendProbationModal((prev) => ({ ...prev, isSubmitting: false }));
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [selectedDept, selectedStatus]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEmployees();
  };

  const pendingLeaves = leaveRequests.filter(
    (r) => r.status === 'pending_manager' || r.status === 'pending_hr' || r.status === 'pending'
  );

  // Department filter options derived live from the employee roster, with a
  // static fallback so the dropdown is never empty before data loads.
  const departments = useMemo(() => {
    const fromData = Array.from(
      new Set(
        (employees || [])
          .map((e) => (e.department || '').trim())
          .filter((d) => d.length > 0)
      )
    ).sort();
    const fallback = [
      'ACCOUNT', 'DISPATCH', 'HR _ADMIN', 'IT', 'MANAGEMENT', 'NPD',
      'PRODUCTION', 'PURCHASE', 'QC_QA', 'SALES_MARKETING', 'STORE',
    ];
    return ['all', ...(fromData.length > 0 ? fromData : fallback)];
  }, [employees]);

  // Derive scoped employees based on active role
  const teamEmployees = getEmployeesUnderManager(employees, currentUser);
  const colleagueEmployees = getColleaguesForEmployee(employees, currentUser, true);

  const baseEmployees = useMemo(() => {
    if (activeRole === 'department_manager' && viewScope === 'my_team') {
      return teamEmployees;
    }
    if (activeRole === 'employee' && viewScope === 'my_colleagues') {
      return colleagueEmployees;
    }
    return employees;
  }, [activeRole, viewScope, employees, teamEmployees, colleagueEmployees]);

  const debouncedSearch = useDebounce(searchQuery, 350);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, selectedDept, selectedStatus, viewScope]);

  const filteredEmployees = baseEmployees.filter((emp) => {
    const matchesDept = selectedDept === 'all' || emp.department === selectedDept;
    const matchesStatus =
      selectedStatus === 'all'
        ? true
        : selectedStatus === 'probation'
        ? isEmployeeProbation(emp)
        : emp.status === selectedStatus;
    const s = debouncedSearch.toLowerCase().trim();
    const matchesSearch =
      !s ||
      emp.name.toLowerCase().includes(s) ||
      emp.employee_code.toLowerCase().includes(s) ||
      emp.designation.toLowerCase().includes(s) ||
      emp.department.toLowerCase().includes(s) ||
      emp.email.toLowerCase().includes(s) ||
      emp.branch.toLowerCase().includes(s);
    return matchesDept && matchesStatus && matchesSearch;
  });

  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredEmployees.slice(start, start + itemsPerPage);
  }, [filteredEmployees, currentPage, itemsPerPage]);

  const presentCount =
    attendanceRecords.filter((r) => r.status === 'present').length ||
    Math.round((baseEmployees.length || 107) * 0.95);
  const totalStaff = baseEmployees.length || 107;
  const attendancePercent = Math.round((presentCount / Math.max(totalStaff, 1)) * 100);
  const activeDeptCount = departments.filter((d) => d !== 'all').length;
  const activeStaffCount = baseEmployees.filter((e) => (e.status || 'active') === 'active').length;
  const activeContractsPct = Math.round((activeStaffCount / Math.max(baseEmployees.length, 1)) * 100);
  const branchCount = useMemo(
    () => new Set((employees || []).map((e) => (e.branch || '').trim()).filter(Boolean)).size,
    [employees]
  );

  const activeCompanyEmployees = useMemo(
    () => getActiveEmployees(employees),
    [employees]
  );
  const activeTeamEmployees = useMemo(
    () => getActiveEmployees(teamEmployees),
    [teamEmployees]
  );
  const activeColleagueEmployees = useMemo(
    () => getActiveEmployees(colleagueEmployees),
    [colleagueEmployees]
  );

  const headerMeta = useMemo(() => {
    if (activeRole === 'super_admin' || activeRole === 'hr_manager') {
      return {
        title: 'Enterprise Workforce & HR Operations',
        badge: `${activeCompanyEmployees.length} Active Employees`,
        subtitle: 'Centralized directory, company departments, live attendance tracking, and HR approvals',
      };
    }
    if (activeRole === 'department_manager') {
      return {
        title:
          viewScope === 'my_team'
            ? `${currentUser.department || 'Department'} Squad Roster`
            : 'Enterprise Staff Directory',
        badge:
          viewScope === 'my_team'
            ? `${activeTeamEmployees.length} Direct Reports`
            : `${activeCompanyEmployees.length} Personnel`,
        subtitle:
          viewScope === 'my_team'
            ? `Direct reports and employees managed under ${currentUser.name} in ${currentUser.department || 'department'}`
            : 'Company-wide staff directory and contact details',
      };
    }
    return {
      title:
        viewScope === 'my_colleagues'
          ? `My Department Colleagues`
          : 'Company Colleagues & Directory',
      badge:
        viewScope === 'my_colleagues'
          ? `${activeColleagueEmployees.length} Teammates`
          : `${activeCompanyEmployees.length} Personnel`,
      subtitle:
        viewScope === 'my_colleagues'
          ? `Teammates in ${currentUser.department || 'your department'} • View colleagues, desk contacts, and roles`
          : 'Company contacts and peer directory across all branches',
    };
  }, [activeRole, viewScope, activeCompanyEmployees.length, activeTeamEmployees.length, activeColleagueEmployees.length, currentUser]);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header & Page Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-primaryText tracking-tight">
              {headerMeta.title}
            </h2>
            <span
              className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              {headerMeta.badge}
            </span>
          </div>
        </div>

        {/* View Switcher Tabs / Scope Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[var(--surface-1)] rounded-2xl max-w-full overflow-x-auto no-scrollbar touch-pan-x scroll-smooth">
          {activeRole === 'department_manager' ? (
            <>
              <button
                onClick={() => {
                  setViewScope('my_team');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                  viewScope === 'my_team'
                    ? 'bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                My Department Team ({activeTeamEmployees.length})
              </button>
              <button
                onClick={() => {
                  setViewScope('all');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                  viewScope === 'all'
                    ? 'bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                All Company ({activeCompanyEmployees.length})
              </button>
            </>
          ) : activeRole === 'employee' ? (
            <>
              <button
                onClick={() => {
                  setViewScope('my_colleagues');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                  viewScope === 'my_colleagues'
                    ? 'bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                My Department ({activeColleagueEmployees.length})
              </button>
              <button
                onClick={() => {
                  setViewScope('all');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                  viewScope === 'all'
                    ? 'bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                All Colleagues ({activeCompanyEmployees.length})
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setActiveSubTab('directory')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                  activeSubTab === 'directory'
                    ? 'bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                All Employees Directory
              </button>
              <button
                onClick={() => setActiveSubTab('overview')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                  activeSubTab === 'overview'
                    ? 'bg-white dark:bg-[var(--surface-3)] text-[#111214] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                Operations & Approvals
              </button>
              <button
                onClick={() => setActiveTab('hierarchy')}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-all text-slate-500 dark:text-[var(--color-text-secondary)] hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tap-spring"
                title="View full organization hierarchy tree"
              >
                <GitFork className="w-3.5 h-3.5 text-[#65A30D]" />
                <span>Hierarchy Tree ↗</span>
              </button>
              {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                <>
                  <button
                    onClick={() => setIsMobilePunchModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                    title="Manage mobile punch access across all employees and roles"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Mobile Punch Access</span>
                  </button>
                  <button
                    onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                    className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#111214] text-[#A3E635] hover:bg-slate-800 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
                    title="Add employee via UI form or bulk Excel upload"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Employee</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* 2. Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Workforce"
          value={`${totalStaff} Staff`}
          subtitle={`${activeContractsPct}% active contracts`}
          icon={Users}
          trend={{ value: `${activeContractsPct}%`, isPositive: activeContractsPct >= 90 }}
          accentColor="brand"
        />
        <MetricCard
          title="Present Today"
          value={`${presentCount} / ${totalStaff}`}
          subtitle={`${attendancePercent}% attendance rate`}
          icon={UserCheck}
          badge="Verified"
          accentColor="brand"
        />
        <MetricCard
          title="Pending Approvals"
          value={`${pendingLeaves.length} Requests`}
          subtitle="Leave & Regularizations"
          icon={CalendarCheck}
          accentColor="amber"
        />
        <MetricCard
          title="Active Departments"
          value={`${activeDeptCount} Units`}
          subtitle={branchCount > 0 ? `Across ${branchCount} ${branchCount === 1 ? 'branch' : 'branches'}` : 'HQ & Regional Branches'}
          icon={Building}
          accentColor="purple"
        />
      </div>

      {/* 3. Main Body */}
      {activeSubTab === 'directory' ? (
        <div className="space-y-5">
          {/* Enhanced Filter & Search Bar */}
          <div className="bg-white dark:bg-[#15171C] p-4 rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xs space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Search Form with Clear Button */}
              <form onSubmit={handleSearch} className="flex-1 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search staff by name, code (e.g. 12, 10003), department or designation..."
                  className="w-full bg-slate-50 dark:bg-white/5 text-xs pl-10 pr-9 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 text-primaryText focus:bg-white dark:focus:bg-white/10 focus:border-[#111214] dark:focus:border-lime-400 outline-none font-medium transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white p-0.5"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>

              {/* Controls Toolbar */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
                {/* Department Dropdown */}
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="bg-slate-50 dark:bg-white/5 text-xs py-2.5 px-3 rounded-2xl border border-slate-200 dark:border-white/10 text-primaryText font-semibold outline-none cursor-pointer"
                >
                  <option value="all">All Departments ({departments.length - 1})</option>
                  {departments.filter((d) => d !== 'all').map((d) => (
                    <option key={d} value={d}>
                      {formatDepartment(d)}
                    </option>
                  ))}
                </select>

                {/* Status Dropdown */}
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="bg-slate-50 dark:bg-white/5 text-xs py-2.5 px-3 rounded-2xl border border-slate-200 dark:border-white/10 text-primaryText font-semibold outline-none cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="resigned">Resigned (Exited)</option>
                  <option value="terminated">Terminated (Exited)</option>
                  <option value="probation">Probation</option>
                </select>

                {/* View Mode Toggle: Grid vs Table */}
                <div className="flex items-center p-1 bg-slate-100 dark:bg-white/5 rounded-2xl border border-slate-200/80 dark:border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-slate-800 text-[#111214] dark:text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                    title="Grid Card View"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                      viewMode === 'table'
                        ? 'bg-white dark:bg-slate-800 text-[#111214] dark:text-white shadow-xs'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                    title="Data Table View"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchEmployees}
                  isLoading={isLoading}
                  className="text-xs shrink-0 rounded-2xl"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
                </Button>

                {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                  <>
                    <button
                      onClick={() => setIsMobilePunchModalOpen(true)}
                      className="py-2.5 px-3.5 rounded-2xl border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 font-bold text-xs flex items-center gap-1.5 shadow-2xs transition-all active:scale-[0.98] shrink-0 cursor-pointer"
                      title="Manage mobile punch access across all employees and roles"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Mobile Punch Access</span>
                    </button>
                    <button
                      onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                      className="py-2.5 px-3.5 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] shrink-0 cursor-pointer"
                      title="Add employee via UI form or bulk Excel upload"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#A3E635]" />
                      <span>Add Employee</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Quick Filter Chips & Results Count Bar */}
            <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedStatus('all');
                    setSelectedDept('all');
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    selectedStatus === 'all' && selectedDept === 'all'
                      ? 'bg-[#111214] text-white dark:bg-white dark:text-[#111214] shadow-xs'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  All Staff ({baseEmployees.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStatus('active')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedStatus === 'active'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/40'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Active ({baseEmployees.filter((e) => isEmployeeActive(e) && !isEmployeeProbation(e)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStatus('probation')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedStatus === 'probation'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100 border border-amber-200 dark:border-amber-800/40'
                  }`}
                >
                  <Clock className="w-3 h-3 text-amber-500" />
                  Probation ({baseEmployees.filter((e) => isEmployeeActive(e) && isEmployeeProbation(e)).length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStatus('resigned')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    selectedStatus === 'resigned'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100 border border-amber-200 dark:border-amber-800/40'
                  }`}
                >
                  Resigned ({baseEmployees.filter((e) => e.status === 'resigned').length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStatus('terminated')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    selectedStatus === 'terminated'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100 border border-rose-200 dark:border-rose-800/40'
                  }`}
                >
                  Terminated ({baseEmployees.filter((e) => e.status === 'terminated').length})
                </button>
              </div>

              <div className="text-[11px] font-bold text-slate-400">
                Showing <strong className="text-slate-800 dark:text-slate-200">{filteredEmployees.length}</strong> of {activeCompanyEmployees.length} Active Personnel
              </div>
            </div>
          </div>

          {/* VIEW MODE 1: MODERN EXECUTIVE CARD GRID */}
          {isLoading ? (
            <SectionLoader
              minHeight={280}
              text="Loading workforce directory..."
              subtext="Synchronizing employee profiles, departments, and live presence"
            />
          ) : viewMode === 'grid' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {paginatedEmployees.map((emp) => {
                const deptTheme = getDeptTheme(emp.department);
                const isExited = emp.status === 'resigned' || emp.status === 'terminated';

                return (
                  <div
                    key={emp.id}
                    className="relative rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 shadow-2xs hover:shadow-md transition-all duration-150 flex flex-col justify-between overflow-hidden group"
                  >
                    <div>
                      {/* Card Top Header */}
                      <div className="px-5 pt-4 pb-2 flex items-center justify-between border-b border-slate-100 dark:border-zinc-800/80">
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200/60 dark:border-zinc-700/60">
                          {emp.employee_code}
                        </span>
                        {isExited ? (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 border ${
                              emp.status === 'resigned'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/40'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/40'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${emp.status === 'resigned' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                            <span>{emp.status === 'resigned' ? 'Resigned' : 'Terminated'}</span>
                          </span>
                        ) : isEmployeeProbation(emp) ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shadow-2xs">
                            <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            <span>
                              Probation
                              {(() => {
                                const d = getProbationDaysLeft(emp);
                                if (d === null) return '';
                                if (d < 0) return ' · Overdue';
                                if (d === 0) return ' · Due today';
                                return ` · ${d}d left`;
                              })()}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Active</span>
                          </span>
                        )}
                      </div>

                      {/* Card Body: Avatar & Identity */}
                      <div className="p-5 pt-3.5">
                        <div className="flex items-center gap-3.5 mb-3.5">
                          <div className="relative shrink-0">
                            <Avatar
                              src={emp.avatar}
                              name={emp.name}
                              className="w-12 h-12 rounded-xl ring-1 ring-slate-200 dark:ring-zinc-700 shadow-2xs group-hover:scale-105 transition-transform duration-150"
                              status={emp.status}
                              showStatusIndicator
                              statusTitle={isExited ? `${emp.status?.toUpperCase()} (Access Revoked)` : 'Active Account'}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                              {emp.name}
                            </h4>
                            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {emp.designation}
                            </p>
                            <div className="mt-1">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200/60 dark:border-zinc-700/60">
                                <span className={`w-1.5 h-1.5 rounded-full ${deptTheme.dot}`} />
                                <span className="truncate max-w-[130px]">{formatDepartment(emp.department)}</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Metadata Details Box */}
                        <div className="rounded-xl bg-slate-50/70 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800/80 p-3 space-y-1.5 text-xs">
                          <div className="flex items-center gap-2 text-[11px] truncate text-slate-600 dark:text-zinc-300" title={emp.email}>
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{emp.email}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] truncate text-slate-600 dark:text-zinc-300" title={emp.branch || 'Head Office'}>
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{emp.branch || 'Head Office'}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] truncate text-slate-600 dark:text-zinc-300" title={emp.shift || 'General Shift'}>
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{emp.shift || 'General Shift'}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500 pt-1.5 border-t border-slate-200/60 dark:border-zinc-700/50">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>Joined {formatJoinDate(emp.joining_date)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Action Footer */}
                    <div className="p-3 px-5 border-t border-slate-100 dark:border-zinc-800/80 bg-slate-50/50 dark:bg-zinc-900/50 flex items-center justify-between gap-2">
                      {/* Admin Quick Action Tools */}
                      {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Security Rights Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserForRole({
                                id: (emp as any).userId || (emp as any).user_id || emp.id,
                                name: emp.name,
                                email: emp.email,
                                role: emp.role || 'employee',
                                role_name: emp.role || 'employee',
                                status: emp.status || 'active',
                                avatar: emp.avatar,
                                department: emp.department,
                                designation: emp.designation,
                                employee_code: emp.employee_code,
                              });
                              setIsRoleModalOpen(true);
                            }}
                            className="w-8 h-8 rounded-lg bg-white hover:bg-slate-50 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                            title={`Manage security roles & permissions for ${emp.name}`}
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          {/* TopCrane Mobile Check-In Toggle */}
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const newStatus = !emp.allowMobilePunch;
                                setEmployees((prev) =>
                                    prev.map((e) => (e.id === emp.id ? { ...e, allowMobilePunch: newStatus } : e))
                                );
                                await employeeService.updateEmployee(emp.id, { allowMobilePunch: newStatus });
                                showToast(
                                  newStatus
                                    ? `TopCrane mobile check-in authorized for ${emp.name}`
                                    : `TopCrane mobile check-in revoked for ${emp.name}`
                                );
                                fetchEmployees();
                              } catch (err: any) {
                                showToast(err.message || 'Failed to update mobile permission');
                                fetchEmployees();
                              }
                            }}
                            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shadow-2xs ${
                              emp.allowMobilePunch
                                ? 'bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200/80 hover:border-rose-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                                : 'bg-white hover:bg-slate-50 text-slate-400 hover:text-slate-600 border-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700 dark:text-zinc-400'
                            }`}
                            title={
                              emp.allowMobilePunch
                                ? `TopCrane mobile check-in is ACTIVE for ${emp.name}. Click to lock.`
                                : `TopCrane mobile check-in is LOCKED for ${emp.name}. Click to authorize.`
                            }
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                          </button>

                          {/* Reset Password Action */}
                          <button
                            type="button"
                            onClick={() => setResetPasswordEmp(emp)}
                            className="w-8 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                            title={`Reset password for ${emp.name}`}
                          >
                            <Key className="w-3.5 h-3.5 text-amber-600" />
                          </button>

                          {/* Probation Actions */}
                          {isEmployeeProbation(emp) && !isExited && (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmProbationModal({ isOpen: true, employee: emp, notes: '', isSubmitting: false })}
                                className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                                title={`Confirm probation for ${emp.name}`}
                              >
                                <Award className="w-3.5 h-3.5 text-emerald-600" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setExtendProbationModal({ isOpen: true, employee: emp, months: 1, reason: '', isSubmitting: false })}
                                className="w-8 h-8 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                                title={`Extend probation for ${emp.name}`}
                              >
                                <CalendarPlus className="w-3.5 h-3.5 text-amber-600" />
                              </button>
                            </>
                          )}

                          {/* Letter Wizard Action */}
                          <button
                            type="button"
                            onClick={() => setLetterModal({
                              isOpen: true,
                              type: isEmployeeProbation(emp) ? 'appointment' : 'confirmation',
                              employeeId: emp.id,
                              candidateName: emp.name,
                            })}
                            className="w-8 h-8 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                            title={`Generate official letters for ${emp.name}`}
                          >
                            <FileText className="w-3.5 h-3.5 text-indigo-600" />
                          </button>

                          {/* Exit Employee Separation Action */}
                          {isExited ? (
                            <span
                              className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 flex items-center justify-center shrink-0"
                              title="Separated employee. Web & app access revoked."
                            >
                              <Lock className="w-3.5 h-3.5 text-rose-500" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openExitEmployeeModal(emp)}
                              className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/80 flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                              title={`Initiate Exit (Resignation / Termination) for ${emp.name}`}
                            >
                              <UserMinus className="w-3.5 h-3.5 text-rose-600" />
                            </button>
                          )}
                        </div>
                      )}

                      {/* Primary View Profile CTA */}
                      {canViewEmployeeProfile(currentUser, emp) ? (
                        <button
                          type="button"
                          onClick={() => viewEmployeeDetail(emp)}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer group/btn"
                          title={`View comprehensive profile of ${emp.name}`}
                        >
                          <span className="truncate">View Profile</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                        </button>
                      ) : (
                        <span className="flex-1 py-1.5 px-3 text-[11px] font-medium text-slate-400 bg-slate-50 dark:bg-zinc-800/50 rounded-lg border border-slate-200/60 dark:border-zinc-700/60 flex items-center justify-center gap-1">
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>Confidential</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              </div>
              <PaginationControl
                currentPage={currentPage}
                totalPages={Math.ceil(filteredEmployees.length / itemsPerPage) || 1}
                totalRecords={filteredEmployees.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="employees"
              />
            </div>
          ) : (
            /* VIEW MODE 2: HIGH-DENSITY ENTERPRISE TABLE VIEW */
            <div className="bg-white dark:bg-[#15171C] rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-white/5 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider bg-slate-50/70 dark:bg-white/2">
                      <th className="py-3.5 pl-5">Staff Identity</th>
                      <th className="py-3.5 px-3">Role & Title</th>
                      <th className="py-3.5 px-3">Department</th>
                      <th className="py-3.5 px-3">Branch & Shift</th>
                      <th className="py-3.5 px-3">Contact</th>
                      <th className="py-3.5 px-3">Status</th>
                      <th className="py-3.5 px-3 text-center">Mobile Punch</th>
                      <th className="py-3.5 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {paginatedEmployees.map((emp) => {
                      const deptTheme = getDeptTheme(emp.department);
                      const isExited = emp.status === 'resigned' || emp.status === 'terminated';

                      return (
                        <tr
                          key={emp.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-white/3 transition-colors group"
                        >
                          <td className="py-3 pl-5">
                            <div className="flex items-center gap-3">
                              <Avatar
                                src={emp.avatar}
                                name={emp.name}
                                className="w-9 h-9 rounded-xl ring-1 ring-slate-200 dark:ring-white/10"
                              />
                              <div>
                                <p className="font-black text-slate-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-lime-400 transition-colors">
                                  {emp.name}
                                </p>
                                <span className="font-mono text-[10px] text-slate-400">
                                  {emp.employee_code}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-bold text-slate-800 dark:text-slate-200">{emp.designation}</p>
                            <p className="text-[10px] text-slate-400">Joined {formatJoinDate(emp.joining_date)}</p>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${deptTheme.bg} ${deptTheme.text} ${deptTheme.border}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${deptTheme.dot}`} />
                              <span>{formatDepartment(emp.department)}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-slate-700 dark:text-slate-300">{emp.branch || 'Head Office'}</p>
                            <p className="text-[10px] text-slate-400 truncate max-w-[140px]">{emp.shift || 'General Shift'}</p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-mono text-slate-600 dark:text-slate-400 text-[11px] truncate max-w-[180px]">
                              {emp.email}
                            </p>
                            <p className="text-[10px] text-slate-400">{emp.phone || '+91 98765 43210'}</p>
                          </td>
                          <td className="py-3 px-3">
                            {isExited ? (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${
                                  emp.status === 'resigned'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300/60'
                                }`}
                              >
                                {emp.status === 'resigned' ? 'Resigned' : 'Terminated'}
                              </span>
                            ) : isEmployeeProbation(emp) ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/80 inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                <span>
                                  Probation
                                  {(() => {
                                    const d = getProbationDaysLeft(emp);
                                    if (d === null) return '';
                                    if (d < 0) return ' (Overdue)';
                                    if (d === 0) return ' (Due)';
                                    return ` (${d}d)`;
                                  })()}
                                </span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300/60 inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Active
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center">
                            {(activeRole === 'super_admin' || activeRole === 'hr_manager') ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const newStatus = !emp.allowMobilePunch;
                                    setEmployees((prev) =>
                                      prev.map((e) => (e.id === emp.id ? { ...e, allowMobilePunch: newStatus } : e))
                                    );
                                    await employeeService.updateEmployee(emp.id, { allowMobilePunch: newStatus });
                                    showToast(
                                      newStatus
                                        ? `TopCrane mobile check-in authorized for ${emp.name}`
                                        : `TopCrane mobile check-in revoked for ${emp.name}`
                                    );
                                    fetchEmployees();
                                  } catch (err: any) {
                                    showToast(err.message || 'Failed to update mobile permission');
                                    fetchEmployees();
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                                  emp.allowMobilePunch
                                    ? 'bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200'
                                    : 'bg-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 border-slate-200'
                                }`}
                                title={emp.allowMobilePunch ? 'Punch active. Click to lock' : 'Punch locked. Click to authorize'}
                              >
                                <Smartphone className="w-3 h-3" />
                                <span>{emp.allowMobilePunch ? 'Allowed' : 'Locked'}</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400">
                                {emp.allowMobilePunch ? 'Allowed' : 'Locked'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedUserForRole({
                                        id: (emp as any).userId || (emp as any).user_id || emp.id,
                                        name: emp.name,
                                        email: emp.email,
                                        role: emp.role || 'employee',
                                        role_name: emp.role || 'employee',
                                        status: emp.status || 'active',
                                        avatar: emp.avatar,
                                        department: emp.department,
                                        designation: emp.designation,
                                        employee_code: emp.employee_code,
                                      });
                                      setIsRoleModalOpen(true);
                                    }}
                                    className="p-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 transition-all cursor-pointer"
                                    title="Rights"
                                  >
                                    <Key className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setResetPasswordEmp(emp)}
                                    className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition-all cursor-pointer"
                                    title={`Reset password for ${emp.name}`}
                                  >
                                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                                  </button>
                                  {isEmployeeProbation(emp) && !isExited && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmProbationModal({ isOpen: true, employee: emp, notes: '', isSubmitting: false })}
                                        className="p-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-all cursor-pointer"
                                        title={`Confirm probation for ${emp.name}`}
                                      >
                                        <Award className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setExtendProbationModal({ isOpen: true, employee: emp, months: 1, reason: '', isSubmitting: false })}
                                        className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition-all cursor-pointer"
                                        title={`Extend probation for ${emp.name}`}
                                      >
                                        <CalendarPlus className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setLetterModal({
                                      isOpen: true,
                                      type: isEmployeeProbation(emp) ? 'appointment' : 'confirmation',
                                      employeeId: emp.id,
                                      candidateName: emp.name,
                                    })}
                                    className="p-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-all cursor-pointer"
                                    title={`Generate official letters for ${emp.name}`}
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                  </button>
                                  {!isExited && (
                                    <button
                                      type="button"
                                      onClick={() => openExitEmployeeModal(emp)}
                                      className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-all cursor-pointer"
                                      title="Exit Separation"
                                    >
                                      <UserMinus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                              {canViewEmployeeProfile(currentUser, emp) ? (
                                <button
                                  type="button"
                                  onClick={() => viewEmployeeDetail(emp)}
                                  className="px-3 py-1.5 rounded-xl bg-[#111214] text-white hover:bg-[#A3E635] hover:text-[#111214] text-xs font-bold transition-all inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Profile</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">Restricted</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationControl
                currentPage={currentPage}
                totalPages={Math.ceil(filteredEmployees.length / itemsPerPage) || 1}
                totalRecords={filteredEmployees.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="employees"
              />
            </div>
          )}

          {filteredEmployees.length === 0 && !isLoading && (
            <div className="text-center py-16 bg-white dark:bg-[#15171C] rounded-3xl border border-dashed border-slate-200 dark:border-white/10 p-8">
              <div className="w-14 h-14 rounded-3xl bg-slate-100 dark:bg-white/5 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Users className="w-7 h-7" />
              </div>
              <h4 className="text-base font-black text-slate-800 dark:text-white">No employees match criteria</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                No personnel found matching "{searchQuery}" with the selected department or status filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDept('all');
                  setSelectedStatus('all');
                }}
                className="mt-4 px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition-all cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Operations & Approvals View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pending Leave Requests */}
          <Card className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-primaryText">Pending Leave Approval Queue</h3>
                <p className="text-xs text-secondaryText">Employee time-off requests requiring authorization</p>
              </div>
              <Badge variant="pending" dot>{pendingLeaves.length} Pending</Badge>
            </div>

            {pendingLeaves.length === 0 ? (
              <div className="text-center py-10 text-secondaryText text-xs">
                <CheckCircle2 className="w-8 h-8 text-brand-500 mx-auto mb-2 opacity-80" />
                All pending leave and regularization requests have been cleared!
              </div>
            ) : (
              <div className="space-y-3">
                {pendingLeaves.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={req.avatar}
                        name={req.employeeName}
                        className="w-10 h-10 rounded-2xl ring-2 ring-white"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-primaryText">{req.employeeName}</p>
                          <Badge variant="info" className="text-[10px] py-0">{req.department}</Badge>
                        </div>
                        <p className="text-[11px] text-secondaryText mt-0.5">
                          {req.type} ({req.days} days: {req.startDate} to {req.endDate})
                        </p>
                        <p className="text-[11px] text-slate-500 italic mt-0.5">"{req.reason}"</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => approveLeaveRequest(req.id)}
                        className="text-xs py-1 px-3 bg-brand-600"
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => openRejectLeaveModal(req)}
                        className="text-xs py-1 px-3"
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick HR Fast Actions */}
          <Card className="flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-primaryText mb-1">HR Fast Actions</h3>
              <p className="text-xs text-secondaryText mb-4">Administrative controls</p>

              <div className="space-y-2.5">
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <CalendarCheck className="w-4 h-4 text-brand-600" />
                    <span>Record Employee Leave</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-secondaryText" />
                </button>

                <button
                  onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-accent-700" />
                    <span>Assign Team Deliverable</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-secondaryText" />
                </button>

                <button
                  onClick={() => setActiveTab('payroll')}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-amber-600" />
                    <span>Run Monthly Payroll Cycle</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-secondaryText" />
                </button>

                <button
                  onClick={() => setActiveTab('ai_insights')}
                  className="w-full p-3 rounded-2xl bg-accent-50/60 hover:bg-accent-100/80 border border-accent-200/50 flex items-center justify-between text-xs font-semibold text-accent-800 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-accent-600" />
                    <span>Run AI Attrition Risk Scan</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-accent-600" />
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-secondaryText mt-4">
              <p className="font-semibold text-primaryText">Statutory Compliance Status</p>
              <p className="text-[11px] mt-0.5">PF & ESIC Challan filing for August 2026 completed • TDS reports ready.</p>
            </div>
          </Card>
        </div>
      )}

      {/* Role & Permissions Assignment Modal */}
      <ManageUserRoleModal
        isOpen={isRoleModalOpen}
        onClose={() => {
          setIsRoleModalOpen(false);
          setSelectedUserForRole(null);
        }}
        user={selectedUserForRole}
        onSuccess={(updatedUser) => {
          setEmployees((prev) =>
            prev.map((e) => {
              const matches = (e as any).userId === updatedUser.id || (e as any).user_id === updatedUser.id || e.id === updatedUser.id || e.email === updatedUser.email;
              if (matches) {
                return {
                  ...e,
                  role: updatedUser.role_name,
                };
              }
              return e;
            })
          );
        }}
      />

      {/* Reset Employee Password Modal */}
      <ResetPasswordModal
        isOpen={Boolean(resetPasswordEmp)}
        onClose={() => setResetPasswordEmp(null)}
        employee={resetPasswordEmp}
      />

      {/* Confirm Probation Modal */}
      {confirmProbationModal.isOpen && confirmProbationModal.employee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Confirm Probation</h3>
                  <p className="text-[11px] text-slate-500">{confirmProbationModal.employee.name} ({confirmProbationModal.employee.employee_code})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmProbationModal({ isOpen: false, employee: null, notes: '', isSubmitting: false })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40">
              <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                Confirmation benefits & policy actions:
              </p>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-emerald-900/80 dark:text-emerald-300/80">
                <li>Employment type transitions to <strong>Permanent</strong></li>
                <li>Probation status changes to <strong>Confirmed</strong></li>
                <li>Leave entitlement unlocked: <strong>18 days allocated</strong></li>
                <li>Enables generating official <strong>Confirmation Letter</strong></li>
              </ul>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Evaluation Notes / Remarks (Optional)
              </label>
              <textarea
                rows={2}
                value={confirmProbationModal.notes}
                onChange={(e) => setConfirmProbationModal((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="e.g. Consistently exceeded sales targets and adhered to engineering best practices."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs text-slate-900 dark:text-slate-100 outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setConfirmProbationModal({ isOpen: false, employee: null, notes: '', isSubmitting: false })}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmProbationModal.isSubmitting}
                onClick={handleConfirmProbationSubmit}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>{confirmProbationModal.isSubmitting ? 'Confirming...' : 'Confirm Employment'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Probation Modal */}
      {extendProbationModal.isOpen && extendProbationModal.employee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Extend Probation Period</h3>
                  <p className="text-[11px] text-slate-500">{extendProbationModal.employee.name} ({extendProbationModal.employee.employee_code})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExtendProbationModal({ isOpen: false, employee: null, months: 1, reason: '', isSubmitting: false })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Extension Duration
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExtendProbationModal((prev) => ({ ...prev, months: m }))}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      extendProbationModal.months === m
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-zinc-700 hover:bg-slate-100'
                    }`}
                  >
                    +{m} Month{m > 1 ? 's' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Reason for Extension <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={extendProbationModal.reason}
                onChange={(e) => setExtendProbationModal((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="Specify performance or attendance evaluation criteria requiring extended assessment..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-xs text-slate-900 dark:text-slate-100 outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setExtendProbationModal({ isOpen: false, employee: null, months: 1, reason: '', isSubmitting: false })}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={extendProbationModal.isSubmitting || !extendProbationModal.reason.trim()}
                onClick={handleExtendProbationSubmit}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer disabled:opacity-50"
              >
                {extendProbationModal.isSubmitting ? 'Extending...' : `Extend by ${extendProbationModal.months} Mo`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Letter Wizard Modal */}
      {letterModal.isOpen && (
        <LetterWizardModal
          isOpen={letterModal.isOpen}
          onClose={() => setLetterModal({ isOpen: false, type: 'appointment' })}
          type={letterModal.type}
          employeeId={letterModal.employeeId}
          candidateName={letterModal.candidateName}
          onSuccess={() => {
            fetchEmployees();
          }}
        />
      )}

      {/* Mobile Punch Access Control Modal */}
      <MobilePunchAccessModal
        isOpen={isMobilePunchModalOpen}
        onClose={() => setIsMobilePunchModalOpen(false)}
        employees={employees}
        onUpdated={fetchEmployees}
      />
    </div>
  );
};
