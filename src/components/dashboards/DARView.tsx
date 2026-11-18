import React, { useState, useMemo, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Users,
  Send,
  Search,
  Plus,
  Trash2,
  Eye,
  Check,
  Bell,
  ShieldCheck,
  Timer,
  AlertTriangle,
  XCircle,
  RotateCcw,
  Save,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { Card } from '../common/Card';
import { useISTDate } from '../../utils/istDate';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { DailyActivityReport, DARTaskItem } from '../../types/hrms';

const STATUS_CONFIG: Record<string, { label: string; variant: string; icon?: any }> = {
  draft: { label: 'Draft', variant: 'neutral' },
  submitted: { label: 'Submitted', variant: 'success' },
  late: { label: 'Late', variant: 'rose' },
  reviewed: { label: 'Reviewed', variant: 'brand' },
  approved: { label: 'Approved', variant: 'brand' },
  rejected: { label: 'Rejected', variant: 'rose' },
  pending: { label: 'Pending', variant: 'warning' },
};

function getStatusBadge(status: string, extra?: string) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <Badge variant={config.variant as any} dot>
      {config.label}
      {extra ? ` • ${extra}` : ''}
    </Badge>
  );
}

export const DARView: React.FC = () => {
  const {
    currentUser,
    activeRole,
    employees,
    dailyActivityReports,
    refreshDARs,
    submitDAR,
    reviewDAR,
    rejectDAR,
    remindPendingDAR,
    showToast,
  } = useHRMS();

  const isHRorAdmin = activeRole === 'super_admin' || activeRole === 'hr_manager' || activeRole === 'department_manager';
  const todayStr = useISTDate();

  // Dynamic Reporting Manager Check (user has direct reportees in the company)
  const isReportingManager = useMemo(() => {
    if (isHRorAdmin) return true;
    const myId = (currentUser?.id || '').replace(/^usr-cmk-|^usr-/, '');
    const myCode = currentUser?.employeeCode || '';
    const myName = (currentUser?.name || '').toLowerCase().trim();

    return (employees || []).some((emp) => {
      const mgrId = emp.reportingManagerId || (emp as any).reporting_manager_id;
      const mgrName = (emp.reporting_manager || (emp as any).reportingManagerName || '').toLowerCase().trim();
      return (
        (mgrId && (mgrId === myId || mgrId === myCode || mgrId === currentUser?.id || mgrId === `emp-cmk-${myCode}`)) ||
        (mgrName && myName && (mgrName === myName || mgrName.includes(myName)))
      );
    });
  }, [isHRorAdmin, employees, currentUser]);

  const canManageDARs = isHRorAdmin || isReportingManager;

  // Helper to normalize dates consistently across ISO strings and YYYY-MM-DD
  const normalizeDate = (d: any): string => {
    if (!d) return '';
    if (typeof d === 'string') {
      return d.includes('T') ? d.split('T')[0] : d;
    }
    if (d instanceof Date) {
      return d.toISOString().split('T')[0];
    }
    return String(d).split('T')[0];
  };

  // Selected date for HR / Manager inspection (defaults to today)
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [viewScope, setViewScope] = useState<'selected_date' | 'recent_7_days'>('selected_date');
  const [activeTab, setActiveTab] = useState<'submitted' | 'pending' | 'my_dars'>('submitted');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Inspection Modal State
  const [inspectingDAR, setInspectingDAR] = useState<DailyActivityReport | null>(null);
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewAction, setReviewAction] = useState<'review' | 'approve' | 'reject'>('review');

  // Employee Submission Form State (for today or selected date)
  const [isSubmitFormOpen, setIsSubmitFormOpen] = useState(false);
  const [formDate, setFormDate] = useState(todayStr);
  const [formTotalHours, setFormTotalHours] = useState(8.5);
  const [formSummary, setFormSummary] = useState('');
  const [formChallenges, setFormChallenges] = useState('');
  const [formNextDayPlan, setFormNextDayPlan] = useState('');
  const [formTasks, setFormTasks] = useState<DARTaskItem[]>([
    {
      id: 'task-1',
      title: '',
      description: '',
      hours: 4.0,
      status: 'completed',
      category: 'core_work',
    },
  ]);

  // Live countdown to 11:59:59 PM of the selected date
  const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number; isExpired: boolean }>({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false,
  });

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const [y, m, d] = selectedDate.split('-').map(Number);
      const cutoff = new Date(y, m - 1, d, 23, 59, 59, 999);
      const diffMs = cutoff.getTime() - now.getTime();

      if (diffMs <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isExpired: true });
      } else {
        const totalSec = Math.floor(diffMs / 1000);
        const hours = Math.floor(totalSec / 3600);
        const minutes = Math.floor((totalSec % 3600) / 60);
        const seconds = totalSec % 60;
        setTimeLeft({ hours, minutes, seconds, isExpired: false });
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [selectedDate]);

  // Automatically sync DARs for selected date or recent range
  useEffect(() => {
    if (!refreshDARs) return;
    if (viewScope === 'selected_date') {
      if (selectedDate) refreshDARs({ date: selectedDate });
    } else {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      refreshDARs({ startDate: d.toISOString().split('T')[0], endDate: todayStr });
    }
  }, [selectedDate, viewScope, refreshDARs, todayStr]);

  // Check if current user has already submitted DAR for formDate
  const currentEmpId = currentUser.id || currentUser.employeeCode || '';
  const existingTodayDAR = useMemo(() => {
    const curEmpId = (currentUser.id || '').toLowerCase();
    const curCode = (currentUser.employeeCode || '').toLowerCase();
    const curName = (currentUser.name || '').toLowerCase();

    return dailyActivityReports.find((r: any) => {
      const rDate = normalizeDate(r.date || r.reportDate);
      if (rDate !== formDate) return false;

      const rEmpId = (r.employeeId || '').toLowerCase();
      const rEmpCode = (r.employeeCode || r.employee?.employeeCode || '').toLowerCase();
      const rEmpName = (r.employeeName || r.employee?.user?.name || '').toLowerCase();

      return (
        (curEmpId && (rEmpId === curEmpId || rEmpCode === curEmpId)) ||
        (curCode && rEmpCode === curCode) ||
        (curName && rEmpName === curName)
      );
    });
  }, [dailyActivityReports, currentUser, formDate]);

  // Find rejected DARs for the current employee
  const myRejectedDARs = useMemo(() => {
    const curEmpId = (currentUser.id || '').toLowerCase();
    const curCode = (currentUser.employeeCode || '').toLowerCase();
    const curName = (currentUser.name || '').toLowerCase();

    return dailyActivityReports.filter((r: any) => {
      if (r.status !== 'rejected') return false;

      const rEmpId = (r.employeeId || '').toLowerCase();
      const rEmpCode = (r.employeeCode || r.employee?.employeeCode || '').toLowerCase();
      const rEmpName = (r.employeeName || r.employee?.user?.name || '').toLowerCase();

      return (
        (curEmpId && (rEmpId === curEmpId || rEmpCode === curEmpId)) ||
        (curCode && rEmpCode === curCode) ||
        (curName && rEmpName === curName)
      );
    });
  }, [dailyActivityReports, currentUser]);

  // Populate form if existing DAR is found
  useEffect(() => {
    if (existingTodayDAR) {
      setFormTotalHours(existingTodayDAR.totalHoursWorked || 8.5);
      setFormSummary(existingTodayDAR.summary || '');
      setFormChallenges(existingTodayDAR.challenges || '');
      setFormNextDayPlan(existingTodayDAR.nextDayPlan || '');
      if (existingTodayDAR.tasksCompleted && existingTodayDAR.tasksCompleted.length > 0) {
        setFormTasks(existingTodayDAR.tasksCompleted);
      }
    }
  }, [existingTodayDAR]);

  // Add / remove task row in form
  const handleAddTaskRow = () => {
    setFormTasks((prev) => [
      ...prev,
      {
        id: `task-${Date.now()}`,
        title: '',
        description: '',
        hours: 2.0,
        status: 'completed',
        category: 'core_work',
      },
    ]);
  };

  const handleRemoveTaskRow = (index: number) => {
    if (formTasks.length === 1) return;
    setFormTasks((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTaskChange = (index: number, field: keyof DARTaskItem, value: any) => {
    setFormTasks((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  // Open form for revising a rejected DAR
  const openRevisionForm = (dar: DailyActivityReport) => {
    setFormDate(dar.date);
    setFormTotalHours(dar.totalHoursWorked || 8.5);
    setFormSummary(dar.summary || '');
    setFormChallenges(dar.challenges || '');
    setFormNextDayPlan(dar.nextDayPlan || '');
    if (dar.tasksCompleted && dar.tasksCompleted.length > 0) {
      setFormTasks(dar.tasksCompleted);
    }
    setIsSubmitFormOpen(true);
  };

  // Submit Handler
  const handleSubmitDARForm = async (e: React.FormEvent, isDraft = false) => {
    e.preventDefault();
    if (!isDraft) {
      if (!formSummary.trim()) {
        showToast('Please provide an overall summary of the work done today.');
        return;
      }
      const validTasks = formTasks.filter((t) => t.title.trim().length > 0);
      if (validTasks.length === 0) {
        showToast('Please specify at least one activity/task completed.');
        return;
      }
    }

    const validTasks = formTasks.filter((t) => t.title.trim().length > 0);
    const calculatedHours = validTasks.reduce((sum, t) => sum + (Number(t.hours) || 0), 0);

    await submitDAR({
      employeeId: currentUser.id,
      employeeCode: currentUser.employeeCode,
      employeeName: currentUser.name,
      department: currentUser.department,
      designation: currentUser.designation,
      branch: currentUser.branch,
      date: formDate,
      totalHoursWorked: calculatedHours > 0 ? calculatedHours : formTotalHours,
      summary: formSummary,
      challenges: formChallenges,
      nextDayPlan: formNextDayPlan,
      tasksCompleted: validTasks,
      isDraft,
    });

    setIsSubmitFormOpen(false);
  };

  // Dynamic Squad Team Members under this Manager / Department
  const squadEmployees = useMemo(() => {
    if (activeRole === 'super_admin' || activeRole === 'hr_manager') {
      return employees || [];
    }
    const myId = (currentUser?.id || '').replace(/^usr-cmk-|^usr-/, '');
    const myCode = currentUser?.employeeCode || '';
    const myName = (currentUser?.name || '').toLowerCase().trim();
    const myDept = (currentUser?.department || '').toLowerCase().trim();

    return (employees || []).filter((emp) => {
      // Exclude self from squad review list
      const isSelf = emp.employee_code === myCode || emp.id === currentUser?.id;
      if (isSelf) return false;

      const empMgrId = emp.reportingManagerId || (emp as any).reporting_manager_id;
      const empMgrName = (emp.reporting_manager || (emp as any).reportingManagerName || '').toLowerCase().trim();

      const isDirect = (
        (empMgrId && (empMgrId === myId || empMgrId === myCode || empMgrId === currentUser?.id || empMgrId === `emp-cmk-${myCode}`)) ||
        (empMgrName && myName && (empMgrName === myName || empMgrName.includes(myName)))
      );
      if (isDirect) return true;

      if (myDept && emp.department?.toLowerCase().trim() === myDept) {
        return true;
      }
      return false;
    });
  }, [activeRole, employees, currentUser]);

  const baseEmployeesList = (activeRole === 'super_admin' || activeRole === 'hr_manager') ? (employees || []) : squadEmployees;

  // Filtered Submitted DARs
  const submittedDARsForDate = useMemo(() => {
    return dailyActivityReports.filter((r: any) => {
      const rDate = normalizeDate(r.date || r.reportDate);
      if (viewScope === 'selected_date' && rDate !== selectedDate) return false;
      if (r.status === 'draft') return false;

      const empName = r.employeeName || r.employee?.user?.name || '';
      const empCode = r.employeeCode || r.employee?.employeeCode || '';
      const empDept = r.department || r.employee?.department || '';
      const empBranch = r.branch || r.employee?.branch || '';

      const matchDept = selectedDept === 'all' || empDept.toLowerCase() === selectedDept.toLowerCase();
      const matchBranch = selectedBranch === 'all' || empBranch.toLowerCase() === selectedBranch.toLowerCase();
      const matchStatus = selectedStatus === 'all' || r.status === selectedStatus;
      const matchQuery =
        !searchQuery.trim() ||
        empName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        empCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.summary && r.summary.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchDept && matchBranch && matchStatus && matchQuery;
    });
  }, [dailyActivityReports, selectedDate, viewScope, selectedDept, selectedBranch, selectedStatus, searchQuery]);

  // Set of employee codes/IDs who submitted for selectedDate
  const submittedEmpIdentifiers = useMemo(() => {
    const set = new Set<string>();
    dailyActivityReports
      .filter((r: any) => {
        const rDate = normalizeDate(r.date || r.reportDate);
        return (viewScope === 'recent_7_days' || rDate === selectedDate) && r.status !== 'draft';
      })
      .forEach((r: any) => {
        const empCode = r.employeeCode || r.employee?.employeeCode;
        const empId = r.employeeId;
        const empName = r.employeeName || r.employee?.user?.name;
        if (empCode) set.add(empCode.toLowerCase());
        if (empId) set.add(empId.toLowerCase());
        if (empName) set.add(empName.toLowerCase());
      });
    return set;
  }, [dailyActivityReports, selectedDate, viewScope]);

  // Compute Pending Employees for selectedDate
  const pendingEmployees = useMemo(() => {
    return baseEmployeesList.filter((emp) => {
      const code = (emp.employee_code || (emp as any).employeeCode || '').toLowerCase();
      const id = (emp.id || '').toLowerCase();
      const name = (emp.name || '').toLowerCase();

      const hasSubmitted =
        submittedEmpIdentifiers.has(code) ||
        submittedEmpIdentifiers.has(id) ||
        submittedEmpIdentifiers.has(name);

      if (hasSubmitted) return false;

      const matchDept = selectedDept === 'all' || emp.department?.toLowerCase() === selectedDept.toLowerCase();
      const matchBranch = selectedBranch === 'all' || emp.branch?.toLowerCase() === selectedBranch.toLowerCase();
      const matchQuery =
        !searchQuery.trim() ||
        emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        code.includes(searchQuery.toLowerCase()) ||
        emp.department.toLowerCase().includes(searchQuery.toLowerCase());

      return matchDept && matchBranch && matchQuery;
    });
  }, [baseEmployeesList, submittedEmpIdentifiers, selectedDept, selectedBranch, searchQuery]);

  // Summary KPI Metrics for selectedDate
  const totalActiveHeadcount = baseEmployeesList.length;
  const nonDraftDARs = useMemo(
    () => dailyActivityReports.filter((r: any) => (viewScope === 'recent_7_days' || normalizeDate(r.date || r.reportDate) === selectedDate) && r.status !== 'draft'),
    [dailyActivityReports, selectedDate, viewScope]
  );
  const submittedCount = submittedDARsForDate.length;
  const pendingCount = Math.max(0, totalActiveHeadcount - nonDraftDARs.length);
  const complianceRate = totalActiveHeadcount > 0 ? Math.round((submittedCount / totalActiveHeadcount) * 100) : 100;
  const totalHoursWorked = submittedDARsForDate.reduce((sum, r) => sum + (r.totalHoursWorked || 0), 0);
  const avgHours = submittedCount > 0 ? (totalHoursWorked / submittedCount).toFixed(1) : '0.0';
  const reviewedCount = nonDraftDARs.filter((r) => r.status === 'reviewed' || r.status === 'approved').length;
  const rejectedCount = nonDraftDARs.filter((r) => r.status === 'rejected').length;

  // Departments List
  const departments = useMemo(() => {
    const set = new Set<string>();
    baseEmployeesList.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set);
  }, [baseEmployeesList]);

  // Employee's own DAR history
  const myDARHistory = useMemo(() => {
    const curEmpId = (currentUser.id || '').toLowerCase();
    const curCode = (currentUser.employeeCode || '').toLowerCase();
    const curName = (currentUser.name || '').toLowerCase();

    return dailyActivityReports.filter((r: any) => {
      const rEmpId = (r.employeeId || '').toLowerCase();
      const rEmpCode = (r.employeeCode || r.employee?.employeeCode || '').toLowerCase();
      const rEmpName = (r.employeeName || r.employee?.user?.name || '').toLowerCase();

      return (
        (curEmpId && (rEmpId === curEmpId || rEmpCode === curEmpId)) ||
        (curCode && rEmpCode === curCode) ||
        (curName && rEmpName === curName)
      );
    });
  }, [dailyActivityReports, currentUser]);

  // Helper for the employee's today DAR button text
  const getTodayDARButtonText = () => {
    if (!existingTodayDAR) return "Submit Today's DAR";
    if (existingTodayDAR.status === 'draft') return "Continue Draft DAR";
    if (existingTodayDAR.status === 'rejected') return "Revise & Re-submit DAR";
    return "Edit Today's DAR";
  };

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-12">
      {/* 1. Header with Title and Live Cutoff Window Alert */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center font-semibold">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                Daily Activity Reports (DAR)
              </h2>
            </div>
          </div>
        </div>

        {/* Live Window Cutoff Status Banner */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-medium ${
              timeLeft.isExpired
                ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800'
            }`}
          >
            <Timer className={`w-3.5 h-3.5 ${timeLeft.isExpired ? 'text-rose-600' : 'text-emerald-600'}`} />
            <div>
              <div className="font-semibold flex items-center gap-1.5">
                <span>{selectedDate === todayStr ? "Today's Cutoff Window" : `Window for ${selectedDate}`}</span>
                <span className="text-[10px] px-1 py-0.5 rounded bg-white/80 dark:bg-black/40 font-mono">
                  11:59 PM
                </span>
              </div>
              <p className="text-[10px] opacity-80 font-mono">
                {timeLeft.isExpired
                  ? 'Submission window closed for this date'
                  : `${timeLeft.hours}h ${timeLeft.minutes}m ${timeLeft.seconds}s remaining`}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setFormDate(todayStr);
              setIsSubmitFormOpen(true);
            }}
            icon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs font-medium shadow-2xs rounded-xl"
          >
            {getTodayDARButtonText()}
          </Button>
        </div>
      </div>

      {/* 2. Top Metric Cards (Leadership / HR View) */}
      {canManageDARs && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
          <MetricCard
            title="Total Active Workforce"
            value={totalActiveHeadcount}
            subtitle="Staff expected to file DAR"
            icon={Users}
            accentColor="brand"
          />
          <MetricCard
            title="DARs Submitted"
            value={`${nonDraftDARs.length} / ${totalActiveHeadcount}`}
            subtitle={`${complianceRate}% on-time submission rate`}
            icon={CheckCircle2}
            accentColor="brand"
          />
          <MetricCard
            title="Pending DARs (Missing)"
            value={pendingCount}
            subtitle={pendingCount > 0 ? "Awaiting 11:59 PM cutoff" : "100% compliant"}
            icon={AlertTriangle}
            accentColor={pendingCount > 0 ? "rose" : "brand"}
          />
          <MetricCard
            title="Avg. Hours Logged"
            value={`${avgHours} hrs`}
            subtitle="Across submitted reports"
            icon={Clock}
            accentColor="blue"
          />
          <MetricCard
            title="Reviewed & Approved"
            value={`${reviewedCount} / ${nonDraftDARs.length}`}
            subtitle="Supervisor sign-offs"
            icon={ShieldCheck}
            accentColor="purple"
          />
          <MetricCard
            title="Rejected (Needs Revision)"
            value={rejectedCount}
            subtitle={rejectedCount > 0 ? "Sent back to employees" : "No rejections"}
            icon={XCircle}
            accentColor={rejectedCount > 0 ? "rose" : "brand"}
          />
        </div>
      )}

      {/* 3. Employee Self-Service Workspace Card (for standard employee view) */}
      {!canManageDARs && (
        <div className="space-y-4">
          {/* Rejected DAR Alert Banner */}
          {myRejectedDARs.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
              <div className="flex items-center gap-2 mb-2">
                <XCircle className="w-4 h-4 text-rose-600" />
                <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
                  {myRejectedDARs.length} DAR{myRejectedDARs.length > 1 ? 's' : ''} Rejected — Revision Required
                </span>
              </div>
              <div className="space-y-2">
                {myRejectedDARs.map((dar) => (
                  <div
                    key={dar.id}
                    className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/60 dark:border-rose-800/40 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-primaryText">{dar.date}</span>
                      <span className="text-secondaryText mx-2">•</span>
                      <span className="text-rose-700 dark:text-rose-300">
                        Reason: {dar.rejectionReason || 'No reason provided'}
                      </span>
                      {dar.reviewedByName && (
                        <span className="text-secondaryText ml-2">— by {dar.reviewedByName}</span>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => openRevisionForm(dar)}
                      icon={<RotateCcw className="w-3.5 h-3.5" />}
                      className="text-[11px] py-1 px-2.5"
                    >
                      Revise &amp; Re-submit
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-primaryText">
                  My Work Activity for Today ({todayStr})
                </h3>
                <p className="text-xs text-secondaryText mt-0.5">
                  Log your daily accomplishments, client tasks, and hours worked. Submit anytime before 11:59 PM.
                </p>
              </div>

              {existingTodayDAR ? (
                <div className="flex items-center gap-2">
                  {existingTodayDAR.status === 'rejected' ? (
                    <>
                      <Badge variant="rose" dot>Rejected — Needs Revision</Badge>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openRevisionForm(existingTodayDAR)}
                        icon={<RotateCcw className="w-3.5 h-3.5" />}
                      >
                        Revise &amp; Re-submit
                      </Button>
                    </>
                  ) : existingTodayDAR.status === 'draft' ? (
                    <>
                      <Badge variant="neutral" dot>Draft Saved</Badge>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setFormDate(todayStr);
                          setIsSubmitFormOpen(true);
                        }}
                        icon={<FileText className="w-3.5 h-3.5" />}
                      >
                        Continue &amp; Submit
                      </Button>
                    </>
                  ) : (
                    <>
                      {getStatusBadge(
                        existingTodayDAR.status,
                        existingTodayDAR.status === 'submitted' || existingTodayDAR.status === 'late'
                          ? new Date(existingTodayDAR.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : undefined
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setFormDate(todayStr);
                          setIsSubmitFormOpen(true);
                        }}
                        icon={<FileText className="w-3.5 h-3.5" />}
                      >
                        Update Activity
                      </Button>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Badge variant="warning" dot>
                    Pending Today's DAR
                  </Badge>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setFormDate(todayStr);
                      setIsSubmitFormOpen(true);
                    }}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Submit Now
                  </Button>
                </div>
              )}
            </div>

            {existingTodayDAR && existingTodayDAR.status !== 'draft' ? (
              <div className="pt-4 space-y-4">
                {/* Rejection reason banner */}
                {existingTodayDAR.status === 'rejected' && existingTodayDAR.rejectionReason && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                    <div className="flex items-center gap-2 mb-1">
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                      <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
                        Rejected by {existingTodayDAR.reviewedByName || 'Manager'}
                      </span>
                    </div>
                    <p className="text-xs text-rose-700 dark:text-rose-300 ml-5.5">
                      {existingTodayDAR.rejectionReason}
                    </p>
                  </div>
                )}

                {/* Revision count indicator */}
                {(existingTodayDAR.revisionCount || 0) > 0 && (
                  <div className="flex items-center gap-2 text-xs text-secondaryText">
                    <RotateCcw className="w-3 h-3" />
                    <span>Revision #{existingTodayDAR.revisionCount}</span>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Day Summary ({existingTodayDAR.totalHoursWorked} Hours)
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Recorded: {new Date(existingTodayDAR.submittedAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                    {existingTodayDAR.summary}
                  </p>
                </div>

                {existingTodayDAR.tasksCompleted && existingTodayDAR.tasksCompleted.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-secondaryText uppercase tracking-wider mb-2">
                      Itemized Task Activities
                    </h4>
                    <div className="space-y-2">
                      {existingTodayDAR.tasksCompleted.map((t, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-5 h-5 rounded-full bg-brand-500/10 text-brand-700 flex items-center justify-center font-bold text-[10px]">
                              {idx + 1}
                            </span>
                            <div>
                              <p className="font-semibold text-primaryText">{t.title}</p>
                              {t.description && <p className="text-[11px] text-secondaryText mt-0.5">{t.description}</p>}
                            </div>
                          </div>
                          <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {t.hours} hrs
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Review feedback display for employee */}
                {(existingTodayDAR.status === 'reviewed' || existingTodayDAR.status === 'approved') && existingTodayDAR.reviewRemarks && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
                    <div className="flex items-center gap-2 mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                        {existingTodayDAR.status === 'approved' ? 'Approved' : 'Reviewed'} by {existingTodayDAR.reviewedByName || 'Supervisor'}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 ml-5.5">
                      {existingTodayDAR.reviewRemarks}
                    </p>
                  </div>
                )}
              </div>
            ) : existingTodayDAR?.status === 'draft' ? (
              <div className="pt-6 pb-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto mb-3">
                  <Save className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-primaryText">Draft saved — not yet submitted</h4>
                <p className="text-xs text-secondaryText max-w-md mx-auto mt-1 mb-4">
                  Your DAR for today is saved as a draft. Complete and submit it before 11:59 PM.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setFormDate(todayStr);
                    setIsSubmitFormOpen(true);
                  }}
                  icon={<Send className="w-4 h-4" />}
                >
                  Continue &amp; Submit DAR
                </Button>
              </div>
            ) : (
              <div className="pt-6 pb-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-primaryText">You have not submitted today's DAR yet</h4>
                <p className="text-xs text-secondaryText max-w-md mx-auto mt-1 mb-4">
                  Please submit your daily activity report before 11:59 PM tonight to maintain your attendance compliance record.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setIsSubmitFormOpen(true)}
                  icon={<Plus className="w-4 h-4" />}
                >
                  Create &amp; Submit Today's DAR
                </Button>
              </div>
            )}
          </Card>

          {/* My Submission History */}
          <Card>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-primaryText">My Recent Daily Activity Reports</h3>
              <span className="text-xs text-secondaryText">{myDARHistory.length} reports logged</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-secondaryText text-left">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Work Summary</th>
                    <th className="py-2.5 px-3">Hours</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Supervisor Feedback</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myDARHistory.map((report) => (
                    <tr key={report.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-semibold font-mono text-primaryText whitespace-nowrap">
                        {report.date}
                      </td>
                      <td className="py-3 px-3 max-w-[320px] truncate text-slate-700 dark:text-slate-300">
                        {report.summary || (report.status === 'draft' ? '(Draft — not submitted)' : '')}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {report.totalHoursWorked}h
                      </td>
                      <td className="py-3 px-3">
                        {getStatusBadge(report.status)}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-secondaryText max-w-[200px] truncate">
                        {report.status === 'rejected'
                          ? <span className="text-rose-600 dark:text-rose-400">{report.rejectionReason || 'Rejected'}</span>
                          : report.reviewRemarks || 'Awaiting supervisor sign-off'}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {report.status === 'rejected' && (
                            <button
                              type="button"
                              onClick={() => openRevisionForm(report)}
                              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              title="Revise & Re-submit"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setInspectingDAR(report)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-primaryText hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 4. Management Center (Leadership, HR & Reporting Managers) */}
      {canManageDARs && (
        <Card>
          {/* Controls: Date Picker, Search, Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
            {/* Left: Tab Switcher & Date Controls */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Tab Pills */}
              <div className="flex items-center bg-slate-100 dark:bg-[var(--surface-2)] p-1 rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setActiveTab('submitted')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'submitted'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Submitted DARs</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200/80 dark:bg-[var(--surface-3)] font-mono">
                    {nonDraftDARs.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('pending')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'pending'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-rose-600 shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-rose-600'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Pending DARs</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 font-mono font-semibold">
                    {pendingCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('my_dars')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'my_dars'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-blue-600 shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-blue-600'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>My Reports</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-mono font-semibold">
                    {myDARHistory.length}
                  </span>
                </button>
              </div>

              {/* View Scope Toggle (Day View vs Recent 7 Days) */}
              <div className="flex items-center bg-slate-100 dark:bg-[var(--surface-2)] p-0.5 rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setViewScope('selected_date')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    viewScope === 'selected_date'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Day View
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope('recent_7_days')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    viewScope === 'recent_7_days'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Recent 7 Days
                </button>
              </div>

              {/* Date Selector (for Day View) */}
              {viewScope === 'selected_date' && (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
                  />
                  {selectedDate !== todayStr && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedDate(todayStr)}
                      className="text-xs py-1 px-2.5 rounded-lg"
                    >
                      Reset to Today
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Right: Filters and Search */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search employee or task..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-white w-48 sm:w-56"
                />
              </div>

              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
              >
                <option value="all">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              {activeTab === 'submitted' && (
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
                >
                  <option value="all">All Status</option>
                  <option value="submitted">Submitted</option>
                  <option value="late">Late</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              )}

              {activeTab === 'pending' && pendingCount > 0 && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    showToast(`Dispatched broadcast reminder to ${pendingCount} employees with pending DARs.`);
                  }}
                  icon={<Bell className="w-3.5 h-3.5" />}
                  className="text-xs font-bold"
                >
                  Broadcast Reminder All
                </Button>
              )}
            </div>
          </div>

          {/* TAB 1: SUBMITTED DARS LIST */}
          {activeTab === 'submitted' && (
            <div className="pt-4">
              {submittedDARsForDate.length === 0 ? (
                <div className="py-12 text-center text-xs text-secondaryText">
                  <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="font-semibold text-primaryText">No DARs submitted for {selectedDate}</p>
                  <p className="mt-1">Employees have until 11:59 PM of this date to file their activity report.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-secondaryText text-left">
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Department &amp; Branch</th>
                        <th className="py-3 px-3">Hours Logged</th>
                        <th className="py-3 px-3">Tasks Accomplished</th>
                        <th className="py-3 px-3">Submitted At</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {submittedDARsForDate.map((dar) => (
                        <tr key={dar.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                src={dar.avatar}
                                name={dar.employeeName}
                                className="w-8 h-8 rounded-full ring-1 ring-slate-200"
                              />
                              <div>
                                <p className="font-bold text-primaryText">{dar.employeeName}</p>
                                <span className="font-mono text-[10.5px] text-secondaryText">
                                  Code: {dar.employeeCode} • {dar.designation}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <span className="font-medium text-slate-800 dark:text-slate-200 block">
                              {dar.department}
                            </span>
                            <span className="text-[11px] text-secondaryText">{dar.branch || 'Head Office'}</span>
                          </td>

                          <td className="py-3.5 px-3">
                            <span className="font-mono font-bold text-primaryText text-xs">
                              {dar.totalHoursWorked} hrs
                            </span>
                          </td>

                          <td className="py-3.5 px-3 max-w-[280px]">
                            <p className="truncate font-medium text-primaryText">{dar.summary}</p>
                            <span className="text-[10.5px] text-secondaryText">
                              {dar.tasksCompleted?.length || 0} itemized activities
                              {(dar.revisionCount || 0) > 0 && (
                                <span className="ml-1 text-amber-600">• Rev. #{dar.revisionCount}</span>
                              )}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-700 dark:text-slate-300 font-mono">
                                {new Date(dar.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <Badge variant={dar.status === 'late' ? 'rose' : 'success'}>
                                {dar.status === 'late' ? 'Late' : 'On-Time'}
                              </Badge>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            {getStatusBadge(dar.status, dar.status === 'reviewed' || dar.status === 'approved' ? dar.reviewedByName || 'HR' : undefined)}
                          </td>

                          <td className="py-3.5 px-3 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setInspectingDAR(dar);
                                setReviewRemarks(dar.reviewRemarks || '');
                                setRejectionReason('');
                                setReviewAction('review');
                              }}
                              icon={<Eye className="w-3.5 h-3.5" />}
                              className="text-[11px] py-1 px-2.5"
                            >
                              Inspect
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PENDING DARS TRACKER (WHO HASN'T SUBMITTED) */}
          {activeTab === 'pending' && (
            <div className="pt-4">
              <div className="p-3.5 mb-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>{pendingEmployees.length} Employees</strong> have not yet filed their Daily Activity Report for <strong>{selectedDate}</strong>.
                    The official 24-hour cutoff is 11:59:59 PM.
                  </span>
                </div>
                <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                  {timeLeft.isExpired ? 'OVERDUE' : `${timeLeft.hours}h ${timeLeft.minutes}m Left`}
                </span>
              </div>

              {pendingEmployees.length === 0 ? (
                <div className="py-12 text-center text-xs text-secondaryText">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
                  <p className="font-bold text-primaryText text-sm">100% Submission Compliance!</p>
                  <p className="mt-1">All expected active employees have filed their DAR for {selectedDate}.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-secondaryText text-left">
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Branch &amp; Shift</th>
                        <th className="py-3 px-3">Reporting Manager</th>
                        <th className="py-3 px-3">Contact Details</th>
                        <th className="py-3 px-3">Compliance Status</th>
                        <th className="py-3 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {pendingEmployees.map((emp) => (
                        <tr key={emp.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                src={emp.avatar}
                                name={emp.name}
                                className="w-8 h-8 rounded-full ring-1 ring-slate-200"
                              />
                              <div>
                                <p className="font-bold text-primaryText">{emp.name}</p>
                                <span className="font-mono text-[10.5px] text-secondaryText">
                                  Code: {emp.employee_code || (emp as any).employeeCode} • {emp.designation}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <Badge variant="brand">{emp.department}</Badge>
                          </td>

                          <td className="py-3.5 px-3">
                            <span className="font-medium text-slate-800 dark:text-slate-200 block">
                              {emp.branch || 'Head Office'}
                            </span>
                            <span className="text-[11px] text-secondaryText">{emp.shift}</span>
                          </td>

                          <td className="py-3.5 px-3 text-secondaryText">
                            {emp.reporting_manager || 'Executive Management'}
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {emp.phone || 'Phone verified'}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <Badge variant={timeLeft.isExpired ? 'rose' : 'warning'} dot>
                              {timeLeft.isExpired ? 'Overdue (Missed)' : 'Pending (Window Open)'}
                            </Badge>
                          </td>

                          <td className="py-3.5 px-3 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => remindPendingDAR(emp.id, emp.name)}
                              icon={<Bell className="w-3.5 h-3.5 text-amber-600" />}
                              className="text-[11px] py-1 px-2.5"
                            >
                              Remind
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MY PERSONAL DAR HISTORY (FOR MANAGERS & LEADERS) */}
          {activeTab === 'my_dars' && (
            <div className="pt-4 space-y-4">
              {myRejectedDARs.length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                  <div className="flex items-center gap-2 mb-2">
                    <XCircle className="w-4 h-4 text-rose-600" />
                    <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
                      {myRejectedDARs.length} of your DAR{myRejectedDARs.length > 1 ? 's' : ''} was rejected — Revision Required
                    </span>
                  </div>
                  <div className="space-y-2">
                    {myRejectedDARs.map((dar) => (
                      <div
                        key={dar.id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/60 dark:border-rose-800/40 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-primaryText">{dar.date}</span>
                          <span className="text-secondaryText mx-2">•</span>
                          <span className="text-rose-700 dark:text-rose-300">
                            Reason: {dar.rejectionReason || 'No reason provided'}
                          </span>
                          {dar.reviewedByName && (
                            <span className="text-secondaryText ml-2">— by {dar.reviewedByName}</span>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => openRevisionForm(dar)}
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          className="text-[11px] py-1 px-2.5"
                        >
                          Revise &amp; Re-submit
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {myDARHistory.length === 0 ? (
                <div className="py-12 text-center text-xs text-secondaryText">
                  <FileText className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="font-bold text-primaryText text-sm">No Personal Activity Reports Found</p>
                  <p className="mt-1">You haven't submitted any DARs yet. Click "Submit Today's DAR" above to file your report.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-secondaryText text-left">
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Summary / Core Work</th>
                        <th className="py-3 px-3">Hours</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Supervisor Feedback</th>
                        <th className="py-3 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {myDARHistory.map((report) => (
                        <tr key={report.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-3 font-semibold font-mono text-primaryText whitespace-nowrap">
                            {report.date}
                          </td>
                          <td className="py-3 px-3 max-w-[320px] truncate text-slate-700 dark:text-slate-300">
                            {report.summary || (report.status === 'draft' ? '(Draft — not submitted)' : '')}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                            {report.totalHoursWorked}h
                          </td>
                          <td className="py-3 px-3">
                            {getStatusBadge(report.status)}
                          </td>
                          <td className="py-3 px-3 text-[11px] text-secondaryText max-w-[200px] truncate">
                            {report.status === 'rejected'
                              ? <span className="text-rose-600 dark:text-rose-400">{report.rejectionReason || 'Rejected'}</span>
                              : report.reviewRemarks || 'Awaiting review'}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {report.status === 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => openRevisionForm(report)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  title="Revise & Re-submit"
                                >
                                  <RotateCcw className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setInspectingDAR(report)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-primaryText hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* 5. Inspection & Review Modal — now with Approve / Reject actions */}
      {inspectingDAR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200 dark:border-[var(--color-border)] shadow-xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Daily Activity Report Verification
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Submitted for {inspectingDAR.date} by {inspectingDAR.employeeName} ({inspectingDAR.employeeCode})
                  {(inspectingDAR.revisionCount || 0) > 0 && (
                    <span className="ml-1 text-amber-600 font-medium">• Revision #{inspectingDAR.revisionCount}</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingDAR(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Current Status Badge */}
            <div className="flex items-center gap-2">
              {getStatusBadge(inspectingDAR.status)}
              {inspectingDAR.status === 'rejected' && inspectingDAR.rejectionReason && (
                <span className="text-xs text-rose-600 dark:text-rose-400">
                  — {inspectingDAR.rejectionReason}
                </span>
              )}
            </div>

            {/* Employee Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-primaryText block">{inspectingDAR.employeeName}</span>
                <span className="text-[11px] text-secondaryText">
                  {inspectingDAR.designation} • {inspectingDAR.department} • {inspectingDAR.branch || 'Head Office'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-mono font-bold text-brand-700 dark:text-brand-400 block">
                  {inspectingDAR.totalHoursWorked} Hours Logged
                </span>
                <span className="text-[10px] text-secondaryText">
                  Submitted: {new Date(inspectingDAR.submittedAt).toLocaleTimeString()}
                </span>
              </div>
            </div>

            {/* Narrative Summary */}
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Work Done Throughout Day
              </span>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                {inspectingDAR.summary}
              </div>
            </div>

            {/* Itemized Tasks */}
            {inspectingDAR.tasksCompleted && inspectingDAR.tasksCompleted.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Itemized Activities ({inspectingDAR.tasksCompleted.length})
                </span>
                <div className="space-y-1.5">
                  {inspectingDAR.tasksCompleted.map((task, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-primaryText">{task.title}</p>
                        {task.description && <p className="text-[11px] text-secondaryText mt-0.5">{task.description}</p>}
                      </div>
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                        {task.hours} hrs
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Roadblocks & Next Day Priorities */}
            {(inspectingDAR.challenges || inspectingDAR.nextDayPlan) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {inspectingDAR.challenges && (
                  <div className="p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40">
                    <span className="font-bold text-amber-900 dark:text-amber-300 block mb-1">
                      Challenges &amp; Blockers
                    </span>
                    <p className="text-secondaryText">{inspectingDAR.challenges}</p>
                  </div>
                )}
                {inspectingDAR.nextDayPlan && (
                  <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40">
                    <span className="font-bold text-blue-900 dark:text-blue-300 block mb-1">
                      Next Working Day Priorities
                    </span>
                    <p className="text-secondaryText">{inspectingDAR.nextDayPlan}</p>
                  </div>
                )}
              </div>
            )}

            {/* Previous review/rejection info if already acted on */}
            {inspectingDAR.reviewedByName && (inspectingDAR.status === 'reviewed' || inspectingDAR.status === 'approved') && (
              <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 text-xs">
                <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-1">
                  {inspectingDAR.status === 'approved' ? 'Approved' : 'Reviewed'} by {inspectingDAR.reviewedByName}
                </span>
                {inspectingDAR.reviewRemarks && (
                  <p className="text-secondaryText">{inspectingDAR.reviewRemarks}</p>
                )}
              </div>
            )}

            {/* Check if current user is inspecting their own DAR */}
            {canManageDARs && (inspectingDAR.employeeId === currentEmpId || (currentUser.employeeCode && inspectingDAR.employeeCode === currentUser.employeeCode)) ? (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>This is your own Daily Activity Report. Managers cannot review or approve their own DAR. Your report must be reviewed by HR or Super Admin.</span>
              </div>
            ) : canManageDARs && inspectingDAR.status !== 'approved' && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                {/* Action selector tabs */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewAction('review')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer border ${
                      reviewAction === 'review'
                        ? 'bg-brand-50 border-brand-200 text-brand-700 dark:bg-brand-950/40 dark:border-brand-800 dark:text-brand-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-secondaryText hover:text-primaryText'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    Acknowledge
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewAction('approve')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer border ${
                      reviewAction === 'approve'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-secondaryText hover:text-primaryText'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewAction('reject')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer border ${
                      reviewAction === 'reject'
                        ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-secondaryText hover:text-primaryText'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    Reject &amp; Request Revision
                  </button>
                </div>

                {/* Remarks or rejection reason input */}
                {reviewAction !== 'reject' ? (
                  <>
                    <label className="text-xs font-bold text-primaryText block">
                      Supervisor Remarks {reviewAction === 'approve' ? '(Optional)' : ''}
                    </label>
                    <textarea
                      rows={2}
                      value={reviewRemarks}
                      onChange={(e) => setReviewRemarks(e.target.value)}
                      placeholder="Enter evaluation remarks or acknowledgements..."
                      className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-primaryText focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </>
                ) : (
                  <>
                    <label className="text-xs font-bold text-rose-700 dark:text-rose-300 block">
                      Rejection Reason (Required) *
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Explain what needs to be corrected or added before re-submission..."
                      className="w-full p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 text-xs text-primaryText focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setInspectingDAR(null)}
                  >
                    Close
                  </Button>

                  {reviewAction === 'reject' ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      className="bg-rose-600 hover:bg-rose-700 border-rose-600"
                      onClick={async () => {
                        if (!rejectionReason.trim()) {
                          showToast('Please provide a rejection reason.');
                          return;
                        }
                        await rejectDAR(inspectingDAR.id, rejectionReason);
                        setInspectingDAR(null);
                      }}
                      icon={<XCircle className="w-3.5 h-3.5" />}
                    >
                      Reject &amp; Send Back
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={async () => {
                        const status = reviewAction === 'approve' ? 'approved' : 'reviewed';
                        await reviewDAR(inspectingDAR.id, status, reviewRemarks);
                        setInspectingDAR(null);
                      }}
                      icon={reviewAction === 'approve' ? <ThumbsUp className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                    >
                      {reviewAction === 'approve' ? 'Approve DAR' : 'Acknowledge & Mark Reviewed'}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* If already approved, show read-only */}
            {canManageDARs && inspectingDAR.status === 'approved' && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setInspectingDAR(null)}
                >
                  Close
                </Button>
              </div>
            )}

            {/* Non-manager employee viewing their own DAR detail — just a close button */}
            {!canManageDARs && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setInspectingDAR(null)}
                >
                  Close
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Employee Submission / Edit / Revision Modal */}
      {isSubmitFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200 dark:border-[var(--color-border)] shadow-xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)] mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {existingTodayDAR?.status === 'rejected'
                    ? "Revise & Re-submit Daily Activity Report (DAR)"
                    : existingTodayDAR?.status === 'draft'
                    ? "Complete & Submit Draft DAR"
                    : existingTodayDAR
                    ? "Update Daily Activity Report (DAR)"
                    : "File Daily Activity Report (DAR)"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Report your completed deliverables for {formDate}. Submission allowed until 11:59 PM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitFormOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Rejection reason alert in revision mode */}
            {existingTodayDAR?.status === 'rejected' && existingTodayDAR.rejectionReason && (
              <div className="p-3 mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs">
                <div className="flex items-center gap-2 mb-1">
                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span className="font-bold text-rose-800 dark:text-rose-200">
                    Rejection Reason from {existingTodayDAR.reviewedByName || 'Supervisor'}:
                  </span>
                </div>
                <p className="text-rose-700 dark:text-rose-300 ml-5.5">{existingTodayDAR.rejectionReason}</p>
              </div>
            )}

            <form onSubmit={(e) => handleSubmitDARForm(e)} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Activity Date
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    max={todayStr}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-primaryText font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Total Hours Worked Today
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="16"
                    value={formTotalHours}
                    onChange={(e) => setFormTotalHours(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-primaryText font-mono font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Overall Work Summary &amp; Accomplishments *
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detail the key tasks, client projects, or operational objectives handled throughout the day..."
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-primaryText focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>

              {/* Itemized Tasks Builder */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-bold text-slate-700 dark:text-slate-300">
                    Itemized Tasks &amp; Time Logged
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddTaskRow}
                    icon={<Plus className="w-3.5 h-3.5" />}
                    className="text-[11px] py-1 px-2.5"
                  >
                    Add Task Row
                  </Button>
                </div>

                <div className="space-y-2">
                  {formTasks.map((t, idx) => (
                    <div
                      key={t.id || idx}
                      className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder={`Activity ${idx + 1} Title (e.g. Overhead crane load testing)`}
                          value={t.title}
                          onChange={(e) => handleTaskChange(idx, 'title', e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium text-primaryText"
                        />
                        <div className="flex items-center gap-1 w-24">
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="12"
                            value={t.hours}
                            onChange={(e) => handleTaskChange(idx, 'hours', Number(e.target.value))}
                            className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-mono"
                          />
                          <span className="text-[11px] text-secondaryText">hrs</span>
                        </div>
                        {formTasks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTaskRow(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder="Optional specifics, ticket reference, or client name"
                        value={t.description || ''}
                        onChange={(e) => handleTaskChange(idx, 'description', e.target.value)}
                        className="w-full px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-secondaryText"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Roadblocks & Next Day Priorities */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Challenges / Blockers Encountered (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="E.g., Waiting on client drawings, material shortage..."
                    value={formChallenges}
                    onChange={(e) => setFormChallenges(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-primaryText"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Tomorrow's Key Priorities (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="E.g., Complete final assembly checks..."
                    value={formNextDayPlan}
                    onChange={(e) => setFormNextDayPlan(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-primaryText"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <p className="text-[11px] text-secondaryText">
                  Counted as on-time if filed before 11:59:59 PM today.
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e: React.MouseEvent) => handleSubmitDARForm(e as any, true)}
                    icon={<Save className="w-3.5 h-3.5" />}
                  >
                    Save Draft
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsSubmitFormOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    icon={<Send className="w-3.5 h-3.5" />}
                  >
                    {existingTodayDAR?.status === 'rejected'
                      ? "Re-submit Revised DAR"
                      : existingTodayDAR && existingTodayDAR.status !== 'draft'
                      ? "Update & Save DAR"
                      : "Submit Daily Activity Report"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
