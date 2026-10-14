import React, { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ScanFace,
  UserCheck,
  UserX,
  Search,
  Filter,
  RefreshCw,
  Camera,
  CheckCircle2,
  AlertCircle,
  Eye,
  Trash2,
  Building2,
  Briefcase,
  Clock,
  Fingerprint,
  X,
  LayoutGrid,
  Table as TableIcon,
  ShieldCheck,
  ShieldAlert,
  ArrowRightLeft,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { useFaceSummaryQuery, useFaceEmployeesQuery } from '../../hooks/useHRMSQueries';
import { faceService, fingerprintService, FingerprintEnrolledItem } from '../../services/api';
import { FaceEmployeeItem } from '../../types/hrms';

export const FaceAuthView: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useHRMS();

  // Queries
  const { data: summary, isLoading: isSummaryLoading, refetch: refetchSummary } = useFaceSummaryQuery();
  const { data: employees = [], isLoading: isEmployeesLoading, refetch: refetchEmployees } = useFaceEmployeesQuery();

  // Filter & Search states
  const [activeTab, setActiveTab] = useState<'all' | 'enrolled' | 'unenrolled' | 'fingerprints' | 'audit' | 'review'>('all');
  const [fingerprintList, setFingerprintList] = useState<FingerprintEnrolledItem[]>([]);
  const [isFingerprintLoading, setIsFingerprintLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Biometric Audit State
  const [auditData, setAuditData] = useState<any>(null);
  const [isAuditLoading, setIsAuditLoading] = useState(false);

  // Punch Review State
  const [punchReviewList, setPunchReviewList] = useState<any[]>([]);
  const [isReviewLoading, setIsReviewLoading] = useState(false);
  const [reassignModalPunch, setReassignModalPunch] = useState<any | null>(null);
  const [reassignTargetEmpId, setReassignTargetEmpId] = useState('');
  const [reassignReason, setReassignReason] = useState('');

  // Modals state
  const [inspectEmployee, setInspectEmployee] = useState<FaceEmployeeItem | null>(null);
  const [unenrollEmployee, setUnenrollEmployee] = useState<FaceEmployeeItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Biometric Audit Fetcher
  const fetchAudit = async () => {
    try {
      setIsAuditLoading(true);
      const res = await faceService.getBiometricAudit();
      setAuditData(res.data);
    } catch (err: any) {
      showToast(err.message || 'Failed to load biometric audit');
    } finally {
      setIsAuditLoading(false);
    }
  };

  // Punch Review Fetcher
  const fetchPunchReview = async () => {
    try {
      setIsReviewLoading(true);
      const res = await faceService.getPunchReview({ limit: 50 });
      setPunchReviewList(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load punch review');
    } finally {
      setIsReviewLoading(false);
    }
  };

  // Fingerprint Fetcher
  const fetchFingerprints = async () => {
    try {
      setIsFingerprintLoading(true);
      const res = await fingerprintService.getEnrolled();
      setFingerprintList(res.data || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load fingerprint records');
    } finally {
      setIsFingerprintLoading(false);
    }
  };

  // Delete / Revoke Fingerprint
  const handleDeleteFingerprint = async (emp: FingerprintEnrolledItem) => {
    if (!window.confirm(`Revoke all enrolled fingerprints for ${emp.name} (${emp.employeeCode})? This will permanently delete encrypted biometric templates pursuant to the DPDP Act.`)) return;
    try {
      await fingerprintService.unenroll(emp.employeeId);
      showToast(`Biometric fingerprint records revoked for ${emp.name}`);
      fetchFingerprints();
    } catch (err: any) {
      showToast(err.message || 'Failed to revoke fingerprint records');
    }
  };

  // Fetch when switching tabs
  React.useEffect(() => {
    if (activeTab === 'audit') fetchAudit();
    if (activeTab === 'review') fetchPunchReview();
    if (activeTab === 'fingerprints') fetchFingerprints();
  }, [activeTab]);

  // Initial load of fingerprint records count
  React.useEffect(() => {
    fetchFingerprints();
  }, []);

  // Safe Cleanup Duplicates Action
  const handleCleanupDuplicates = async () => {
    if (!window.confirm('Reset all duplicate/synthetic facial embeddings? This safely clears only the corrupted face models so employees can cleanly re-enroll. Master records and payroll history will NOT be affected.')) return;
    try {
      setIsSubmitting(true);
      const res = await faceService.cleanupDuplicateEnrollments({ resetAllDuplicates: true });
      showToast(res.message || 'Successfully reset duplicate face profiles');
      await Promise.all([refetchSummary(), refetchEmployees(), fetchAudit()]);
    } catch (err: any) {
      showToast(err.message || 'Failed to clean duplicate profiles');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete False Punch Action
  const handleDeletePunch = async (punchId: string) => {
    if (!window.confirm('Are you sure you want to delete this false punch record?')) return;
    try {
      setIsSubmitting(true);
      await faceService.reassignPunch({ punchLogId: punchId, deleteOnly: true, reason: 'HR deleted false punch' });
      showToast('False punch deleted successfully');
      await fetchPunchReview();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete punch');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reassign Punch Action
  const handleReassignPunch = async () => {
    if (!reassignModalPunch || !reassignTargetEmpId) return;
    try {
      setIsSubmitting(true);
      await faceService.reassignPunch({
        punchLogId: reassignModalPunch.id,
        targetEmployeeId: reassignTargetEmpId,
        reason: reassignReason || 'Reassigned by HR Admin',
      });
      showToast('Punch successfully reassigned');
      setReassignModalPunch(null);
      setReassignTargetEmpId('');
      setReassignReason('');
      await fetchPunchReview();
    } catch (err: any) {
      showToast(err.message || 'Failed to reassign punch');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Refresh handler
  const handleRefresh = async () => {
    await Promise.all([refetchSummary(), refetchEmployees()]);
    if (activeTab === 'audit') await fetchAudit();
    if (activeTab === 'review') await fetchPunchReview();
    showToast('Face kiosk biometrics data refreshed');
  };

  // Derive Departments & Branches for dropdown filters
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set).sort();
  }, [employees]);

  const branches = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.branch) set.add(e.branch);
    });
    return Array.from(set).sort();
  }, [employees]);

  // Counts
  const enrolledCount = useMemo(() => employees.filter((e) => e.hasFaceLinked).length, [employees]);
  const unenrolledCount = useMemo(() => employees.filter((e) => !e.hasFaceLinked).length, [employees]);
  const totalCount = employees.length;
  const enrollmentRate = totalCount > 0 ? Math.round((enrolledCount / totalCount) * 100) : 0;

  // Filtered employees list
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      // Tab filter
      if (activeTab === 'enrolled' && !emp.hasFaceLinked) return false;
      if (activeTab === 'unenrolled' && emp.hasFaceLinked) return false;

      // Department filter
      if (selectedDept !== 'all' && emp.department !== selectedDept) return false;

      // Branch filter
      if (selectedBranch !== 'all' && emp.branch !== selectedBranch) return false;

      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = emp.name.toLowerCase().includes(q);
        const matchesCode = (emp.employeeCode || emp.employeeId || '').toLowerCase().includes(q);
        const matchesDept = (emp.department || '').toLowerCase().includes(q);
        const matchesDesig = (emp.designation || '').toLowerCase().includes(q);
        const matchesEmail = (emp.email || '').toLowerCase().includes(q);
        return matchesName || matchesCode || matchesDept || matchesDesig || matchesEmail;
      }

      return true;
    });
  }, [employees, activeTab, selectedDept, selectedBranch, searchQuery]);

  // Handle Unenroll
  const handleConfirmUnenroll = async () => {
    if (!unenrollEmployee) return;
    try {
      setIsSubmitting(true);
      await faceService.unenrollFace(unenrollEmployee.id);
      showToast(`Biometric enrollment removed for ${unenrollEmployee.name}`);
      setUnenrollEmployee(null);

      await queryClient.invalidateQueries({ queryKey: ['face-kiosk-employees'] });
      await queryClient.invalidateQueries({ queryKey: ['face-kiosk-summary'] });
      await queryClient.invalidateQueries({ queryKey: ['face-kiosk-enrolled'] });
      await queryClient.invalidateQueries({ queryKey: ['employees'] });
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to unenroll employee';
      showToast(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
      {/* ==================== 1. TOP HEADER BAR ==================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-brand-500/20">
              <ScanFace className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  Face-Kiosk Biometrics
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Kiosk AI Active
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-[var(--color-border)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] transition-colors flex items-center gap-2"
            title="Refresh list"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isEmployeesLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* ==================== 2. KPI METRICS STRIP ==================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Workforce */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Workforce
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {totalCount}
            </span>
            <span className="text-xs text-slate-400 font-medium">staff members</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Across {departments.length} departments & {branches.length} office sites
          </div>
        </div>

        {/* Enrolled in Face Kiosk */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-emerald-500/20 dark:border-emerald-500/20 shadow-xs relative overflow-hidden bg-gradient-to-br from-emerald-500/[0.03] to-transparent">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Enrolled in Face-Kiosk
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
              {enrolledCount}
            </span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              {enrollmentRate}% enrolled
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${enrollmentRate}%` }}
            />
          </div>
        </div>

        {/* Not Enrolled (Pending) */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-amber-500/20 dark:border-amber-500/20 shadow-xs relative overflow-hidden bg-gradient-to-br from-amber-500/[0.03] to-transparent">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              Pending Enrollment
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-600 dark:text-amber-400">
              {unenrolledCount}
            </span>
            <span className="text-xs text-amber-600/80 dark:text-amber-400/80 font-medium">
              awaiting photo
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Cannot clock in until registered at kiosk
          </div>
        </div>

        {/* Total Kiosk Punches */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Kiosk Punches
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Fingerprint className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {summary?.totalPunches ?? employees.reduce((sum, e) => sum + (e.totalPunches || 0), 0)}
            </span>
            <span className="text-xs text-slate-400 font-medium">recognized</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-brand-500" />
            Real-time biometric attendance verified
          </div>
        </div>
      </div>

      {/* ==================== 3. SEARCH & FILTER TOOLBAR ==================== */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Segmented Filter Tabs */}
          <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] self-start md:self-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'all'
                  ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Employees
              <span className="px-1.5 py-0.2 rounded-md text-[10px] bg-slate-200/60 dark:bg-slate-700/60 font-semibold">
                {totalCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('enrolled')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'enrolled'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Face-Kiosk Enrolled
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-semibold ${
                activeTab === 'enrolled' ? 'bg-emerald-600 text-white' : 'bg-emerald-500/10 text-emerald-600'
              }`}>
                {enrolledCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('unenrolled')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'unenrolled'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              Not Enrolled
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-semibold ${
                activeTab === 'unenrolled' ? 'bg-amber-600 text-white' : 'bg-amber-500/10 text-amber-600'
              }`}>
                {unenrolledCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('fingerprints')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'fingerprints'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Fingerprint className="w-3.5 h-3.5" />
              Fingerprints Enrolled
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-semibold ${
                activeTab === 'fingerprints' ? 'bg-blue-700 text-white' : 'bg-blue-500/10 text-blue-600'
              }`}>
                {fingerprintList.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('audit')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'audit'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Biometric Audit & Duplicate Guard
              {auditData?.duplicatePairsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-md text-[10px] font-semibold bg-rose-500 text-white animate-pulse">
                  {auditData.duplicatePairsCount} alert
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('review')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'review'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Fingerprint className="w-3.5 h-3.5" />
              Face Punch Review & Disputes
              {punchReviewList.filter((p) => p.isSuspicious).length > 0 && (
                <span className="px-1.5 py-0.2 rounded-md text-[10px] font-semibold bg-amber-500 text-white">
                  {punchReviewList.filter((p) => p.isSuspicious).length} review
                </span>
              )}
            </button>
          </div>

          {/* View mode toggle */}
          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
                title="Table View"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Search, Dept, and Branch Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, employee code, designation, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="all">All Departments ({departments.length})</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="all">All Office Sites ({branches.length})</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ==================== BIOMETRIC AUDIT & DUPLICATES PANEL ==================== */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          {/* Diagnostic KPI Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Enrolled Faces</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 dark:text-white">{auditData?.totalEnrolled ?? 0}</span>
                <span className="text-xs text-slate-400">profiles</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Authoritative SFace ONNX 128D embeddings</p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Duplicate / Lookalike Pairs</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className={`text-2xl font-black ${auditData?.duplicatePairsCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {auditData?.duplicatePairsCount ?? 0}
                </span>
                <span className="text-xs text-slate-400">conflicts detected</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Pairs with Cosine Similarity ≥ 0.55 cutoff</p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Anti-False-Match Guard</span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-emerald-600">ENFORCED</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Threshold: ≥0.75 | Margin: ≥0.08 | Consensus: 3 frames</p>
            </div>
          </div>

          {/* Audit Results */}
          {isAuditLoading ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)]">
              <RefreshCw className="w-8 h-8 animate-spin text-brand-500 mx-auto" />
              <p className="mt-3 text-xs text-slate-500">Scanning biometric embeddings for duplicates...</p>
            </div>
          ) : auditData?.duplicatePairsCount > 0 ? (
            <div className="p-6 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-rose-500/20 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
                      Duplicate Biometric Profiles Detected ({auditData.duplicatePairsCount} pairs)
                    </h3>
                    <p className="text-xs text-slate-500">
                      These employees share near-identical facial descriptors. They should be reset and re-enrolled with distinct face captures.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleCleanupDuplicates}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 flex items-center gap-2 self-start sm:self-auto shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                  Safe Reset Flagged Embeddings
                </button>
              </div>

              {/* Duplicate Pairs Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[var(--color-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-[var(--color-border)]">
                    <tr>
                      <th className="py-3 px-4">Employee 1</th>
                      <th className="py-3 px-4">Employee 2</th>
                      <th className="py-3 px-4">Cosine Similarity</th>
                      <th className="py-3 px-4">Risk Level</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                    {auditData.duplicatePairs.map((pair: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-[var(--surface-2)]/50">
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {pair.emp1.name} <span className="text-slate-400 font-normal">({pair.emp1.code})</span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {pair.emp2.name} <span className="text-slate-400 font-normal">({pair.emp2.code})</span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-rose-600">
                          {Math.round(pair.cosineSimilarity * 1000) / 10}%
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            pair.riskLevel === 'CRITICAL' ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20' : 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                          }`}>
                            {pair.riskLevel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => {
                              const emp = employees.find((e) => e.id === pair.emp1.id);
                              if (emp) setUnenrollEmployee(emp);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            Unenroll {pair.emp1.name}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-emerald-500/20 shadow-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Biometric Database Clean & Protected
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                All enrolled faces have unique, distinguished biometric descriptors. Duplicate enrollment guard is actively blocking any duplicate enrollments with Cosine similarity ≥ 0.55.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ==================== FACE PUNCH REVIEW PANEL ==================== */}
      {activeTab === 'review' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Fingerprint className="w-5 h-5 text-sky-600" />
                Kiosk Punch Audit Trail & Dispute Resolution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inspect raw kiosk biometric scores, ambiguity margins, and resolve false-match punch disputes.
              </p>
            </div>
            <button
              onClick={fetchPunchReview}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-[var(--color-border)] text-slate-600 dark:text-slate-300 hover:bg-slate-50 flex items-center gap-2 self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isReviewLoading ? 'animate-spin' : ''}`} />
              Refresh Punches
            </button>
          </div>

          {isReviewLoading ? (
            <div className="p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-sky-600 mx-auto" />
              <p className="mt-3 text-xs text-slate-500">Loading kiosk punch log audit trail...</p>
            </div>
          ) : punchReviewList.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Fingerprint className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-xs">No kiosk punch logs recorded yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-[var(--color-border)]">
                  <tr>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Direction</th>
                    <th className="py-3 px-4">Match Score</th>
                    <th className="py-3 px-4">Margin Gap</th>
                    <th className="py-3 px-4">Second-Best Candidate</th>
                    <th className="py-3 px-4">Device</th>
                    <th className="py-3 px-4 text-right">Dispute Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {punchReviewList.map((log: any) => (
                    <tr
                      key={log.id}
                      className={`hover:bg-slate-50/50 dark:hover:bg-[var(--surface-2)]/50 ${
                        log.isSuspicious ? 'bg-amber-500/[0.04]' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                        {new Date(log.punchDateTime).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        {log.employeeName} <span className="text-slate-400 font-normal">({log.employeeCode})</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.direction === 'In' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-indigo-500/10 text-indigo-600'
                        }`}>
                          {log.punchType}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">
                        {log.matchScore !== null ? (
                          <span className={log.matchScore >= 0.80 ? 'text-emerald-600' : 'text-amber-600'}>
                            {Math.round(log.matchScore * 1000) / 10}%
                          </span>
                        ) : (
                          <span className="text-slate-400">PIN / Manual</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {log.marginGap !== null ? (
                          <span className={log.marginGap >= 0.10 ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                            +{(log.marginGap * 100).toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {log.secondBest ? (
                          <span>{log.secondBest.name} ({Math.round(log.secondBest.score * 100)}%)</span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {log.source || 'face_kiosk'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setReassignModalPunch(log);
                              setReassignTargetEmpId('');
                              setReassignReason('');
                            }}
                            className="px-2 py-1 rounded-md text-xs font-semibold text-sky-600 hover:bg-sky-50 transition-colors flex items-center gap-1"
                            title="Reassign to real employee"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            Reassign
                          </button>
                          <button
                            onClick={() => handleDeletePunch(log.id)}
                            className="p-1 rounded-md text-rose-500 hover:bg-rose-50 transition-colors"
                            title="Delete false punch"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* ==================== FINGERPRINT ROSTER PANEL ==================== */}
      {activeTab === 'fingerprints' && (
        <div className="p-6 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Fingerprint className="w-5 h-5 text-emerald-600" />
                Enrolled Fingerprint Biometrics
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ISO/IEC 19794-2 minutiae templates stored with AES-256-GCM hardware encryption under DPDP Act compliance.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                {fingerprintList.length} {fingerprintList.length === 1 ? 'Employee' : 'Employees'} Enrolled
              </span>
              <button
                onClick={fetchFingerprints}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-[var(--color-border)] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[var(--surface-2)] flex items-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isFingerprintLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {isFingerprintLoading ? (
            <div className="p-12 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
              <p className="mt-3 text-xs text-slate-500">Loading enrolled fingerprint biometrics...</p>
            </div>
          ) : fingerprintList.length === 0 ? (
            <div className="p-12 text-center text-slate-400 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-dashed border-slate-200 dark:border-[var(--color-border)]">
              <Fingerprint className="w-10 h-10 mx-auto mb-3 opacity-40 text-emerald-600" />
              <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No Fingerprint Biometrics Enrolled Yet</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                Employees can be enrolled using the Startek FM220U USB optical sensor on any registered Face Kiosk tablet in Admin Mode.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[var(--color-border)]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Employee</th>
                    <th className="py-3 px-4 font-semibold">Department</th>
                    <th className="py-3 px-4 font-semibold">Registered Fingers</th>
                    <th className="py-3 px-4 font-semibold">Biometric Usage</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {fingerprintList.map((emp) => (
                    <tr key={emp.employeeId} className="hover:bg-slate-50/50 dark:hover:bg-[var(--surface-2)]/50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {emp.avatar ? (
                            <img src={emp.avatar} alt={emp.name} className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold flex items-center justify-center text-xs">
                              {emp.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{emp.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{emp.employeeCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        <div>{emp.department || '—'}</div>
                        <div className="text-[10px] text-slate-400">{emp.designation || ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {emp.enrolledFingers.map((f) => (
                            <span
                              key={f.index}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40"
                              title={`Quality: ${f.quality}% · Enrolled: ${new Date(f.enrolledAt).toLocaleDateString()}`}
                            >
                              <Fingerprint className="w-3 h-3 text-emerald-600" />
                              {f.name}
                              <span className="text-[10px] opacity-75 font-mono">{f.quality}%</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {emp.totalPunches} punches
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {emp.lastPunchAt ? `Last: ${new Date(emp.lastPunchAt).toLocaleString()}` : 'Never used yet'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteFingerprint(emp)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors inline-flex items-center gap-1.5 border border-transparent hover:border-rose-200"
                          title="Revoke and wipe fingerprint templates (DPDP compliance)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. EMPLOYEE LIST RENDERING ==================== */}
      {(activeTab === 'all' || activeTab === 'enrolled' || activeTab === 'unenrolled') && (
        <>
          {isEmployeesLoading ? (
        <div className="flex flex-col items-center justify-center p-16 rounded-3xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] text-center">
          <div className="w-10 h-10 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="mt-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Loading face-kiosk biometric roster...
          </p>
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 rounded-3xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-[var(--surface-2)] text-slate-400 flex items-center justify-center mb-3">
            <ScanFace className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            No employees match your filter
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mt-1">
            Try adjusting your search query, department, or enrollment status filter.
          </p>
          {(searchQuery || selectedDept !== 'all' || selectedBranch !== 'all' || activeTab !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedDept('all');
                setSelectedBranch('all');
                setActiveTab('all');
              }}
              className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* ==================== 4A. GRID CARD VIEW ==================== */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredEmployees.map((emp) => {
            const hasFace = emp.hasFaceLinked;
            const photoUrl = emp.facePhotoUrl || emp.avatar || emp.profileImage;

            return (
              <div
                key={emp.id}
                className={`rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between group ${
                  hasFace
                    ? 'bg-white dark:bg-[var(--surface-1)] border-slate-200/80 dark:border-[var(--color-border)] hover:border-emerald-500/50 hover:shadow-md'
                    : 'bg-white dark:bg-[var(--surface-1)] border-slate-200/60 dark:border-[var(--color-border)]/60 hover:border-amber-400/50'
                }`}
              >
                <div>
                  {/* Card Header: Status Badge & Code */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/50 dark:border-white/5">
                      {emp.employeeCode || emp.employeeId}
                    </span>

                    {hasFace ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <CheckCircle2 className="w-3 h-3" />
                        Face Enrolled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        <AlertCircle className="w-3 h-3" />
                        Not Enrolled
                      </span>
                    )}
                  </div>

                  {/* Profile Picture: "it should show that employee captured photo as profile in that faceaut page" */}
                  <div className="flex flex-col items-center text-center">
                    <div className="relative group/avatar">
                      <div
                        className={`w-24 h-24 rounded-2xl overflow-hidden p-1 transition-transform group-hover/avatar:scale-105 ${
                          hasFace
                            ? 'ring-2 ring-emerald-500/40 bg-gradient-to-b from-emerald-500/20 to-emerald-500/5 shadow-md shadow-emerald-500/10'
                            : 'ring-2 ring-dashed ring-amber-400/40 bg-slate-100 dark:bg-[var(--surface-2)]'
                        }`}
                      >
                        {photoUrl ? (
                          <img
                            src={photoUrl}
                            alt={emp.name}
                            className="w-full h-full object-cover rounded-xl"
                            onError={(e) => {
                              // Fallback on broken image
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-full h-full rounded-xl bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-400 font-bold text-xl">
                            {emp.name.charAt(0)}
                          </div>
                        )}
                      </div>

                      {/* Enrolled Verified Badge Overlay */}
                      {hasFace && (
                        <div
                          className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md ring-2 ring-white dark:ring-[var(--surface-1)] cursor-pointer"
                          title="Captured via Face Kiosk"
                          onClick={() => setInspectEmployee(emp)}
                        >
                          <ScanFace className="w-3.5 h-3.5 stroke-[2.5]" />
                        </div>
                      )}

                      {/* Click to zoom in / inspect photo */}
                      {hasFace && photoUrl && (
                        <button
                          onClick={() => setInspectEmployee(emp)}
                          className="absolute inset-0 rounded-2xl bg-black/40 text-white opacity-0 group-hover/avatar:opacity-100 flex items-center justify-center transition-opacity text-xs font-bold gap-1"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                      )}
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-3 line-clamp-1">
                      {emp.name}
                    </h4>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 line-clamp-1">
                      {emp.designation || 'Staff Member'}
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center gap-1 mt-0.5">
                      <Briefcase className="w-3 h-3" />
                      {emp.department}
                    </p>
                  </div>

                  {/* Kiosk Statistics & Audit details */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Fingerprint className="w-3 h-3" /> Total Punches
                      </span>
                      <span className="font-bold">
                        {emp.totalPunches > 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {emp.totalPunches} punches
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </span>
                    </div>

                    {hasFace && emp.enrolledAt && (
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span className="text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Enrolled On
                        </span>
                        <span className="text-[10px] font-medium">
                          {new Date(emp.enrolledAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    )}

                    {hasFace && emp.lastPunchAt && (
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span className="text-slate-400 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-brand-500" /> Last Punch
                        </span>
                        <span className="text-[10px] font-medium text-brand-600 dark:text-brand-400">
                          {new Date(emp.lastPunchAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center gap-2">
                  {hasFace ? (
                    <>
                      <button
                        onClick={() => setInspectEmployee(emp)}
                        className="flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Inspect Face
                      </button>

                      <button
                        onClick={() => setUnenrollEmployee(emp)}
                        className="p-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        title="Remove Face Biometric"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="w-full py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-[var(--surface-2)]/60 border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center gap-1.5 select-none">
                      <Camera className="w-3.5 h-3.5 opacity-60" />
                      Pending Kiosk Enrollment
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ==================== 4B. TABLE VIEW ==================== */
        <div className="rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200/80 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Department & Site</th>
                  <th className="py-3 px-4">Kiosk Punches</th>
                  <th className="py-3 px-4">Enrolled Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredEmployees.map((emp) => {
                  const hasFace = emp.hasFaceLinked;
                  const photoUrl = emp.facePhotoUrl || emp.avatar || emp.profileImage;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/50 transition-colors"
                    >
                      {/* Employee Name & Captured Profile Photo */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-xl overflow-hidden shrink-0 ${
                              hasFace
                                ? 'ring-2 ring-emerald-500/40 cursor-pointer'
                                : 'ring-1 ring-dashed ring-amber-400/40 bg-slate-100 dark:bg-[var(--surface-2)]'
                            }`}
                            onClick={() => (hasFace ? setInspectEmployee(emp) : undefined)}
                          >
                            {photoUrl ? (
                              <img
                                src={photoUrl}
                                alt={emp.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-bold text-slate-400">
                                {emp.name.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                              {emp.name}
                              <span className="font-mono text-[10px] text-slate-400">
                                {emp.employeeCode || emp.employeeId}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {emp.designation || 'Staff Member'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {hasFace ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" />
                            Enrolled
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <AlertCircle className="w-3 h-3" />
                            Not Enrolled
                          </span>
                        )}
                      </td>

                      {/* Department & Branch */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {emp.department}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {emp.branch || 'Office HQ'}
                        </div>
                      </td>

                      {/* Kiosk Punches */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {emp.totalPunches} punches
                        </div>
                        {emp.lastPunchAt && (
                          <div className="text-[10px] text-brand-600 dark:text-brand-400">
                            Last: {new Date(emp.lastPunchAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        )}
                      </td>

                      {/* Enrolled Date */}
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                        {emp.enrolledAt ? (
                          new Date(emp.enrolledAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        ) : (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {hasFace ? (
                            <>
                              <button
                                onClick={() => setInspectEmployee(emp)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3" />
                                Inspect
                              </button>
                              <button
                                onClick={() => setUnenrollEmployee(emp)}
                                className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                title="Unenroll"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20">
                              Pending Kiosk
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
          )}
        </>
      )}

      {/* ==================== 5. INSPECT CAPTURED FACE MODAL ==================== */}
      {inspectEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <ScanFace className="w-4 h-4 stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Biometric Face Inspection
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    High-resolution captured photo & authentication audit
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectEmployee(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Photo Display Frame */}
              <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-700/50 flex items-center justify-center p-3 shadow-inner">
                {inspectEmployee.facePhotoUrl || inspectEmployee.avatar ? (
                  <img
                    src={inspectEmployee.facePhotoUrl || inspectEmployee.avatar || ''}
                    alt={inspectEmployee.name}
                    className="w-full max-h-72 object-contain rounded-xl"
                  />
                ) : (
                  <div className="py-16 text-slate-500 text-xs">No image data available</div>
                )}

                {/* Face Scanning Overlay Frame */}
                <div className="absolute inset-4 border border-emerald-500/40 rounded-xl pointer-events-none">
                  <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-emerald-400" />
                  <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-emerald-400" />
                  <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-emerald-400" />
                  <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-emerald-400" />
                </div>

                <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/10 text-white text-[10px]">
                  <span className="flex items-center gap-1 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3 h-3" /> Captured Face Profile
                  </span>
                  <span className="font-mono text-slate-300">
                    Confidence: {Math.round((inspectEmployee.confidenceThreshold || 0.7) * 100)}%
                  </span>
                </div>
              </div>

              {/* Employee & Biometric Audit Details */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)]">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                    Employee Name
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {inspectEmployee.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    {inspectEmployee.employeeCode || inspectEmployee.employeeId}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)]">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                    Department & Branch
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {inspectEmployee.department}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {inspectEmployee.branch || 'Office HQ'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)]">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                    Total Kiosk Punches
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-base mt-0.5 block">
                    {inspectEmployee.totalPunches} punches
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)]">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                    Enrolled By
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {inspectEmployee.enrolledBy || 'Admin Kiosk'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {inspectEmployee.enrolledAt ? new Date(inspectEmployee.enrolledAt).toLocaleDateString() : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-slate-100 dark:border-white/5 bg-slate-50 dark:bg-[var(--surface-2)] flex items-center justify-between">
              <button
                onClick={() => {
                  const target = inspectEmployee;
                  setInspectEmployee(null);
                  setUnenrollEmployee(target);
                }}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Unenroll Face
              </button>

              <button
                onClick={() => setInspectEmployee(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-300 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}



      {/* ==================== 7. UNENROLL CONFIRMATION MODAL ==================== */}
      {unenrollEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-3xl max-w-md w-full overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2.2]" />
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Remove Face Enrollment?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Are you sure you want to remove the facial biometric data for{' '}
                <strong className="text-slate-900 dark:text-white">{unenrollEmployee.name}</strong>?
                They will no longer be able to punch attendance at the face kiosk until re-enrolled.
              </p>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={() => setUnenrollEmployee(null)}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUnenroll}
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/25 transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Removing...
                  </>
                ) : (
                  'Yes, Remove'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 8. REASSIGN PUNCH MODAL ==================== */}
      {reassignModalPunch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-3xl max-w-md w-full overflow-hidden shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center">
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Reassign Attendance Punch</h3>
              </div>
              <button onClick={() => setReassignModalPunch(null)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] text-xs space-y-1">
              <div><strong>Original Punch:</strong> {reassignModalPunch.employeeName} ({reassignModalPunch.employeeCode})</div>
              <div><strong>Time:</strong> {new Date(reassignModalPunch.punchDateTime).toLocaleString()}</div>
              <div><strong>Direction:</strong> {reassignModalPunch.punchType}</div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Target Employee (Correct Identity)</label>
                <select
                  value={reassignTargetEmpId}
                  onChange={(e) => setReassignTargetEmpId(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-white"
                >
                  <option value="">Select Employee...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.employeeCode || emp.employeeId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Reason for Reassignment</label>
                <input
                  type="text"
                  placeholder="e.g. False match at kiosk reported by staff"
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setReassignModalPunch(null)}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-[var(--surface-2)] dark:text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReassignPunch}
                disabled={isSubmitting || !reassignTargetEmpId}
                className="flex-1 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? 'Saving...' : 'Confirm Reassignment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
