import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  CalendarCheck,
  Plus,
  CheckCircle2,
  XCircle,
  Calendar,
  Clock,
  Search,
  Filter,
  Check,
  X,
  Users,
  AlertTriangle,
  FileText,
  BarChart2,
  ChevronDown,
  Building,
  Building2,
  MapPin,
  UserCheck,
  Palmtree,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { holidayService, adminService } from '../../services/api';
import { HolidayItem, BranchItem } from '../../types/hrms';

export const LeaveView: React.FC = () => {
  const {
    currentUser,
    leaveBalances,
    leaveRequests,
    approveLeaveRequest,
    managerApproveLeave,
    hrApproveLeave,
    rejectLeaveRequest,
    openRejectLeaveModal,
    setModalState,
    activeRole,
    employees,
    showToast,
    setActiveTab: setGlobalActiveTab,
  } = useHRMS();

  const isSuperAdmin = activeRole === 'super_admin';
  const isHR = activeRole === 'hr_manager';
  const isDeptManager = activeRole === 'department_manager';
  const isElevated = isSuperAdmin || isHR;

  // Check if current user is assigned as Reporting Manager for any colleagues in the roster
  const isReportingManager = React.useMemo(() => {
    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = currentUser.employeeCode;
    const myId = currentUser.id?.replace('usr-', '');
    return employees.some(
      (e) =>
        e.id !== currentUser.id &&
        e.employee_code !== myCode &&
        ((e.reporting_manager && (e.reporting_manager.toLowerCase().trim() === myName || e.reporting_manager.toLowerCase().includes(myName))) ||
          (e.reportingManager && (e.reportingManager.toLowerCase().trim() === myName || e.reportingManager.toLowerCase().includes(myName))) ||
          (e.reportingManagerId && (e.reportingManagerId === myId || e.reportingManagerId === myCode)))
    );
  }, [employees, currentUser]);

  const canManageLeaves = isElevated || isDeptManager || isReportingManager;

  const isDirectReport = (req: any) => {
    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = currentUser.employeeCode;
    const myId = currentUser.id?.replace('usr-', '');

    if (req.reportingManagerId && (req.reportingManagerId === myId || req.reportingManagerId === myCode)) {
      return true;
    }
    if (
      req.reportingManager &&
      (req.reportingManager.toLowerCase().trim() === myName ||
        req.reportingManager.toLowerCase().includes(myName) ||
        myName.includes(req.reportingManager.toLowerCase().trim()))
    ) {
      return true;
    }
    if (
      req.reporting_manager &&
      (req.reporting_manager.toLowerCase().trim() === myName ||
        req.reporting_manager.toLowerCase().includes(myName) ||
        myName.includes(req.reporting_manager.toLowerCase().trim()))
    ) {
      return true;
    }

    const emp = employees.find(
      (e) => e.employee_code === req.employeeId || e.id === req.employeeId || e.name === req.employeeName
    );
    if (emp) {
      if (emp.reportingManagerId && (emp.reportingManagerId === myId || emp.reportingManagerId === myCode)) {
        return true;
      }
      if (
        emp.reporting_manager &&
        (emp.reporting_manager.toLowerCase().trim() === myName ||
          emp.reporting_manager.toLowerCase().includes(myName) ||
          myName.includes(emp.reporting_manager.toLowerCase().trim()))
      ) {
        return true;
      }
      if (
        emp.reportingManager &&
        (emp.reportingManager.toLowerCase().trim() === myName ||
          emp.reportingManager.toLowerCase().includes(myName) ||
          myName.includes(emp.reportingManager.toLowerCase().trim()))
      ) {
        return true;
      }
    }
    return false;
  };

  const isHRorAdmin = canManageLeaves;
  const [activeSubTab, setActiveSubTab] = useState<'applications' | 'roster' | 'matrix' | 'holidays'>('applications');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState(
    activeRole === 'department_manager' && currentUser.department ? currentUser.department : 'all'
  );
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [leaveFilterTab, setLeaveFilterTab] = useState<'all' | 'reports' | 'my'>('all');

  // Filter requests based on user role and reporting manager hierarchy
  const filteredRequests = leaveRequests.filter((req) => {
    const isSelf = req.employeeId === currentUser.employeeCode || req.employeeName === currentUser.name;
    const isReport = isDirectReport(req);

    if (!canManageLeaves) {
      // Regular employees with no reports only see their own requests
      return isSelf;
    }

    // Role-specific scoping
    if (!isElevated) {
      if (isDeptManager) {
        const inDept = req.department && currentUser.department && req.department.toLowerCase() === currentUser.department.toLowerCase();
        if (!inDept && !isReport && !isSelf) return false;
      } else if (isReportingManager) {
        if (!isReport && !isSelf) return false;
      }
    }

    if (leaveFilterTab === 'reports' && !isReport) return false;
    if (leaveFilterTab === 'my' && !isSelf) return false;

    const matchesSearch =
      req.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || req.department === selectedDept;
    const matchesStatus =
      selectedStatus === 'all' ||
      req.status === selectedStatus ||
      (selectedStatus === 'pending' && (req.status === 'pending_manager' || req.status === 'pending_hr' || req.status === 'pending'));
    return matchesSearch && matchesDept && matchesStatus;
  });

  const pendingLeaves = leaveRequests.filter(
    (r) => r.status === 'pending_manager' || r.status === 'pending_hr' || r.status === 'pending'
  );

  // Active leaves count per department for conflict warning
  const deptActiveCounts = leaveRequests.reduce((acc: Record<string, number>, r) => {
    if (r.status === 'approved' || r.status === 'pending_manager' || r.status === 'pending_hr') {
      const dept = r.department || 'General';
      acc[dept] = (acc[dept] || 0) + 1;
    }
    return acc;
  }, {});

  const todayStr = new Date().toISOString().split('T')[0];
  const onLeaveTodayList = leaveRequests.filter((r) => {
    if (r.status !== 'approved') return false;
    return (r.startDate <= todayStr && r.endDate >= todayStr) || r.appliedOn === todayStr;
  });
  const onLeaveCount = onLeaveTodayList.length;
  const totalStaffCount = employees?.length || 107;
  const onLeavePercent = ((onLeaveCount / totalStaffCount) * 100).toFixed(1);

  const upcomingHolidays = [
    { date: '02 Oct 2026', name: 'Gandhi Jayanti', type: 'National Holiday', day: 'Friday' },
    { date: '20 Oct 2026', name: 'Dussehra (Vijayadashami)', type: 'Gazetted Holiday', day: 'Tuesday' },
    { date: '08 Nov 2026', name: 'Diwali (Deepavali)', type: 'National Holiday', day: 'Sunday' },
    { date: '25 Dec 2026', name: 'Christmas Day', type: 'Gazetted Holiday', day: 'Friday' },
  ];

  // Dynamic live holidays and branches for branch-scoped calendar view
  const [liveHolidays, setLiveHolidays] = useState<HolidayItem[]>([]);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [selectedHolidayBranch, setSelectedHolidayBranch] = useState<string>('all');
  const [loadingHolidays, setLoadingHolidays] = useState(false);

  useEffect(() => {
    adminService.getBranches().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setBranches(res.data);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setLoadingHolidays(true);
    holidayService
      .getHolidays({
        branchId: selectedHolidayBranch !== 'all' ? selectedHolidayBranch : undefined,
      })
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setLiveHolidays(res.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingHolidays(false));
  }, [selectedHolidayBranch]);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Top KPI Summary */}
      {isHRorAdmin ? (
        /* HR Organization Summary */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="On Leave Today"
            value={`${onLeaveCount} Staff`}
            subtitle={`${onLeavePercent}% of active workforce (${totalStaffCount} total)`}
            icon={Palmtree}
            accentColor="amber"
          />
          <MetricCard
            title="Pending Approvals"
            value={`${pendingLeaves.length} Requests`}
            subtitle="Manager & HR Queue"
            icon={Clock}
            accentColor="brand"
          />
          <MetricCard
            title="Monthly Accrual Rate"
            value="1.5 Days / mo"
            subtitle="Cumulative rollover rule"
            icon={CheckCircle2}
            accentColor="purple"
          />
          <MetricCard
            title="Upcoming Public Holiday"
            value="02 Oct 2026"
            subtitle="Gandhi Jayanti (Friday)"
            icon={Calendar}
            accentColor="blue"
          />
        </div>
      ) : (
        /* Employee Personal Leave Balances (Single 1.5 Leave Rule) */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Available Leave"
              value={`${leaveBalances[0]?.remaining ?? 10.5} Days`}
              subtitle={`Of ${leaveBalances[0]?.accruedYTD ?? 13.5} accrued days YTD`}
              icon={CalendarCheck}
              accentColor="brand"
            />
            <MetricCard
              title="Monthly Accrual"
              value="1.5 Days / mo"
              subtitle="Unused quota rolls over & accumulates"
              icon={CheckCircle2}
              accentColor="purple"
            />
            <MetricCard
              title="Leaves Taken"
              value={`${leaveBalances[0]?.used ?? 3} Days`}
              subtitle="Approved time-off this year"
              icon={Palmtree}
              accentColor="blue"
            />
            <MetricCard
              title="Pending Approvals"
              value={`${leaveBalances[0]?.pending ?? 0} Days`}
              subtitle="In manager & HR review pipeline"
              icon={Clock}
              accentColor="amber"
            />
          </div>

          {/* Quick Apply Banner */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Need time off work?</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Apply for leave (Max 3 days per application • 1.5 days/mo accrual) • Reviewed by Dept Manager then authorized by HR</p>
              </div>
            </div>
            <Button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              className="rounded-xl px-4 py-2 text-xs font-semibold shadow-xs shrink-0 cursor-pointer"
            >
              Apply For Leave
            </Button>
          </div>
        </div>
      )}

      {/* 2. Main Leave Content */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {canManageLeaves ? 'Leave Applications & Approval Pipeline' : 'My Leave Applications & Status'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {canManageLeaves
                ? 'Review employee time-off requests across Reporting Manager (Stage 1) and HR Authorization (Stage 2)'
                : `Showing leave applications and balance history for ${currentUser.name} (${currentUser.employeeCode})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageLeaves ? (
              <>
                {(isReportingManager || isDeptManager) && (
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-[var(--surface-2)] p-0.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)]">
                    <button
                      onClick={() => setLeaveFilterTab('all')}
                      className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                        leaveFilterTab === 'all'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      All Visible
                    </button>
                    <button
                      onClick={() => setLeaveFilterTab('reports')}
                      className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                        leaveFilterTab === 'reports'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-purple-700 dark:text-purple-300 shadow-2xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <span>Direct Reports</span>
                      {pendingLeaves.filter(isDirectReport).length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-amber-500 text-white font-black">
                          {pendingLeaves.filter(isDirectReport).length}
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => setLeaveFilterTab('my')}
                      className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors cursor-pointer ${
                        leaveFilterTab === 'my'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      My Leaves
                    </button>
                  </div>
                )}

                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search employee..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white pl-8 pr-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] focus:bg-white dark:focus:bg-[var(--surface-1)] focus:border-slate-400 dark:focus:border-slate-500 outline-none transition-colors"
                  />
                </div>

                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 outline-none font-medium cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">All Pending</option>
                  <option value="pending_manager">Stage 1: Pending Reporting Manager</option>
                  <option value="pending_hr">Stage 2: Pending HR Sign-Off</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>

                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
                  icon={<Plus className="w-3.5 h-3.5" />}
                  className="text-xs rounded-xl"
                >
                  Apply Leave
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="primary"
                onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="text-xs rounded-xl"
              >
                New Leave Application
              </Button>
            )}
          </div>
        </div>

        {/* Requests Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                {isHRorAdmin && <th className="pb-3 pl-2">Employee</th>}
                <th className={`pb-3 ${!isHRorAdmin ? 'pl-2' : ''}`}>Leave Type</th>
                <th className="pb-3">Duration</th>
                <th className="pb-3">Days</th>
                <th className="pb-3">Reason</th>
                <th className="pb-3">Applied On</th>
                <th className="pb-3">Approval Stage</th>
                <th className="pb-3">Status</th>
                {isHRorAdmin && <th className="pb-3 text-right pr-2">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]/60">
              {filteredRequests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                  {isHRorAdmin && (
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        <img src={req.avatar} alt={req.employeeName} className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[var(--color-border)]" />
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white leading-tight">{req.employeeName}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">{req.employeeId} • {req.department}</p>
                            {req.phone && <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">📞 {req.phone}</span>}
                            {deptActiveCounts[req.department] > 1 && (
                              <span className="px-1.5 py-0.2 text-[9px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded border border-amber-200/60 dark:border-amber-800/60" title={`${deptActiveCounts[req.department]} active leaves in ${req.department}`}>
                                ⚠️ {deptActiveCounts[req.department]} in dept
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className={`py-3.5 font-semibold text-slate-900 dark:text-white ${!isHRorAdmin ? 'pl-2' : ''}`}>
                    {req.type}
                  </td>
                  <td className="py-3.5 font-mono text-slate-700 dark:text-slate-300 tabular-nums">{req.startDate} to {req.endDate}</td>
                  <td className="py-3.5 font-semibold font-mono text-slate-900 dark:text-white tabular-nums">{req.days} d</td>
                  <td className="py-3.5 text-slate-600 dark:text-slate-300 max-w-xs truncate italic">"{req.reason}"</td>
                  <td className="py-3.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">{req.appliedOn}</td>
                  
                  {/* Approval Stage Column */}
                  <td className="py-3.5">
                    {req.status === 'pending_manager' || req.status === 'pending' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-800/60" title={`Awaiting approval from direct reporting manager: ${req.reportingManager || req.reporting_manager || 'Reporting Manager'}`}>
                        <Clock className="w-3 h-3 text-amber-600" /> Stage 1: Reporting Manager Review ({req.reportingManager || req.reporting_manager || 'Supervisor'})
                      </span>
                    ) : req.status === 'pending_hr' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded-md border border-sky-200/60 dark:border-sky-800/60" title={`Reporting Manager approved. Now awaiting HR sign-off.`}>
                        <CheckCircle2 className="w-3 h-3 text-sky-600 dark:text-sky-400" /> Stage 2: Forwarded to HR {req.managerApprovedBy ? `(by ${req.managerApprovedBy})` : ''}
                      </span>
                    ) : req.status === 'approved' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-800/60">
                        <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Complete (HR Approved)
                      </span>
                    ) : (
                      <div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md border border-rose-200/60 dark:border-rose-800/60">
                          <XCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" /> Declined
                        </span>
                        {req.rejectionReason && (
                          <div className="mt-1 flex items-start gap-1 text-[10px] text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/30 px-2 py-0.5 rounded-md border border-rose-100 dark:border-rose-900/40 max-w-xs" title={req.rejectionReason}>
                            <span className="font-semibold shrink-0">Remarks:</span>
                            <span className="truncate italic">{req.rejectionReason}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5">
                    <Badge
                      variant={
                        req.status === 'approved'
                          ? 'success'
                          : req.status === 'pending_hr'
                          ? 'info'
                          : req.status === 'pending_manager' || req.status === 'pending'
                          ? 'warning'
                          : 'error'
                      }
                      dot
                    >
                      {req.status === 'pending_manager'
                        ? 'PENDING MGR'
                        : req.status === 'pending_hr'
                        ? 'PENDING HR'
                        : req.status.toUpperCase()}
                    </Badge>
                  </td>

                  {/* Multi-Stage Action Column */}
                  {isHRorAdmin && (
                    <td className="py-3.5 text-right pr-2">
                      {req.status === 'pending_manager' || req.status === 'pending' ? (
                        /* Stage 1: Reporting Manager review */
                        req.employeeId === currentUser.employeeCode || req.employeeName === currentUser.name ? (
                          <span className="text-[11px] font-medium text-amber-600 italic">
                            Your Application (In Review)
                          </span>
                        ) : isSuperAdmin ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => hrApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Direct Approve (Super Admin One-Click Override)"
                            >
                              <Check className="w-3 h-3" />
                              <span>Direct Approve</span>
                            </button>
                            <button
                              onClick={() => managerApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Approve as Manager and forward to HR"
                            >
                              <Check className="w-3 h-3" />
                              <span>Pass to HR</span>
                            </button>
                            <button
                              onClick={() => openRejectLeaveModal(req)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-medium text-[11px] border border-rose-200/80 dark:border-rose-900/60 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Reject leave application with remarks"
                            >
                              <X className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (isDirectReport(req) || (isDeptManager && req.department === currentUser.department)) ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => managerApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title={`Approve direct report's leave and forward to HR for final sign-off`}
                            >
                              <Check className="w-3 h-3" />
                              <span>Forward to HR</span>
                            </button>
                            <button
                              onClick={() => openRejectLeaveModal(req)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-medium text-[11px] border border-rose-200/80 dark:border-rose-900/60 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Reject leave application with remarks"
                            >
                              <X className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          /* If HR Manager viewing Stage 1: Must wait for Reporting Manager! */
                          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded border border-amber-200/60 dark:border-amber-800/60 flex items-center justify-end gap-1">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Awaiting Reporting Mgr ({req.reportingManager || req.reporting_manager || 'Supervisor'})</span>
                          </span>
                        )
                      ) : req.status === 'pending_hr' ? (
                        /* Stage 2: HR Authorization */
                        isHR || isSuperAdmin ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => hrApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="HR Final Approval and Balance Deduction"
                            >
                              <Check className="w-3 h-3" />
                              <span>HR Approve</span>
                            </button>
                            <button
                              onClick={() => openRejectLeaveModal(req)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-medium text-[11px] border border-rose-200/80 dark:border-rose-900/60 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Reject leave application with remarks"
                            >
                              <X className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded-md border border-sky-200/60 dark:border-sky-800/60 flex items-center justify-end gap-1">
                            <Check className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                            <span>Passed by Reporting Mgr (With HR)</span>
                          </span>
                        )
                      ) : req.status === 'approved' ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Approved</span>
                          </span>
                          {activeRole === 'super_admin' && (
                            <button
                              onClick={() => {
                                if (window.confirm('Revoke this approved leave? Quota will be refunded back to the employee.')) {
                                  rejectLeaveRequest(req.id, 'Revoked by Super Admin');
                                }
                              }}
                              className="px-2 py-0.5 rounded-md text-[10px] font-medium text-amber-700 dark:text-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/60 cursor-pointer transition-colors"
                              title="Revoke and refund leave days"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-end">
                          <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            Rejected
                          </span>
                          {req.rejectionReason && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 italic max-w-[160px] truncate" title={req.rejectionReason}>
                              "{req.rejectionReason}"
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {filteredRequests.length === 0 && (
            <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
              <CalendarCheck className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              No leave requests found.
            </div>
          )}
        </div>
      </Card>

      {/* 3. Official Company & Branch Statutory Holidays Schedule */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                2026 Statutory Holiday Calendar
              </h3>
              {!isHRorAdmin && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 tracking-normal">
                  📍 {currentUser.branch || 'Head Office'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {!isHRorAdmin
                ? `Mandatory statutory holidays for ${currentUser.branch || 'Head Office'} and nationwide gazetted dates`
                : 'Mandatory statutory and regional enterprise holidays scheduled across branch campuses'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isHRorAdmin && (
              <div className="flex items-center gap-1.5">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">Campus:</label>
                <select
                  value={selectedHolidayBranch}
                  onChange={(e) => setSelectedHolidayBranch(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs font-medium text-slate-800 dark:text-slate-100 outline-none"
                >
                  <option value="all">All Campuses</option>
                  <option value="corporate">Corporate / National Only</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isHRorAdmin && (
              <button
                type="button"
                onClick={() => setGlobalActiveTab('branches')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors flex items-center gap-1 border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer"
              >
                <span>Branch Hub & Upload</span>
                <ChevronDown className="w-3.5 h-3.5 -rotate-90" />
              </button>
            )}

            <Badge variant="purple">
              {liveHolidays.length > 0 ? `${liveHolidays.length} Holidays` : '4 Upcoming'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(liveHolidays.length > 0 ? liveHolidays : upcomingHolidays).map((h: any) => (
            <div
              key={h.id || h.name}
              className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 uppercase">{h.type}</span>
                  {h.branchName && (
                    <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)] text-slate-600 dark:text-slate-300 truncate max-w-[130px]">
                      {h.branchName}
                    </span>
                  )}
                </div>
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white mt-1">{h.name}</h4>
                {h.description && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{h.description}</p>
                )}
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs font-mono font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                <span>{h.date}</span>
                <span className="text-[11px] font-sans font-medium text-emerald-600 dark:text-emerald-400">{h.dayOfWeek || h.day}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
