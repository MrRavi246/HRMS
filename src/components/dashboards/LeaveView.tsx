import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  useLeaveRequestsQuery,
  useLeaveBalancesQuery,
  usePendingApprovalsQuery,
} from '../../hooks/useHRMSQueries';
import {
  Plus,
  Search,
  Clock,
  ChevronDown,
  Calendar,
  Wallet,
  FileSpreadsheet,
  SlidersHorizontal,
  History,
  RotateCcw,
  CheckCircle2,
  XCircle,
  UserCheck,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { holidayService, adminService, leaveService } from '../../services/api';
import { HolidayItem, BranchItem, LeaveRequest } from '../../types/hrms';
import { formatDate, formatStatusLabel, getStatusBadgeTheme } from '../../utils/formatters';
import { useISTDate } from '../../utils/istDate';
import { BulkHolidayUploadModal } from '../modals/BulkHolidayUploadModal';
import { BulkLeaveUploadModal } from '../modals/BulkLeaveUploadModal';
import { SingleLeaveAdjustmentModal } from '../modals/SingleLeaveAdjustmentModal';
import { LeaveTimelineModal } from '../modals/LeaveTimelineModal';
import { SubstituteDecisionModal } from '../modals/SubstituteDecisionModal';
import { ReassignSubstituteModal } from '../modals/ReassignSubstituteModal';
import { PaginationControl } from '../common/PaginationControl';
import { useDebounce } from '../../hooks/useDebounce';

// Curated comprehensive statutory 2026 holidays across all enterprise branches
const DEFAULT_2026_HOLIDAYS = [
  // Earlier this year
  { id: 'h-1', date: '2026-01-26', displayDate: '26 Jan', name: 'Republic Day', type: 'National', branchName: 'All', year: 2026 },
  { id: 'h-2', date: '2026-03-03', displayDate: '3 Mar', name: 'Holi (Dhulandi)', type: 'National', branchName: 'All', year: 2026 },
  { id: 'h-3', date: '2026-03-31', displayDate: '31 Mar', name: 'Mahavir Jayanti', type: 'Gazetted', branchName: 'All', year: 2026 },
  { id: 'h-4', date: '2026-04-03', displayDate: '3 Apr', name: 'Good Friday', type: 'Gazetted', branchName: 'All', year: 2026 },
  { id: 'h-5', date: '2026-04-14', displayDate: '14 Apr', name: 'Dr. B.R. Ambedkar Jayanti', type: 'National', branchName: 'All', year: 2026 },
  { id: 'h-6', date: '2026-05-01', displayDate: '1 May', name: 'Maharashtra Day and Labour Day', type: 'Regional', branchName: 'Pune', year: 2026 },
  { id: 'h-7', date: '2026-08-15', displayDate: '15 Aug', name: 'Independence Day', type: 'National', branchName: 'All', year: 2026 },
  { id: 'h-8', date: '2026-08-28', displayDate: '28 Aug', name: 'Raksha Bandhan', type: 'Gazetted', branchName: 'All', year: 2026 },
  { id: 'h-9', date: '2026-10-02', displayDate: '2 Oct', name: 'Gandhi Jayanti', type: 'National', branchName: 'All', year: 2026 },

  // Coming up
  {
    id: 'h-10',
    date: '2026-10-18',
    displayDate: '18 Oct',
    name: 'Navratri Maha Saptami',
    description: 'Gujarat Garba festival, Saurashtra',
    type: 'Regional',
    branchName: 'Head Office',
    dayOfWeek: 'Sunday',
    isSunday: true,
    year: 2026,
  },
  {
    id: 'h-11',
    date: '2026-10-20',
    displayDate: '20 Oct',
    name: 'Dussehra (Vijayadashami)',
    description: 'Victory of good over evil',
    type: 'Gazetted',
    branchName: 'All branches',
    dayOfWeek: 'Tuesday',
    year: 2026,
  },
  {
    id: 'h-12',
    date: '2026-11-01',
    displayDate: '1 Nov',
    name: 'Kannada Rajyotsava',
    description: 'Karnataka State Formation Day',
    type: 'Regional',
    branchName: 'Bengaluru',
    dayOfWeek: 'Sunday',
    isSunday: true,
    year: 2026,
  },
  {
    id: 'h-13',
    date: '2026-11-08',
    displayDate: '8 Nov',
    name: 'Diwali (Deepavali)',
    description: 'Festival of lights',
    type: 'National',
    branchName: 'All branches',
    dayOfWeek: 'Sunday',
    isSunday: true,
    year: 2026,
  },
  {
    id: 'h-14',
    date: '2026-12-05',
    displayDate: '5 Dec',
    name: 'Ahilyabai Holkar Smriti Diwas',
    description: 'Commemoration of Rani Ahilyabai Holkar in the Malwa region',
    type: 'Regional',
    branchName: 'Indore',
    dayOfWeek: 'Saturday',
    year: 2026,
  },
  {
    id: 'h-15',
    date: '2026-12-25',
    displayDate: '25 Dec',
    name: 'Christmas Day',
    description: 'Celebration of the birth of Jesus Christ',
    type: 'Gazetted',
    branchName: 'All branches',
    dayOfWeek: 'Friday',
    year: 2026,
  },
];

export const LeaveView: React.FC = () => {
  const {
    currentUser,
    leaveRequests: contextLeaves,
    leaveBalances: contextBalances = [],
    managerApproveLeave,
    hrApproveLeave,
    substituteApproveLeave,
    substituteDeclineLeave,
    reassignLeaveSubstitute,
    rejectLeaveRequest,
    cancelLeaveRequest,
    openRejectLeaveModal,
    setModalState,
    activeRole,
    employees,
    showToast,
    setActiveTab: setGlobalActiveTab,
  } = useHRMS();

  const myName = (currentUser.name || '').toLowerCase().trim();
  const myCode = (currentUser.employeeCode || '').toLowerCase().trim();
  const myId = (currentUser.id || '').toLowerCase().trim();
  const myEmpId = (currentUser.id?.replace('usr-', 'emp-') || '').toLowerCase().trim();
  const rawMyId = (currentUser.id?.replace(/^usr-|^emp-/, '') || '').toLowerCase().trim();

  // Dynamic live query from backend API
  const { data: dbLeaves = [] } = useLeaveRequestsQuery();
  const { data: dbBalances = [] } = useLeaveBalancesQuery();
  const balancesList = useMemo(() => {
    return dbBalances && dbBalances.length > 0 ? dbBalances : contextBalances;
  }, [dbBalances, contextBalances]);

  const allLeaveRequests: LeaveRequest[] = useMemo(() => {
    return dbLeaves && dbLeaves.length > 0 ? (dbLeaves as LeaveRequest[]) : contextLeaves;
  }, [dbLeaves, contextLeaves]);

  const isSuperAdmin = activeRole === 'super_admin';
  const isHR = activeRole === 'hr_manager';
  const isDeptManager = activeRole === 'department_manager';
  const isElevated = isSuperAdmin || isHR;

  const { data: pendingApprovalsData } = usePendingApprovalsQuery();
  const coverCount = pendingApprovalsData?.counts?.cover_requests || 0;
  const managerApprovalsCount = pendingApprovalsData?.counts?.manager || 0;
  const hrApprovalsCount = pendingApprovalsData?.counts?.hr || 0;
  const pendingApprovalsCount = isElevated ? (managerApprovalsCount + hrApprovalsCount) : managerApprovalsCount;

  // Check if current user is assigned as Reporting Manager
  const isReportingManager = useMemo(() => {
    if ((pendingApprovalsData?.counts?.manager || 0) > 0) return true;

    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = (currentUser.employeeCode || '').toLowerCase().trim();
    const myId = (currentUser.id || '').toLowerCase().trim();
    const myEmpId = (currentUser.id?.replace('usr-', 'emp-') || '').toLowerCase().trim();
    const rawMyId = (currentUser.id?.replace(/^usr-|^emp-/, '') || '').toLowerCase().trim();

    const matchesId = (candidateId?: string | null) => {
      if (!candidateId) return false;
      const c = candidateId.toLowerCase().trim();
      return (
        c === myId ||
        c === myEmpId ||
        c === rawMyId ||
        (myCode && (c === myCode || c.includes(myCode))) ||
        (rawMyId && c.includes(rawMyId)) ||
        (myEmpId && c.includes(myEmpId))
      );
    };

    const matchesName = (candidateName?: string | null) => {
      if (!candidateName || !myName) return false;
      const c = candidateName.toLowerCase().trim();
      return c === myName || c.includes(myName) || myName.includes(c);
    };

    return employees.some(
      (e) =>
        e.id !== currentUser.id &&
        e.employee_code !== currentUser.employeeCode &&
        (matchesName(e.reporting_manager) ||
          matchesName(e.reportingManager) ||
          matchesId(e.reportingManagerId) ||
          matchesId((e as any).reporting_manager_id))
    );
  }, [employees, currentUser, pendingApprovalsData]);

  const canManageLeaves = isElevated || isDeptManager || isReportingManager;

  const isDirectReport = (req: any) => {
    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = (currentUser.employeeCode || '').toLowerCase().trim();
    const myId = (currentUser.id || '').toLowerCase().trim();
    const myEmpId = (currentUser.id?.replace('usr-', 'emp-') || '').toLowerCase().trim();
    const rawMyId = (currentUser.id?.replace(/^usr-|^emp-/, '') || '').toLowerCase().trim();

    const matchesId = (candidateId?: string | null) => {
      if (!candidateId) return false;
      const c = candidateId.toLowerCase().trim();
      return (
        c === myId ||
        c === myEmpId ||
        c === rawMyId ||
        (myCode && (c === myCode || c.includes(myCode))) ||
        (rawMyId && c.includes(rawMyId)) ||
        (myEmpId && c.includes(myEmpId))
      );
    };

    const matchesName = (candidateName?: string | null) => {
      if (!candidateName || !myName) return false;
      const c = candidateName.toLowerCase().trim();
      return c === myName || c.includes(myName) || myName.includes(c);
    };

    if (matchesId(req.reportingManagerId) || matchesId(req.reporting_manager_id)) {
      return true;
    }
    if (matchesName(req.reportingManager) || matchesName(req.reporting_manager)) {
      return true;
    }

    const emp = employees.find(
      (e) => e.employee_code === req.employeeId || e.id === req.employeeId || e.name === req.employeeName
    );
    if (emp) {
      if (matchesId(emp.reportingManagerId) || matchesId((emp as any).reporting_manager_id)) {
        return true;
      }
      if (matchesName(emp.reporting_manager) || matchesName(emp.reportingManager)) {
        return true;
      }
    }

    return false;
  };

  // State controls for tab filters and search
  const [scopeTab, setScopeTab] = useState<'everyone' | 'team' | 'my' | 'cover_requests' | 'approvals'>(() => {
    try {
      const requested = sessionStorage.getItem('leave_view_initial_tab');
      if (requested && ['everyone', 'team', 'my', 'cover_requests', 'approvals'].includes(requested)) {
        sessionStorage.removeItem('leave_view_initial_tab');
        return requested as any;
      }
    } catch {}
    return activeRole === 'employee' ? 'my' : 'everyone';
  });

  // Timeline & Substitute Modals
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [selectedTimelineRequest, setSelectedTimelineRequest] = useState<LeaveRequest | null>(null);

  const [subDecisionOpen, setSubDecisionOpen] = useState(false);
  const [subDecisionMode, setSubDecisionMode] = useState<'approve' | 'decline'>('approve');
  const [selectedSubRequest, setSelectedSubRequest] = useState<LeaveRequest | null>(null);

  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [selectedReassignRequest, setSelectedReassignRequest] = useState<LeaveRequest | null>(null);
  const [isReassignOverride, setIsReassignOverride] = useState(false);

  useEffect(() => {
    try {
      const requested = sessionStorage.getItem('leave_view_initial_tab');
      if (requested && ['everyone', 'team', 'my', 'cover_requests', 'approvals'].includes(requested)) {
        setScopeTab(requested as any);
        sessionStorage.removeItem('leave_view_initial_tab');
        return;
      }
    } catch {}

    if (activeRole === 'employee') {
      setScopeTab('my');
    } else {
      setScopeTab('everyone');
    }
  }, [activeRole]);

  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'declined' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 350);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [adjustingEmployee, setAdjustingEmployee] = useState<any | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, statusFilter, scopeTab]);

  // Count active leaves in each department to flag potential overlaps / capacity alerts
  const deptActiveCounts = useMemo(() => {
    return allLeaveRequests.reduce((acc: Record<string, number>, r) => {
      if (r.status === 'approved' || r.status === 'pending_manager' || r.status === 'pending_hr') {
        const dept = r.department || 'General';
        acc[dept] = (acc[dept] || 0) + 1;
      }
      return acc;
    }, {});
  }, [allLeaveRequests]);

  // Today string for calculations in IST
  const todayStr = useISTDate();
  const onLeaveTodayList = useMemo(() => {
    return allLeaveRequests.filter((r) => {
      if (r.status !== 'approved') return false;
      return (r.startDate <= todayStr && r.endDate >= todayStr) || r.appliedOn === todayStr;
    });
  }, [allLeaveRequests, todayStr]);

  const onLeaveCount = onLeaveTodayList.length;
  const totalStaffCount = employees?.length || 114;

  const pendingLeaves = useMemo(() => {
    return allLeaveRequests.filter(
      (r) => r.status === 'pending_manager' || r.status === 'pending_hr' || r.status === 'pending'
    );
  }, [allLeaveRequests]);

  const isEmployeeView = activeRole === 'employee' && !isReportingManager;

  const myLeavesList = useMemo(() => {
    const code = (currentUser.employeeCode || '').toLowerCase().trim();
    const name = (currentUser.name || '').toLowerCase().trim();
    return allLeaveRequests.filter((r) => {
      const eId = (r.employeeId || '').toLowerCase().trim();
      const eName = (r.employeeName || '').toLowerCase().trim();
      return (code && (eId === code || eId.includes(code))) || (name && (eName === name || eName.includes(name)));
    });
  }, [allLeaveRequests, currentUser]);

  const myPendingLeavesList = useMemo(() => {
    return myLeavesList.filter(
      (r) => r.status === 'pending_manager' || r.status === 'pending_hr' || r.status === 'pending'
    );
  }, [myLeavesList]);

  const primaryBalance = balancesList?.[0];
  const totalRemainingBalance = useMemo(() => {
    if (!balancesList || balancesList.length === 0) return 15;
    return balancesList.reduce((sum: number, b: any) => sum + (Number(b.remaining) || 0), 0);
  }, [balancesList]);

  // Status counts
  const approvedCount = useMemo(() => {
    return allLeaveRequests.filter((r) => r.status === 'approved').length;
  }, [allLeaveRequests]);

  const declinedCount = useMemo(() => {
    return allLeaveRequests.filter((r) => r.status === 'rejected' || (r.status as string) === 'declined' || r.status === 'cancelled').length;
  }, [allLeaveRequests]);

  // Filter requests based on scope tab, search query, and status filter
  const filteredRequests = useMemo(() => {
    const myId = currentUser.id?.replace('usr-', '');
    const myCode = currentUser.employeeCode?.toLowerCase().trim();
    const myName = currentUser.name?.toLowerCase().trim();

    return allLeaveRequests.filter((req) => {
      const isSelf = req.employeeId === currentUser.employeeCode || req.employeeName === currentUser.name;
      const isReport = isDirectReport(req);

      const isCovering = Boolean(
        (req.substituteEmployeeId && (req.substituteEmployeeId === myId || req.substituteEmployeeId === currentUser.employeeCode)) ||
        (req.substituteName && req.substituteName.toLowerCase().trim() === myName) ||
        (req.substituteCode && req.substituteCode.toLowerCase().trim() === myCode)
      );

      // Scope Tab
      if (scopeTab === 'team') {
        if (!isReport && !isSelf) return false;
      } else if (scopeTab === 'my') {
        if (!isSelf) return false;
      } else if (scopeTab === 'cover_requests') {
        if (!isCovering) return false;
      } else if (scopeTab === 'approvals') {
        if (isElevated) {
          if (req.status !== 'pending_hr' && req.status !== 'pending_manager' && req.status !== 'pending') return false;
        } else if (isDeptManager || isReportingManager) {
          if (req.status !== 'pending_manager' && req.status !== 'pending') return false;
          const isSameDept = Boolean(
            req.department &&
            currentUser.department &&
            req.department.toLowerCase().trim() === currentUser.department.toLowerCase().trim()
          );
          if (!isReport && !isSameDept) return false;
        } else {
          return false;
        }
      }

      // Status Filter
      if (statusFilter === 'approved' && req.status !== 'approved') return false;
      if (
        statusFilter === 'declined' &&
        req.status !== 'rejected' &&
        req.status !== 'substitute_declined' &&
        (req.status as string) !== 'declined' &&
        req.status !== 'cancelled'
      )
        return false;
      if (
        statusFilter === 'pending' &&
        req.status !== 'pending_substitute' &&
        req.status !== 'pending_manager' &&
        req.status !== 'pending_hr' &&
        req.status !== 'pending'
      )
        return false;

      // Search Query
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase();
        const matchName = req.employeeName?.toLowerCase().includes(q);
        const matchId = req.employeeId?.toLowerCase().includes(q);
        const matchDept = req.department?.toLowerCase().includes(q);
        const matchType = req.type?.toLowerCase().includes(q);
        const matchReason = req.reason?.toLowerCase().includes(q);
        const matchSub = req.substituteName?.toLowerCase().includes(q);
        if (!matchName && !matchId && !matchDept && !matchType && !matchReason && !matchSub) return false;
      }

      return true;
    });
  }, [allLeaveRequests, scopeTab, statusFilter, debouncedSearch, currentUser, isElevated, isDeptManager, isReportingManager]);

  const paginatedRequests = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRequests.slice(start, start + itemsPerPage);
  }, [filteredRequests, currentPage, itemsPerPage]);

  // Live holidays & branches
  const [isBulkHolidayModalOpen, setIsBulkHolidayModalOpen] = useState(false);
  const [liveHolidays, setLiveHolidays] = useState<HolidayItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [selectedHolidayBranch, setSelectedHolidayBranch] = useState<string>('all');

  const refreshHolidays = () => {
    holidayService
      .getHolidays({
        branchId: selectedHolidayBranch !== 'all' ? selectedHolidayBranch : undefined,
        year: 2026,
      })
      .then((res) => {
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setLiveHolidays(res.data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    adminService
      .getBranches()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setBranches(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    holidayService
      .getHolidays({
        branchId: selectedHolidayBranch !== 'all' ? selectedHolidayBranch : undefined,
        year: 2026,
      })
      .then((res) => {
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          setLiveHolidays(res.data);
        }
      })
      .catch(() => {});
  }, [selectedHolidayBranch]);

  // Combined full holidays array
  const fullHolidays = useMemo(() => {
    if (liveHolidays.length > 0) {
      // Merge live holidays with defaults
      const merged = [...liveHolidays];
      for (const def of DEFAULT_2026_HOLIDAYS) {
        if (!merged.some((m) => m.name.toLowerCase() === def.name.toLowerCase())) {
          merged.push(def as any);
        }
      }
      return merged;
    }
    return DEFAULT_2026_HOLIDAYS;
  }, [liveHolidays]);

  // Filtered holidays by campus/branch
  const branchFilteredHolidays = useMemo(() => {
    if (selectedHolidayBranch === 'all') return fullHolidays;
    return fullHolidays.filter((h: any) => {
      const bName = (h.branchName || h.branch || '').toLowerCase();
      const selName = selectedHolidayBranch.toLowerCase();
      return bName === 'all' || bName.includes('all') || bName.includes(selName) || h.branchId === selectedHolidayBranch;
    });
  }, [fullHolidays, selectedHolidayBranch]);

  // Split into passed vs upcoming based on October 11, 2026
  const pastHolidays = useMemo(() => {
    return branchFilteredHolidays
      .filter((h) => h.date < '2026-10-11')
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [branchFilteredHolidays]);

  const upcomingHolidays = useMemo(() => {
    return branchFilteredHolidays
      .filter((h) => h.date >= '2026-10-11')
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [branchFilteredHolidays]);

  // Next holiday for all branches
  const nextHoliday = upcomingHolidays[1] || upcomingHolidays[0] || {
    name: 'Dussehra',
    date: '2026-10-20',
    displayDate: '20 Oct',
    dayOfWeek: 'Tuesday',
  };

  // Days until next holiday
  const daysUntilNext = useMemo(() => {
    const d1 = new Date('2026-10-11').getTime();
    const d2 = new Date(nextHoliday.date).getTime();
    const diff = Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 9;
  }, [nextHoliday]);

  // Revoke leave action
  const handleRevoke = (reqId: string) => {
    if (window.confirm('Revoke this approved leave request? Days will be refunded to employee balance.')) {
      rejectLeaveRequest(reqId, 'Revoked by authorized executive');
      showToast('Leave request revoked and balance restored.');
    }
  };

  // Helper to get initials
  const getInitials = (name: string) => {
    if (!name) return 'EM';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // Helper to format date range
  const formatDateRange = (start: string, end: string) => {
    if (!start) return '';
    try {
      const s = new Date(start);
      const e = new Date(end);
      const sMonth = s.toLocaleDateString('en-US', { month: 'short' });
      const eMonth = e.toLocaleDateString('en-US', { month: 'short' });
      const sDay = s.getDate();
      const eDay = e.getDate();

      if (start === end) {
        return `${sDay} ${sMonth}`;
      }
      if (sMonth === eMonth) {
        return `${sDay} to ${eDay} ${sMonth}`;
      }
      return `${sDay} ${sMonth} to ${eDay} ${eMonth}`;
    } catch {
      return `${start} to ${end}`;
    }
  };

  // Format applied date
  const formatAppliedDate = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return `${d.getDate()} ${d.toLocaleDateString('en-US', { month: 'short' })}`;
    } catch {
      return dateStr;
    }
  };

  const isCurrentUserProbation = Boolean(
    (balancesList && (balancesList as any)[0]?.isProbation) ||
    (currentUser as any)?.confirmationStatus === 'probation' ||
    (currentUser as any)?.probationStatus === 'probation'
  );
  const userProbationEnd = (balancesList as any)?.[0]?.probationEndDate || (currentUser as any)?.probationEndDate;

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto pb-12 font-sans select-none text-slate-900 dark:text-zinc-100">
      {/* ======================================================== */}
      {/* 1. TOP HEADER & METRIC CARDS                            */}
      {/* ======================================================== */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Leave and holidays
        </h1>
      </div>

      {/* Probation Leave Policy Banner */}
      {isCurrentUserProbation && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/40 flex items-start gap-3.5 text-amber-950 dark:text-amber-100 shadow-xs">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed space-y-1">
            <div className="flex items-center gap-2">
              <strong className="font-bold text-sm text-amber-900 dark:text-amber-200">
                You are currently on 3-month probation
              </strong>
              {userProbationEnd && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200">
                  Ends on {userProbationEnd}
                </span>
              )}
            </div>
            <p className="text-amber-800/90 dark:text-amber-300/90">
              In accordance with company policy, paid leave is not available during probation (0 leave entitlement). Once your probation is evaluated and confirmed, 1.5 days/month leave entitlement will automatically accrue. You can still apply for <strong>Outdoor Duty (OD)</strong>.
            </p>
          </div>
        </div>
      )}

      {/* 4 TOP SUMMARY CARDS */}
      <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-zinc-800">
          {/* Card 1: On leave today / My Leave Balance */}
          {isEmployeeView ? (
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Available leave balance
              </span>
              <div className="my-2 flex items-baseline">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {totalRemainingBalance}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal">
                  days available
                </span>
              </div>
              <span className="text-xs text-slate-400 dark:text-zinc-500">
                Primary quota: {primaryBalance?.remaining ?? 15} / {primaryBalance?.allocated ?? 18} days
              </span>
            </div>
          ) : (
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                On leave today
              </span>
              <div className="my-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {onLeaveCount}
                </span>
              </div>
              <span className="text-xs text-slate-400 dark:text-zinc-500">
                Of {totalStaffCount} active staff
              </span>
            </div>
          )}

          {/* Card 2: Waiting for approval / My Pending Requests */}
          {isEmployeeView ? (
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                My pending requests
              </span>
              <div className="my-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {myPendingLeavesList.length}
                </span>
              </div>
              <span className="text-xs text-slate-400 dark:text-zinc-500">
                {myPendingLeavesList.length === 0
                  ? 'No pending leave applications'
                  : `${myPendingLeavesList.length} request${myPendingLeavesList.length > 1 ? 's' : ''} awaiting sign-off`}
              </span>
            </div>
          ) : (
            <div className="p-4 sm:p-5 flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Waiting for approval
              </span>
              <div className="my-2">
                <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {pendingLeaves.length}
                </span>
              </div>
              <span className="text-xs text-slate-400 dark:text-zinc-500">
                {pendingLeaves.length === 0
                  ? 'Manager and HR queues are clear'
                  : `${pendingLeaves.length} requests awaiting executive sign-off`}
              </span>
            </div>
          )}

          {/* Card 3: Monthly accrual */}
          <div className="p-4 sm:p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Monthly accrual
            </span>
            <div className="my-2 flex items-baseline">
              <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                1.5
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400 ml-1.5 font-normal">
                days a month
              </span>
            </div>
            <span className="text-xs text-slate-400 dark:text-zinc-500">
              Unused days roll over
            </span>
          </div>

          {/* Card 4: Next holiday for all branches */}
          <div className="p-4 sm:p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Next holiday for all branches
            </span>
            <div className="my-2">
              <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-zinc-100 truncate block">
                {nextHoliday.name}
              </span>
            </div>
            <span className="text-xs text-slate-400 dark:text-zinc-500">
              {(nextHoliday as any).dayOfWeek || 'Tuesday'} {(nextHoliday as any).displayDate || '20 Oct'}, in {daysUntilNext} days
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 1b. MY LEAVE BALANCE (Employee's own balance portfolio)  */}
      {/* ======================================================== */}
      {balancesList && balancesList.length > 0 && (
        <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
              <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100">My leave balance</h3>
            </div>
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">
              FY {new Date().getFullYear()}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-zinc-800">
            {balancesList.map((bal: any, idx: number) => {
              const isNegative = (bal.remaining ?? 0) < 0;
              return (
                <div key={idx} className="p-4 flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 truncate">
                      {bal.name || bal.type}
                    </span>
                    {isElevated && (
                      <button
                        type="button"
                        onClick={() =>
                          setAdjustingEmployee({
                            id: currentUser.id?.replace('usr-', '') || currentUser.employeeCode || '',
                            employeeCode: currentUser.employeeCode,
                            name: currentUser.name,
                            department: currentUser.department,
                            currentAllocated: bal.allocated,
                            currentUsed: bal.used,
                            currentPending: bal.pending,
                            currentRemaining: bal.remaining,
                          })
                        }
                        className="text-[10px] text-blue-600 hover:text-blue-800 dark:text-blue-400 font-semibold cursor-pointer"
                      >
                        Adjust
                      </button>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span
                      className={`text-3xl font-bold tracking-tight tabular-nums ${
                        isNegative ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-zinc-100'
                      }`}
                    >
                      {bal.remaining ?? 0}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-zinc-500">remaining</span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
                    <span>Used: {bal.used ?? 0}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-zinc-600" />
                    <span>Pending: {bal.pending ?? 0}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-zinc-600" />
                    <span>Allocated: {bal.allocated ?? 0}</span>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 font-semibold">
                      This month: {bal.usedThisMonth ?? 0} / 3 days
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 font-medium">
                      Next credit: {bal.nextCreditDate ?? '1st'} (+{bal.nextCreditAmount ?? 1.5})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. LEAVE REQUESTS SECTION                               */}
      {/* ======================================================== */}
      <div className="space-y-3">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
              Leave requests
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Each request is approved first by the reporting manager, then by HR.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {isElevated && (
              <button
                type="button"
                onClick={() => setIsBulkUploadOpen(true)}
                className="px-3 py-1.5 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-slate-200 dark:border-zinc-700 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                <span>Bulk leave upload</span>
              </button>
            )}

            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="px-3.5 py-1.5 bg-black dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-zinc-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Apply for leave</span>
            </button>
          </div>
        </div>

        {/* Colleague Substitute Coverage Alert Banner */}
        {coverCount > 0 && scopeTab !== 'cover_requests' && (
          <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 dark:text-amber-100 animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5">
              <span className="flex h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
              <div className="text-xs">
                <strong className="font-semibold text-amber-900 dark:text-amber-200">
                  Colleague Coverage Pending ({coverCount}):
                </strong>{' '}
                A colleague has designated you as their substitute covering their duties while they are on leave.
              </div>
            </div>
            <button
              onClick={() => setScopeTab('cover_requests')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer shrink-0 shadow-xs self-start sm:self-auto"
            >
              Review Coverage Requests →
            </button>
          </div>
        )}

        {/* Manager Approvals Alert Banner */}
        {pendingApprovalsCount > 0 && scopeTab !== 'approvals' && (
          <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/90 dark:bg-indigo-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-indigo-950 dark:text-indigo-100 animate-in fade-in duration-150">
            <div className="flex items-center gap-2.5">
              <span className="flex h-2.5 w-2.5 rounded-full bg-indigo-600 animate-pulse shrink-0" />
              <div className="text-xs">
                <strong className="font-semibold text-indigo-900 dark:text-indigo-200">
                  Team Approvals Awaiting Review ({pendingApprovalsCount}):
                </strong>{' '}
                Direct report leave requests are waiting for your manager authorization.
              </div>
            </div>
            <button
              onClick={() => setScopeTab('approvals')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer shrink-0 shadow-xs self-start sm:self-auto"
            >
              Review Team Approvals →
            </button>
          </div>
        )}

        {/* Filter Controls Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          {/* Left: Scope Tabs (Everyone | My team | My requests | Cover requests | Approvals) */}
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-zinc-800/80 rounded-lg text-xs font-medium border border-slate-200/60 dark:border-zinc-700/60 w-fit flex-wrap gap-1">
            {activeRole !== 'employee' && (
              <button
                onClick={() => setScopeTab('everyone')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  scopeTab === 'everyone'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Everyone
              </button>
            )}
            {(activeRole !== 'employee' || isReportingManager) && (
              <button
                onClick={() => setScopeTab('team')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  scopeTab === 'team'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                My team
              </button>
            )}
            <button
              onClick={() => setScopeTab('my')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                scopeTab === 'my'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              My requests
            </button>
            <button
              onClick={() => setScopeTab('cover_requests')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                scopeTab === 'cover_requests'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>Cover requests</span>
              {coverCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white leading-none">
                  {coverCount}
                </span>
              )}
            </button>
            {(isElevated || isDeptManager || isReportingManager) && (
              <button
                onClick={() => setScopeTab('approvals')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  scopeTab === 'approvals'
                    ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Approvals</span>
                {pendingApprovalsCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-indigo-600 text-white leading-none">
                    {pendingApprovalsCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Right: Search + Status Counts Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-zinc-900 text-xs text-slate-900 dark:text-zinc-100 pl-8 pr-3 py-1.5 rounded-lg border border-slate-200/90 dark:border-zinc-700/80 outline-none focus:border-slate-400 dark:focus:border-zinc-500 transition-colors shadow-2xs"
              />
            </div>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs rounded-lg transition-colors cursor-pointer font-medium border ${
                  statusFilter === 'all'
                    ? 'bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent font-semibold shadow-2xs'
                    : 'bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200/90 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700'
                }`}
              >
                All {allLeaveRequests.length}
              </button>
              <button
                onClick={() => setStatusFilter('approved')}
                className={`px-2.5 py-1 text-xs rounded-lg transition-colors cursor-pointer font-medium border ${
                  statusFilter === 'approved'
                    ? 'bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent font-semibold shadow-2xs'
                    : 'bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200/90 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700'
                }`}
              >
                Approved {approvedCount}
              </button>
              <button
                onClick={() => setStatusFilter('declined')}
                className={`px-2.5 py-1 text-xs rounded-lg transition-colors cursor-pointer font-medium border ${
                  statusFilter === 'declined'
                    ? 'bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent font-semibold shadow-2xs'
                    : 'bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200/90 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700'
                }`}
              >
                Declined {declinedCount}
              </button>
              {pendingLeaves.length > 0 && (
                <button
                  onClick={() => setStatusFilter('pending')}
                  className={`px-2.5 py-1 text-xs rounded-lg transition-colors cursor-pointer font-medium border ${
                    statusFilter === 'pending'
                      ? 'bg-amber-600 text-white border-transparent font-semibold shadow-2xs'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800 hover:bg-amber-100'
                  }`}
                >
                  Pending {pendingLeaves.length}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Requests Table */}
        <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-400 dark:text-zinc-500 font-medium text-[11px]">
                  <th className="py-3 pl-4 font-normal">Employee</th>
                  <th className="py-3 px-3 font-normal">Leave type</th>
                  <th className="py-3 px-3 font-normal">Dates</th>
                  <th className="py-3 px-3 font-normal">
                    {scopeTab === 'cover_requests' ? 'Handover notes' : 'Reason & Coverage'}
                  </th>
                  <th className="py-3 px-3 font-normal">Applied</th>
                  <th className="py-3 px-3 font-normal">Status</th>
                  <th className="py-3 pr-4 text-right font-normal">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                {paginatedRequests.map((req) => {
                  const isApproved = req.status === 'approved';
                  const isCancelled = req.status === 'cancelled';
                  const isDeclined = req.status === 'rejected' || (req.status as string) === 'declined' || isCancelled;
                  const isPending = !isApproved && !isDeclined;

                  // Department conflict count
                  const deptCount = deptActiveCounts[req.department || ''] || 0;
                  const hasDeptConflict = deptCount > 1;

                  // Duration text with session info
                  const sessionLabel =
                    req.session === 'first_half'
                      ? ' (AM)'
                      : req.session === 'second_half'
                      ? ' (PM)'
                      : req.session === 'start_half'
                      ? ' (Start ½)'
                      : req.session === 'end_half'
                      ? ' (End ½)'
                      : req.session === 'both_half'
                      ? ' (Start & End ½)'
                      : '';
                  const durationText =
                    req.days === 0.5 ? `Half day${sessionLabel}` : `${req.days || 1} day${req.days === 1 ? '' : 's'}${req.session && req.session !== 'full' && req.days !== 0.5 ? sessionLabel : ''}`;

                  // Aging indicator: days since applied
                  const appliedDate = new Date(req.appliedOn);
                  const agingDays = isPending && !isNaN(appliedDate.getTime())
                    ? Math.floor((new Date().getTime() - appliedDate.getTime()) / (1000 * 60 * 60 * 24))
                    : 0;

                  // Check if this is the current user's own request
                  const isSelfRequest = req.employeeId === currentUser.employeeCode || req.employeeName === currentUser.name;

                  // Check if current user is the nominated substitute for this request
                  const isCovering = Boolean(
                    (req.substituteEmployeeId && (
                      req.substituteEmployeeId === myId ||
                      req.substituteEmployeeId === currentUser.employeeCode ||
                      req.substituteEmployeeId === currentUser.id
                    )) ||
                    (req.substituteName && req.substituteName.toLowerCase().trim() === myName) ||
                    (req.substituteCode && req.substituteCode.toLowerCase().trim() === myCode)
                  );

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      {/* 1. Employee */}
                      <td className="py-3.5 pl-4 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-semibold text-xs flex items-center justify-center shrink-0">
                            {getInitials(req.employeeName)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-zinc-100 leading-tight">
                              {req.employeeName}
                            </p>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              {req.department || 'General'}, ID {req.employeeId?.replace('emp-', '')}
                            </p>
                            {hasDeptConflict && (
                              <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                <span>{deptCount} others in {req.department} off</span>
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Leave type */}
                      <td className="py-3.5 px-3 font-medium text-slate-800 dark:text-zinc-200 whitespace-nowrap">
                        {req.type.toLowerCase().includes('outdoor') || req.type.toUpperCase() === 'OD' ? (
                          <div className="flex flex-col">
                            <span className="inline-flex items-center gap-1 font-bold text-xs text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800/80 px-2.5 py-0.5 rounded-full w-fit">
                              Outdoor Duty (OD)
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium mt-0.5">
                              Counts as Present • 0 leave cut
                            </span>
                          </div>
                        ) : (
                          req.type
                        )}
                      </td>

                      {/* 3. Dates */}
                      <td className="py-3.5 px-3">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                            {formatDateRange(req.startDate, req.endDate)}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                            {durationText}
                            {(req.type.toLowerCase().includes('outdoor') || req.type.toUpperCase() === 'OD') && (
                              <span className="text-indigo-600 dark:text-indigo-400 ml-1 font-semibold">
                                (On-Duty)
                              </span>
                            )}
                          </p>
                        </div>
                      </td>

                      {/* 4. Reason or Handover Notes (Privacy: strictly HIDE reason for cover requests) */}
                      <td className="py-3.5 px-3 text-slate-600 dark:text-zinc-300 max-w-[220px]">
                        {scopeTab === 'cover_requests' ? (
                          <div>
                            <p className="text-xs text-slate-800 dark:text-zinc-200 font-medium truncate">
                              {req.handoverNotes || <span className="italic text-slate-400">No handover notes provided</span>}
                            </p>
                            <span className="text-[10px] text-slate-400 italic">Confidential coverage task</span>
                          </div>
                        ) : (
                          <div>
                            <p className="truncate font-medium text-slate-800 dark:text-zinc-200">{req.reason}</p>
                            {req.substituteName && (
                              <div className="flex items-center gap-1.5 mt-0.5 text-[10px]">
                                <span className="text-slate-400 font-medium">Cover:</span>
                                <span className="font-semibold text-slate-700 dark:text-zinc-300 truncate max-w-[90px]">
                                  {req.substituteName}
                                </span>
                                <span
                                  className={`px-1 rounded text-[9px] font-semibold ${
                                    req.substituteApprovalStatus === 'approved'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                      : req.substituteApprovalStatus === 'rejected'
                                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                  }`}
                                >
                                  {req.substituteApprovalStatus === 'approved'
                                    ? '✓ Cover'
                                    : req.substituteApprovalStatus === 'rejected'
                                    ? '✗ Declined'
                                    : '⏳ Pending'}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 5. Applied */}
                      <td className="py-3.5 px-3 text-slate-600 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                        {formatAppliedDate(req.appliedOn)}
                      </td>

                      {/* 6. Status */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {isApproved ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400 text-xs">
                                Approved
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              {req.type.toLowerCase().includes('outdoor') || req.type.toUpperCase() === 'OD'
                                ? 'Manager & HR approved (Present)'
                                : 'Manager and HR approved'}
                            </p>
                          </div>
                        ) : isCancelled ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-zinc-500" />
                              <span className="font-semibold text-slate-500 dark:text-zinc-400 text-xs">
                                Withdrawn
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              Cancelled by employee
                            </p>
                          </div>
                        ) : req.status === 'substitute_declined' ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              <span className="font-semibold text-rose-700 dark:text-rose-400 text-xs">
                                Substitute Declined
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate max-w-[160px]">
                              {req.substituteRemarks ? `"${req.substituteRemarks}"` : 'Colleague declined coverage'}
                            </p>
                          </div>
                        ) : isDeclined ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              <span className="font-semibold text-rose-700 dark:text-rose-400 text-xs">
                                Declined
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate max-w-[160px]">
                              Remark: {req.rejectionReason || 'leave request declined'}
                            </p>
                          </div>
                        ) : req.status === 'pending_substitute' ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                              <span className="font-semibold text-amber-700 dark:text-amber-400 text-xs">
                                Pending Substitute
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate max-w-[160px]">
                              Awaiting {req.substituteName || 'colleague'} coverage
                            </p>
                          </div>
                        ) : req.status === 'pending_hr' ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                              <span className="font-semibold text-purple-700 dark:text-purple-400 text-xs">
                                Pending HR
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              Awaiting HR authorization
                            </p>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                              <span className="font-semibold text-blue-700 dark:text-blue-400 text-xs">
                                Pending Manager
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                              Awaiting reporting manager
                            </p>
                            {agingDays >= 2 && (
                              <p className={`text-[10px] font-medium mt-0.5 flex items-center gap-1 ${
                                agingDays >= 5
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}>
                                <Clock className="w-3 h-3" />
                                <span>Pending {agingDays}d</span>
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      {/* 7. Action Button */}
                      <td className="py-3.5 pr-4 pl-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Verifiable Audit Timeline Button */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTimelineRequest(req);
                              setTimelineModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer shadow-2xs"
                            title="View Full Approval Timeline & Approver Audit Trail"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>

                          {/* Cover Request Actions (Substitute stage) */}
                          {(scopeTab === 'cover_requests' || isCovering) && req.status === 'pending_substitute' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSubRequest(req);
                                  setSubDecisionMode('approve');
                                  setSubDecisionOpen(true);
                                }}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Accept</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedSubRequest(req);
                                  setSubDecisionMode('decline');
                                  setSubDecisionOpen(true);
                                }}
                                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                              >
                                <XCircle className="w-3 h-3" />
                                <span>Decline</span>
                              </button>
                            </>
                          )}

                          {/* Applicant Change Substitute Option */}
                          {isSelfRequest && (req.status === 'pending_substitute' || req.status === 'substitute_declined') && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReassignRequest(req);
                                setIsReassignOverride(false);
                                setReassignModalOpen(true);
                              }}
                              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                            >
                              Change substitute
                            </button>
                          )}

                          {/* HR Administrative Override for substitute stage */}
                          {isElevated && (req.status === 'pending_substitute' || req.status === 'substitute_declined') && scopeTab !== 'cover_requests' && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReassignRequest(req);
                                setIsReassignOverride(true);
                                setReassignModalOpen(true);
                              }}
                              className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 dark:border-purple-800 dark:bg-purple-950/40 dark:text-purple-300 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                              title="HR Administrative Override"
                            >
                              Override
                            </button>
                          )}

                          {isApproved ? (
                            canManageLeaves ? (
                              <button
                                onClick={() => handleRevoke(req.id)}
                                className="px-3 py-1 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700 text-xs font-medium text-slate-700 dark:text-zinc-300 rounded-lg transition-colors cursor-pointer shadow-2xs"
                              >
                                Revoke
                              </button>
                            ) : null
                          ) : isPending ? (
                            <>
                              {canManageLeaves && (req.status === 'pending_manager' || req.status === 'pending_hr' || req.status === 'pending') && (
                                <>
                                  {isSuperAdmin ? (
                                    <button
                                      onClick={() => hrApproveLeave(req.id)}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                                      title="One-Click Super Admin Direct Approve"
                                    >
                                      Approve
                                    </button>
                                  ) : req.status === 'pending_manager' ? (
                                    <button
                                      onClick={() => managerApproveLeave(req.id)}
                                      className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:text-zinc-900 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                                    >
                                      Forward to HR
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => hrApproveLeave(req.id)}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                                    >
                                      HR Approve
                                    </button>
                                  )}
                                  <button
                                    onClick={() => openRejectLeaveModal(req)}
                                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                                  >
                                    Decline
                                  </button>
                                </>
                              )}
                              {isSelfRequest && req.status !== 'approved' && req.status !== 'rejected' && req.status !== 'cancelled' && (
                                <button
                                  onClick={() => {
                                    if (window.confirm('Withdraw this leave request? Pending balance will be restored.')) {
                                      cancelLeaveRequest(req.id);
                                    }
                                  }}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 border border-slate-200/80 dark:border-zinc-700 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                                >
                                  Withdraw
                                </button>
                              )}
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredRequests.length === 0 && (
              <div className="text-center py-12 text-slate-400 dark:text-zinc-500 text-xs">
                No leave requests found matching current filter criteria.
              </div>
            )}
          </div>

          {/* Table Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-slate-100 dark:border-zinc-800 text-xs text-slate-400 dark:text-zinc-500">
            <span>
              Showing {filteredRequests.length} of {allLeaveRequests.length} requests
            </span>
            <span>
              Revoking an approved request returns the days to the employee's balance.
            </span>
          </div>

          <PaginationControl
            currentPage={currentPage}
            totalPages={Math.ceil(filteredRequests.length / itemsPerPage) || 1}
            totalRecords={filteredRequests.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
            itemLabel="leave requests"
          />
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. 2026 HOLIDAY CALENDAR SECTION                         */}
      {/* ======================================================== */}
      <div className="space-y-4 pt-2">
        {/* Calendar Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
              2026 holiday calendar
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {branchFilteredHolidays.length} holidays, national, gazetted and regional, across your branches.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            {/* Branch Selector */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <span>Branch</span>
              <div className="relative">
                <select
                  value={selectedHolidayBranch}
                  onChange={(e) => setSelectedHolidayBranch(e.target.value)}
                  className="bg-white dark:bg-zinc-800 text-xs text-slate-800 dark:text-zinc-200 border border-slate-200/90 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 pr-7 appearance-none outline-none font-medium cursor-pointer shadow-2xs"
                >
                  <option value="all">All branches</option>
                  <option value="Head Office">Head Office</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsBulkHolidayModalOpen(true)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <span>Upload Holidays (.xlsx)</span>
              </button>
              <button
                onClick={() => setGlobalActiveTab('branches')}
                className="px-3 py-1.5 bg-white dark:bg-zinc-800 border border-slate-200/90 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-800 dark:text-zinc-200 rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                Branch Hub
              </button>
            </div>
          </div>
        </div>

        {/* Visual Year Timeline Bar */}
        <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-5 shadow-2xs space-y-4">
          <div className="grid grid-cols-12 gap-1 relative pt-4 pb-2">
            {/* Horizontal timeline base line */}
            <div className="absolute top-9 left-2 right-2 h-px bg-slate-200 dark:bg-zinc-800" />

            {[
              { month: 'Jan', num: 1, hasPin: true, isTall: true },
              { month: 'Feb', num: 2, hasPin: false },
              { month: 'Mar', num: 3, hasPin: true, count: 2 },
              { month: 'Apr', num: 4, hasPin: true, count: 2 },
              { month: 'May', num: 5, hasPin: true },
              { month: 'Jun', num: 6, hasPin: false },
              { month: 'Jul', num: 7, hasPin: false },
              { month: 'Aug', num: 8, hasPin: true, count: 2 },
              { month: 'Sep', num: 9, hasPin: false },
              { month: 'Oct', num: 10, isCurrent: true, hasPin: true, count: 2 },
              { month: 'Nov', num: 11, hasPin: true, count: 2, isTall: true },
              { month: 'Dec', num: 12, hasPin: true, count: 2, isTall: true },
            ].map((m) => (
              <div key={m.month} className="flex flex-col items-center relative z-10">
                {/* Pin marker */}
                <div className="h-9 flex items-end justify-center mb-1">
                  {m.isCurrent ? (
                    <div className="flex flex-col items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-900 dark:bg-zinc-100" />
                      <span className="w-0.5 h-6 bg-slate-900 dark:bg-zinc-100" />
                    </div>
                  ) : m.hasPin ? (
                    <div className="flex items-end gap-0.5">
                      <span
                        className={`w-0.5 ${
                          m.isTall ? 'h-6' : 'h-4'
                        } ${
                          m.num < 10
                            ? 'bg-slate-300 dark:bg-zinc-700'
                            : 'bg-slate-900 dark:bg-zinc-100'
                        }`}
                      />
                      {m.count && m.count > 1 && (
                        <span
                          className={`w-0.5 ${
                            m.isTall ? 'h-5' : 'h-3.5'
                          } ${
                            m.num < 10
                              ? 'bg-slate-300 dark:bg-zinc-700'
                              : 'bg-slate-900 dark:bg-zinc-100'
                          }`}
                        />
                      )}
                    </div>
                  ) : (
                    <span className="w-0.5 h-2 bg-slate-100 dark:bg-zinc-800" />
                  )}
                </div>

                {/* Month label */}
                <span
                  className={`text-[11px] font-medium ${
                    m.isCurrent
                      ? 'font-bold text-slate-900 dark:text-zinc-100'
                      : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {m.month}
                </span>
              </div>
            ))}
          </div>

          {/* Timeline Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[11px] text-slate-500 dark:text-zinc-400">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-0.5 h-3 bg-slate-900 dark:bg-zinc-100 inline-block" />
                <span>Coming up</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-0.5 h-3 bg-slate-300 dark:bg-zinc-700 inline-block" />
                <span>Passed</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-900 dark:bg-zinc-100 inline-block" />
                <span className="font-semibold text-slate-900 dark:text-zinc-100">Today, 11 Oct</span>
              </span>
            </div>
            <span className="text-slate-400 dark:text-zinc-500">
              Taller marks apply to all branches
            </span>
          </div>
        </div>

        {/* 2-Column Holiday List: Coming Up vs Earlier This Year */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Coming up (7 cols) */}
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100">
              Coming up
            </h3>

            <div className="space-y-2.5">
              {upcomingHolidays.map((h: any) => {
                const hDate = new Date(h.date);
                const monthShort = hDate.toLocaleDateString('en-US', { month: 'short' });
                const dayNum = hDate.getDate();

                // Days calculation from Oct 11, 2026
                const d1 = new Date('2026-10-11').getTime();
                const d2 = new Date(h.date).getTime();
                const diffDays = Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24));

                return (
                  <div
                    key={h.id || h.name}
                    className="p-3.5 bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 shadow-2xs flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Date Badge */}
                      <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/60 dark:border-zinc-700/60 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-zinc-400">
                          {monthShort}
                        </span>
                        <span className="text-lg font-black text-slate-900 dark:text-zinc-100 leading-tight">
                          {dayNum}
                        </span>
                      </div>

                      {/* Content */}
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100 leading-tight truncate">
                          {h.name}
                        </h4>
                        {h.description && (
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {h.description}
                          </p>
                        )}
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 font-medium">
                            {h.type}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 font-medium">
                            {h.branchName || 'All branches'}
                          </span>
                          {h.isSunday && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-medium">
                              Falls on a Sunday
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Days countdown */}
                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-zinc-100 block">
                        In {diffDays} days
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {h.dayOfWeek || 'Sunday'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Earlier this year (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100">
              Earlier this year
            </h3>

            <div className="bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/90 dark:border-zinc-800 p-4 shadow-2xs divide-y divide-slate-100 dark:divide-zinc-800">
              {pastHolidays.map((h: any) => (
                <div
                  key={h.id || h.name}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-slate-500 dark:text-zinc-400 w-14 shrink-0 tabular-nums">
                      {h.displayDate || h.date}
                    </span>
                    <span className="font-medium text-slate-800 dark:text-zinc-200 truncate">
                      {h.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 dark:text-zinc-500 shrink-0 font-medium ml-2">
                    {h.branchName || 'All'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Holiday Upload Modal */}
      <BulkHolidayUploadModal
        isOpen={isBulkHolidayModalOpen}
        onClose={() => setIsBulkHolidayModalOpen(false)}
        branches={branches}
        onSuccess={refreshHolidays}
      />

      {/* Bulk Leave Balance Upload Modal */}
      <BulkLeaveUploadModal
        isOpen={isBulkUploadOpen}
        onClose={() => setIsBulkUploadOpen(false)}
      />

      {/* Single Employee Balance Adjustment Modal */}
      <SingleLeaveAdjustmentModal
        isOpen={Boolean(adjustingEmployee)}
        onClose={() => setAdjustingEmployee(null)}
        employee={adjustingEmployee}
      />

      {/* Leave Approval Timeline Modal */}
      <LeaveTimelineModal
        isOpen={timelineModalOpen}
        onClose={() => {
          setTimelineModalOpen(false);
          setSelectedTimelineRequest(null);
        }}
        leaveId={selectedTimelineRequest?.id || null}
        requestSummary={
          selectedTimelineRequest
            ? {
                employeeName: selectedTimelineRequest.employeeName,
                type: selectedTimelineRequest.type,
                startDate: selectedTimelineRequest.startDate,
                endDate: selectedTimelineRequest.endDate,
                days: selectedTimelineRequest.days,
                status: selectedTimelineRequest.status,
              }
            : undefined
        }
      />

      {/* Substitute Coverage Decision Modal */}
      <SubstituteDecisionModal
        isOpen={subDecisionOpen}
        onClose={() => {
          setSubDecisionOpen(false);
          setSelectedSubRequest(null);
        }}
        leaveRequest={selectedSubRequest}
        mode={subDecisionMode}
        onConfirm={async (leaveId, remarks) => {
          if (subDecisionMode === 'approve') {
            await substituteApproveLeave(leaveId, remarks);
          } else {
            await substituteDeclineLeave(leaveId, remarks);
          }
        }}
      />

      {/* Reassign Substitute Modal */}
      <ReassignSubstituteModal
        isOpen={reassignModalOpen}
        onClose={() => {
          setReassignModalOpen(false);
          setSelectedReassignRequest(null);
          setIsReassignOverride(false);
        }}
        leaveRequest={selectedReassignRequest}
        isOverride={isReassignOverride}
        onConfirm={async (leaveId, subId, handover, remarks) => {
          await reassignLeaveSubstitute(leaveId, subId, handover, remarks);
        }}
        onBypass={async (leaveId, remarks) => {
          await leaveService.updateStatus(leaveId, 'pending_manager', remarks, 'bypass_substitute', remarks);
          showToast('Substitute stage bypassed! Request advanced directly to manager review.');
        }}
      />
    </div>
  );
};
