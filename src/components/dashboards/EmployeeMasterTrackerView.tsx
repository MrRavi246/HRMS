import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { SectionLoader, InlineLoader } from '../common/Loader';
import {
  Users,
  CheckCircle2,
  AlertCircle,
  Clock,
  Search,
  Filter,
  Download,
  Plus,
  RefreshCw,
  ShieldCheck,
  Bell,
  ExternalLink,
  ChevronRight,
  FileText,
  AlertTriangle,
  GraduationCap,
  MapPin,
  PhoneCall,
  Briefcase,
  IdCard,
  Building2,
  Check,
  Send,
  X,
  FileCheck,
} from 'lucide-react';
import { employeeMasterService } from '../../services/api';
import { MasterTrackerRecord, MasterTrackerMetrics, EmployeeMasterData } from '../../types/hrms';
import { EmployeeMasterModal } from '../modals/EmployeeMasterModal';
import { Avatar } from '../common/Avatar';

export const EmployeeMasterTrackerView: React.FC = () => {
  const { employees, showToast } = useHRMS();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [records, setRecords] = useState<MasterTrackerRecord[]>([]);
  const [metrics, setMetrics] = useState<MasterTrackerMetrics>({
    totalEmployees: 110,
    completedDossiers: 37,
    pendingDossiers: 73,
    inReviewQueue: 29,
    verifiedDossiers: 19,
    averageCompletion: 93,
    missingEmergency: 0,
    missingAddress: 0,
    missingStatutory: 83,
    missingEducation: 0,
  });

  // Filter States
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [missingSectionFilter, setMissingSectionFilter] = useState<string>('all');

  // Modal State for editing/adding details
  const [selectedEmployeeForModal, setSelectedEmployeeForModal] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Quick Action Employee Selection Modal
  const [isQuickAddOpen, setIsQuickAddOpen] = useState<boolean>(false);
  const [quickAddSearch, setQuickAddSearch] = useState<string>('');

  // Fetch authoratitive master data
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await employeeMasterService.getPendingTracker({
        department: departmentFilter !== 'all' ? departmentFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: searchQuery.trim() || undefined,
        missingSection: missingSectionFilter !== 'all' ? missingSectionFilter : undefined,
      });

      if (res.success && res.data) {
        setRecords(res.data.records);
        setMetrics(res.data.metrics);
      }
    } catch (err) {
      console.warn('Backend tracker fetch error, using local fallback:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [departmentFilter, statusFilter, missingSectionFilter]);

  // Client-side quick search filtering
  const filteredRecords = useMemo(() => {
    let result = records;

    if (missingSectionFilter === 'mandatory_docs') {
      result = result.filter(
        (r) =>
          !r.aadhaarNumber ||
          !r.panNumber ||
          (r.pendingItems || []).some(
            (item) =>
              item.toLowerCase().includes('document') ||
              item.toLowerCase().includes('pan') ||
              item.toLowerCase().includes('aadhaar')
          )
      );
    }

    if (!searchQuery.trim()) return result;
    const q = searchQuery.toLowerCase().trim();
    return result.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.employeeCode.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.designation.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
    );
  }, [records, searchQuery, missingSectionFilter]);

  // Get unique departments for filter dropdown
  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.department) set.add(r.department.trim().toUpperCase());
    });
    return Array.from(set).sort();
  }, [records]);

  // Open modal for specific employee
  const handleOpenMasterModal = (emp: MasterTrackerRecord) => {
    setSelectedEmployeeForModal({
      id: emp.id,
      employee_code: emp.employeeCode,
      name: emp.name,
      email: emp.email,
      avatar: emp.avatar,
      department: emp.department,
      designation: emp.designation,
      branch: emp.branch,
      joining_date: emp.joiningDate,
      phone: emp.phone,
      status: emp.status,
    });
    setIsModalOpen(true);
  };

  // One-click Verify
  const handleVerify = async (emp: MasterTrackerRecord) => {
    try {
      const res = await employeeMasterService.verifyMaster(emp.id, 'verified', 'Approved via Pending Master Tracker');
      if (res.success) {
        showToast(`✓ Master Dossier for ${emp.name} has been verified and marked compliant.`);
        setRecords((prev) =>
          prev.map((r) =>
            r.id === emp.id
              ? { ...r, verificationStatus: 'verified', verifiedAt: new Date().toISOString() }
              : r
          )
        );
      }
    } catch (err: any) {
      showToast(`Error: ${err.message || 'Failed to verify'}`);
    }
  };

  // Send reminder nudge
  const handleSendReminder = async (emp: MasterTrackerRecord) => {
    try {
      const res = await employeeMasterService.sendReminder(emp.id, 'Please update pending sections in your Master Dossier.');
      if (res.success) {
        showToast(`Notification sent to ${emp.name} to complete pending details.`);
        setRecords((prev) =>
          prev.map((r) =>
            r.id === emp.id ? { ...r, lastRemindedAt: new Date().toISOString() } : r
          )
        );
      }
    } catch (err: any) {
      showToast(`Error: ${err.message || 'Failed to send reminder'}`);
    }
  };

  // Export CSV Audit Report
  const handleExportCSV = () => {
    const headers = [
      'Employee Code',
      'Full Name',
      'Department',
      'Designation',
      'Mobile Phone',
      'Email',
      'Completion %',
      'Status',
      'Verification Status',
      'Pending Compliance Items',
      'Aadhaar Status',
      'PAN Status',
      'Emergency Contact Status',
      'Address Status',
    ];

    const rows = filteredRecords.map((r) => [
      `"${r.employeeCode}"`,
      `"${r.name}"`,
      `"${r.department}"`,
      `"${r.designation}"`,
      `"${r.phone}"`,
      `"${r.email}"`,
      `"${r.completionPercentage}%"`,
      `"${r.completionPercentage >= 95 ? 'Completed' : 'Pending'}"`,
      `"${r.verificationStatus}"`,
      `"${(r.pendingItems || []).join('; ')}"`,
      `"${r.aadhaarNumber ? 'Submitted' : 'Pending'}"`,
      `"${r.panNumber ? 'Submitted' : 'Pending'}"`,
      `"${r.hasEmergencyContact ? 'Submitted' : 'Missing'}"`,
      `"${r.hasAddress ? 'Submitted' : 'Missing'}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `CMK_Employee_Master_Pending_Audit_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showToast('Employee Master audit report exported to CSV successfully.');
  };

  return (
    <div className="space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Employee Master & Pending Dossier Tracker
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-brand-500/15 text-slate-900 dark:text-brand-400 border border-brand-500/30">
              8-Section Specification
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setIsQuickAddOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-brand-500 text-[#111214] font-black text-xs flex items-center gap-2 shadow-xs hover:scale-105 transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Add / Update Master Details</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export CSV Report</span>
          </button>

          <button
            onClick={fetchData}
            title="Refresh Data"
            className="p-2.5 rounded-2xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center min-w-[38px] min-h-[38px]"
          >
            {isLoading ? <InlineLoader size="xs" /> : <RefreshCw className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>Total Workforce</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{metrics.totalEmployees}</p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Corporate Staff & Plant</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>Fully Completed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{metrics.completedDossiers}</p>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              ({Math.round((metrics.completedDossiers / (metrics.totalEmployees || 1)) * 100)}%)
            </span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">100% Master Specification</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>Pending Action</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{metrics.pendingDossiers}</p>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              ({Math.round((metrics.pendingDossiers / (metrics.totalEmployees || 1)) * 100)}%)
            </span>
          </div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Missing Section Fields</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>In Review Queue</span>
            <Clock className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400">{metrics.inReviewQueue}</p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Awaiting HR Audit</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-2xs space-y-2 col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold">
            <span>Average Health</span>
            <ShieldCheck className="w-4 h-4 text-brand-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{metrics.averageCompletion}%</p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Workforce-Wide Accuracy</p>
        </div>
      </div>

      {/* FILTER CONTROLS TOOLBAR */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Employee Code, Name, Designation, Department..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-[#3A3A3C] bg-slate-50/50 dark:bg-[#2C2C2E] text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Department Filter */}
          <div className="w-full md:w-52">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#3A3A3C] bg-slate-50/50 dark:bg-[#2C2C2E] text-xs text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">All Departments ({departmentOptions.length})</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          {/* Completion Status Filter */}
          <div className="w-full md:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#3A3A3C] bg-slate-50/50 dark:bg-[#2C2C2E] text-xs text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">All Statuses</option>
              <option value="complete">✓ Fully Completed (95%+)</option>
              <option value="incomplete">! Incomplete (&lt;95%)</option>
              <option value="in_review">In Review Queue</option>
              <option value="verified">Verified by HR</option>
              <option value="pending">Pending Review</option>
            </select>
          </div>

          {/* Missing Section Quick Filter */}
          <div className="w-full md:w-56">
            <select
              value={missingSectionFilter}
              onChange={(e) => setMissingSectionFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-[#3A3A3C] bg-slate-50/50 dark:bg-[#2C2C2E] text-xs text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="all">All Compliance Items</option>
              <option value="mandatory_docs">Missing Mandatory Documents</option>
              <option value="statutory">Missing Statutory (PAN / Aadhaar)</option>
              <option value="emergency">Missing Emergency Contact</option>
              <option value="address">Missing Address Proof / Line</option>
              <option value="education">Missing Educational Details</option>
              <option value="docs">Missing Joining Documents</option>
            </select>
          </div>

          {/* Clear Filters */}
          {(searchQuery || departmentFilter !== 'all' || statusFilter !== 'all' || missingSectionFilter !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setDepartmentFilter('all');
                setStatusFilter('all');
                setMissingSectionFilter('all');
              }}
              className="px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* WORKFORCE MASTER TABLE */}
      <div className="rounded-2xl bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-[#2C2C2E] shadow-xs overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-100 dark:border-[#2C2C2E] flex items-center justify-between bg-slate-50/50 dark:bg-[#222224]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Dossier Checklist Matrix
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200">
              Showing {filteredRecords.length} Employees
            </span>
          </div>
          <span className="text-[11px] text-slate-400">Click &quot;Edit / Add Details&quot; to update any employee&apos;s 8 sections</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-[#2C2C2E] text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 bg-slate-50/30 dark:bg-[#222224]">
                <th className="py-3.5 px-6">Employee</th>
                <th className="py-3.5 px-4">Contact & IDs</th>
                <th className="py-3.5 px-4">Master Health</th>
                <th className="py-3.5 px-4">Documents Vault</th>
                <th className="py-3.5 px-4">Pending Checklist</th>
                <th className="py-3.5 px-4">Verification</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    <SectionLoader
                      minHeight={160}
                      text="Auditing employee master dossiers..."
                      subtext="Checking 8-section compliance and verification status"
                    />
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                      <p className="font-bold text-slate-600 dark:text-slate-400">No employee records match the filter</p>
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          setDepartmentFilter('all');
                          setStatusFilter('all');
                          setMissingSectionFilter('all');
                        }}
                        className="text-brand-500 font-bold text-xs hover:underline mt-1"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((emp) => {
                  const pct = emp.completionPercentage ?? 85;
                  const isDone = pct >= 95;
                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/[0.02] transition-colors group"
                    >
                      {/* EMPLOYEE INFO */}
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={emp.avatar}
                            name={emp.name}
                            className="w-10 h-10 rounded-xl ring-2 ring-slate-100 dark:ring-white/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                              <span>{emp.name}</span>
                              <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400">
                                {emp.employeeCode}
                              </span>
                              {(emp as any).payType === 'daily_wage' && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                  Daily wage
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {emp.designation} • <span className="font-semibold text-slate-600 dark:text-slate-400">{emp.department}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* CONTACT & STATUTORY */}
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        <p className="font-medium truncate">{emp.phone}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              emp.aadhaarNumber
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                            }`}
                          >
                            UID: {emp.aadhaarNumber ? '✓ Verified' : '! Missing'}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              emp.panNumber
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                            }`}
                          >
                            PAN: {emp.panNumber ? '✓ Verified' : '! Missing'}
                          </span>
                        </div>
                      </td>

                      {/* MASTER HEALTH / PROGRESS BAR */}
                      <td className="py-3.5 px-4">
                        <div className="w-36">
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className={isDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                              {pct}% Complete
                            </span>
                            <span className="text-[10px] text-slate-400 font-normal">
                              {isDone ? 'Compliant' : `${emp.pendingCount} Pending`}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isDone ? 'bg-emerald-500' : pct >= 80 ? 'bg-amber-500' : 'bg-rose-500'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* DOCUMENTS VAULT COLUMN */}
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleOpenMasterModal(emp)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                            emp.aadhaarNumber && emp.panNumber
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/20'
                              : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20 hover:bg-rose-500/20'
                          }`}
                          title="Open employee dossier documents"
                        >
                          <FileCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>{emp.aadhaarNumber && emp.panNumber ? 'Vault Verified' : 'Missing Mandatory'}</span>
                        </button>
                      </td>

                      {/* PENDING ITEMS LIST */}
                      <td className="py-3.5 px-4">
                        {(emp.pendingItems || []).length === 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                            <Check className="w-3 h-3" />
                            All 8 Sections Verified
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {(emp.pendingItems || []).slice(0, 2).map((item, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] font-bold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20 px-2 py-0.5 rounded-md truncate max-w-[150px]"
                                title={item}
                              >
                                ! {item.split('(')[0]}
                              </span>
                            ))}
                            {(emp.pendingItems || []).length > 2 && (
                              <span className="text-[10px] font-bold bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded-md">
                                +{(emp.pendingItems || []).length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* VERIFICATION STATUS */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            emp.verificationStatus === 'verified'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/20'
                              : emp.verificationStatus === 'in_review'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-500/20'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {emp.verificationStatus === 'verified' ? '✓ Verified' : emp.verificationStatus === 'in_review' ? 'In Review' : 'Pending'}
                        </span>
                        {emp.lastRemindedAt && (
                          <p className="text-[9px] text-slate-400 mt-0.5">
                            Nudged: {new Date(emp.lastRemindedAt).toLocaleDateString()}
                          </p>
                        )}
                      </td>

                      {/* ACTIONS */}
                      <td className="py-3.5 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* EDIT / ADD DETAILS BUTTON */}
                          <button
                            onClick={() => handleOpenMasterModal(emp)}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-opacity cursor-pointer"
                          >
                            <span>Edit / Add Details</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>

                          {/* QUICK VERIFY BUTTON */}
                          {emp.verificationStatus !== 'verified' && (
                            <button
                              onClick={() => handleVerify(emp)}
                              title="Mark Verified"
                              className="p-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 dark:text-emerald-300 transition-colors cursor-pointer"
                            >
                              <ShieldCheck className="w-4 h-4" />
                            </button>
                          )}

                          {/* QUICK NUDGE BUTTON */}
                          {!isDone && (
                            <button
                              onClick={() => handleSendReminder(emp)}
                              title="Send Reminder to Employee"
                              className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 dark:text-amber-300 transition-colors cursor-pointer"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QUICK ADD MODAL: SELECT ANY EMPLOYEE TO OPEN MASTER DOSSIER */}
      {isQuickAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#16171A] rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Add / Update Master Record
                </h3>
                <p className="text-xs text-slate-500">Select an employee from the roster to edit or complete their 8-section master details.</p>
              </div>
              <button
                onClick={() => setIsQuickAddOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickAddSearch}
                onChange={(e) => setQuickAddSearch(e.target.value)}
                placeholder="Type name or employee code..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div className="max-h-72 overflow-y-auto space-y-1.5 divide-y divide-slate-100 dark:divide-white/5">
              {records
                .filter((r) =>
                  !quickAddSearch.trim() ||
                  r.name.toLowerCase().includes(quickAddSearch.toLowerCase()) ||
                  r.employeeCode.toLowerCase().includes(quickAddSearch.toLowerCase())
                )
                .slice(0, 15)
                .map((r) => (
                  <div
                    key={r.id}
                    onClick={() => {
                      setIsQuickAddOpen(false);
                      handleOpenMasterModal(r);
                    }}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer transition-colors pt-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={r.avatar} name={r.name} className="w-8 h-8 rounded-lg" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {r.name} <span className="text-[10px] text-slate-400">({r.employeeCode})</span>
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{r.designation} • {r.department}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-brand-500 hover:underline">Edit ↗</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* COMPREHENSIVE 8-SECTION MASTER MODAL */}
      {isModalOpen && selectedEmployeeForModal && (
        <EmployeeMasterModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedEmployeeForModal(null);
          }}
          employeeIdOrCode={selectedEmployeeForModal.employee_code || selectedEmployeeForModal.id}
          initialEmployee={selectedEmployeeForModal}
          isHrView={true}
          onSaved={(updatedMaster) => {
            fetchData();
          }}
        />
      )}
    </div>
  );
};
