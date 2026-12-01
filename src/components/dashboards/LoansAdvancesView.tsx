import React, { useState, useEffect, useMemo } from 'react';
import {
  Coins,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Wallet,
  CheckCircle2,
  Clock,
  CreditCard,
  Receipt,
  Download,
  MoreVertical,
  Check,
  X,
  Trash2,
  AlertCircle,
  Calendar,
  Building2,
  ArrowRight,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { SectionLoader } from '../common/Loader';
import { loanService, exportService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { useAdminUsersQuery } from '../../hooks/useHRMSQueries';

export interface LoanRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  designation?: string;
  employeeStatus?: string;
  isEmployeeActive?: boolean;
  avatar: string | null;
  loanType: string;
  amount: number;
  monthlyEmi: number;
  tenureMonths: number;
  paidMonths: number;
  deferredMonths?: number;
  totalPaid: number;
  balanceAmount: number;
  status: 'active' | 'completed' | 'pending' | 'rejected';
  disbursedDate: string | null;
  reason: string;
  createdAt: string;
  repaymentsCount: number;
  recentRepayments?: Array<{
    id: string;
    amount: number;
    deductedMonth?: string;
    createdAt?: string;
  }>;
}

export const LoansAdvancesView: React.FC = () => {
  const { showToast, activeRole, currentUser } = useHRMS();
  const isHRorAdmin = ['super_admin', 'hr_manager'].includes(activeRole);

  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');

  // Modals
  const [showIssueModal, setShowIssueModal] = useState<boolean>(false);
  const [showRepayModal, setShowRepayModal] = useState<LoanRecord | null>(null);
  const [showRepayHistoryModal, setShowRepayHistoryModal] = useState<LoanRecord | null>(null);
  const [installmentModalData, setInstallmentModalData] = useState<{
    loan: LoanRecord;
    installments: any[];
    deferredMonths: number;
    effectiveTotalMonths: number;
  } | null>(null);
  const [isLoadingSchedule, setIsLoadingSchedule] = useState<boolean>(false);
  const [repayAmount, setRepayAmount] = useState<number>(0);
  const [repayNote, setRepayNote] = useState<string>('');

  // Issue Loan Form State
  const [issueForm, setIssueForm] = useState({
    employeeId: '',
    loanType: 'festival_advance',
    amount: 25000,
    tenureMonths: 5,
    monthlyEmi: 5000,
    reason: 'Diwali Festive & Celebration Advance',
    disbursedDate: new Date().toISOString().split('T')[0],
  });

  const { data: adminUsers } = useAdminUsersQuery();

  const fetchLoansData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [loansRes, summaryRes] = await Promise.all([
        loanService.getLoans(),
        loanService.getSummary(),
      ]);

      if (loansRes?.success && Array.isArray(loansRes.data)) {
        setLoans(loansRes.data);
      } else if (loansRes && !loansRes.success) {
        throw new Error(loansRes.message || 'Failed to fetch loans');
      }

      if (summaryRes?.success && summaryRes.data) {
        setSummary(summaryRes.data);
      }
    } catch (err: any) {
      console.error('Failed to fetch loans:', err);
      const msg = err.response?.data?.message || err.message || 'Error loading loans portfolio';
      setError(msg);
      showToast(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLoansData();
  }, []);

  // Update calculated EMI when amount or tenure changes in issue form
  const handleAmountOrTenureChange = (newAmount: number, newTenure: number) => {
    const tenure = Math.max(1, newTenure);
    const calculatedEmi = Math.round(newAmount / tenure);
    setIssueForm((prev) => ({
      ...prev,
      amount: newAmount,
      tenureMonths: tenure,
      monthlyEmi: calculatedEmi,
    }));
  };

  const handleIssueLoanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueForm.employeeId) {
      showToast('Please select an employee');
      return;
    }

    try {
      const res = await loanService.apply({
        employeeId: issueForm.employeeId,
        loanType: issueForm.loanType,
        amount: Number(issueForm.amount),
        tenureMonths: Number(issueForm.tenureMonths),
        monthlyEmi: Number(issueForm.monthlyEmi),
        status: 'active',
        reason: issueForm.reason,
        disbursedDate: issueForm.disbursedDate,
      });

      if (res?.success) {
        showToast(`Loan of ₹${Number(issueForm.amount).toLocaleString('en-IN')} approved & issued successfully`);
        setShowIssueModal(false);
        setIssueForm({
          employeeId: '',
          loanType: 'festival_advance',
          amount: 25000,
          tenureMonths: 5,
          monthlyEmi: 5000,
          reason: 'Diwali Festive & Celebration Advance',
          disbursedDate: new Date().toISOString().split('T')[0],
        });
        await fetchLoansData();
      }
    } catch (err: any) {
      showToast('Failed to issue loan: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleManualRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showRepayModal || repayAmount <= 0) return;

    try {
      const res = await loanService.repay(showRepayModal.id, repayAmount, repayNote);
      if (res?.success) {
        showToast(`Settlement of ₹${repayAmount.toLocaleString('en-IN')} recorded successfully`);
        setShowRepayModal(null);
        setRepayAmount(0);
        setRepayNote('');
        await fetchLoansData();
      }
    } catch (err: any) {
      showToast('Failed to record settlement: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleDeleteLoan = async (loanId: string, empName: string) => {
    if (!window.confirm(`Are you sure you want to cancel and delete this loan record for ${empName}? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await loanService.deleteLoan(loanId);
      if (res?.success) {
        showToast('Loan record cancelled and deleted successfully');
        await fetchLoansData();
      }
    } catch (err: any) {
      showToast('Failed to delete loan: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleOpenInstallments = async (loan: LoanRecord) => {
    setIsLoadingSchedule(true);
    try {
      const res = await loanService.getInstallments(loan.id);
      if (res?.success && res.data) {
        setInstallmentModalData({
          loan,
          installments: res.data.installments || [],
          deferredMonths: res.data.deferredMonths || 0,
          effectiveTotalMonths:
            res.data.effectiveTenureMonths || res.data.effectiveTotalMonths || loan.tenureMonths,
        });
      } else {
        showToast(res?.message || 'Unable to load loan installment schedule');
      }
    } catch (err: any) {
      showToast('Failed to load schedule: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsLoadingSchedule(false);
    }
  };

  const handleUpdateStatus = async (loanId: string, status: 'active' | 'rejected' | 'completed') => {
    try {
      const res = await loanService.updateStatus(loanId, status);
      if (res?.success) {
        showToast(`Loan marked as ${status}`);
        await fetchLoansData();
      }
    } catch (err: any) {
      showToast('Failed to update status: ' + (err.response?.data?.message || err.message));
    }
  };

  // Filtered Loans List
  const filteredLoans = useMemo(() => {
    return loans.filter((l) => {
      const matchesStatus =
        selectedStatus === 'all' || l.status === selectedStatus;
      const matchesType =
        selectedType === 'all' || l.loanType === selectedType;
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        l.employeeName.toLowerCase().includes(q) ||
        l.employeeCode.toLowerCase().includes(q) ||
        (l.reason && l.reason.toLowerCase().includes(q)) ||
        l.department.toLowerCase().includes(q);

      return matchesStatus && matchesType && matchesSearch;
    });
  }, [loans, selectedStatus, selectedType, searchTerm]);

  // Derived Portfolio KPI Metrics - strictly unified single source of truth
  const metrics = useMemo(() => {
    const totalDisbursed = loans.length > 0
      ? loans.reduce((s, l) => s + (l.status !== 'rejected' ? Number(l.amount || 0) : 0), 0)
      : (summary?.totalDisbursed ?? 0);

    const totalRecovered = loans.length > 0
      ? loans.reduce((s, l) => s + Number(l.totalPaid || 0), 0)
      : (summary?.totalRecovered ?? 0);

    const activeBalance = loans.length > 0
      ? loans.reduce((s, l) => s + (l.status === 'active' ? Number(l.balanceAmount || (l.amount - l.totalPaid)) : 0), 0)
      : (summary?.activeBalance ?? 0);

    const activeMonthlyRun = loans.length > 0
      ? loans.reduce((s, l) => s + (l.status === 'active' && Number(l.balanceAmount || (l.amount - l.totalPaid)) > 0 ? Number(l.monthlyEmi || 0) : 0), 0)
      : (summary?.activeMonthlyRun ?? 0);

    const activeLoansCount = loans.length > 0
      ? loans.filter((l) => l.status === 'active' && Number(l.balanceAmount || (l.amount - l.totalPaid)) > 0).length
      : (summary?.activeLoansCount ?? 0);

    const totalLoansCount = loans.length > 0
      ? loans.length
      : (summary?.totalLoansCount ?? (summary ? (summary.activeLoansCount + (summary.completedLoansCount || 0) + (summary.pendingLoansCount || 0)) : activeLoansCount));

    const recoveryRate = totalDisbursed > 0 ? Math.round((totalRecovered / totalDisbursed) * 100) : (loans.length > 0 ? 100 : (summary?.recoveryRate ?? 0));

    return {
      totalDisbursed,
      totalRecovered,
      activeBalance,
      activeMonthlyRun,
      activeLoansCount,
      totalLoansCount,
      recoveryRate,
    };
  }, [loans, summary]);

  // Tab counts that dynamically update with search and loan type filters
  const tabCounts = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const filterFn = (status: string) => {
      return loans.filter((l) => {
        const matchesStatus = status === 'all' || l.status === status;
        const matchesType = selectedType === 'all' || l.loanType === selectedType;
        const matchesSearch =
          !q ||
          l.employeeName.toLowerCase().includes(q) ||
          l.employeeCode.toLowerCase().includes(q) ||
          (l.reason && l.reason.toLowerCase().includes(q)) ||
          l.department.toLowerCase().includes(q);
        return matchesStatus && matchesType && matchesSearch;
      }).length;
    };

    return {
      all: filterFn('all'),
      active: filterFn('active'),
      completed: filterFn('completed'),
      pending: filterFn('pending'),
    };
  }, [loans, selectedType, searchTerm]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-in fade-in duration-200">
      {/* 1. HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold shadow-xs">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                Loans & Advances Management
              </h1>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Staff financial assistance, Diwali advances, monthly payroll EMI deductions, and recovery ledger
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchLoansData}
            isLoading={isLoading}
            className="rounded-xl text-xs"
          >
            Refresh
          </Button>

          {isHRorAdmin && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowIssueModal(true)}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="rounded-xl text-xs bg-purple-600 hover:bg-purple-700 text-white border-0 shadow-sm"
            >
              Issue Loan / Advance
            </Button>
          )}
        </div>
      </div>

      {/* Error state banner with retry button */}
      {error && !isLoading && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 flex items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-300 shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <div>
              <p className="font-bold">Failed to load loans portfolio</p>
              <p className="text-[11px] text-rose-700 dark:text-rose-400/80 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={fetchLoansData}
            className="rounded-xl border-rose-300 text-rose-800 dark:border-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-xs shrink-0"
          >
            Retry
          </Button>
        </div>
      )}

      {/* 2. TOP 4 EXECUTIVE KPI METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Sanctioned */}
        <div className="p-5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/60 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-300">
                Total Sanctioned
              </span>
              <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 tabular-nums tracking-tight">
              ₹{metrics.totalDisbursed.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="pt-3 border-t border-indigo-200/60 dark:border-indigo-800/40 mt-3 flex items-center justify-between text-xs text-indigo-900 dark:text-indigo-300 font-medium">
            <span>All Historical Loans</span>
            <span className="font-bold text-slate-900 dark:text-white">{metrics.totalLoansCount} issued</span>
          </div>
        </div>

        {/* Metric 2: Total Recovered */}
        <div className="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                Total Recovered
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-400 mt-2 tabular-nums tracking-tight">
              ₹{metrics.totalRecovered.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="pt-3 border-t border-emerald-200/60 dark:border-emerald-800/40 mt-3 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-300 font-medium">
            <span>Recovery Rate</span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {metrics.recoveryRate}% collected
            </span>
          </div>
        </div>

        {/* Metric 3: Outstanding Balance */}
        <div className="p-5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                Outstanding Balance
              </span>
              <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <CreditCard className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 tabular-nums tracking-tight">
              ₹{metrics.activeBalance.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="pt-3 border-t border-amber-200/60 dark:border-amber-800/40 mt-3 flex items-center justify-between text-xs text-amber-900 dark:text-amber-300 font-medium">
            <span>Active Exposure</span>
            <span className="font-bold text-slate-900 dark:text-white">{metrics.activeLoansCount} running loans</span>
          </div>
        </div>

        {/* Metric 4: Monthly EMI Recovery Run */}
        <div className="p-5 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/60 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-900 dark:text-purple-300">
                Monthly EMI Run
              </span>
              <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 flex items-center justify-center">
                <Coins className="w-3.5 h-3.5" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-purple-700 dark:text-purple-400 mt-2 tabular-nums tracking-tight">
              ₹{metrics.activeMonthlyRun.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="pt-3 border-t border-purple-200/60 dark:border-purple-800/40 mt-3 flex items-center justify-between text-xs text-purple-900 dark:text-purple-300 font-medium">
            <span>Deduction Pipeline</span>
            <span className="font-bold text-purple-700 dark:text-purple-400">Payroll sync</span>
          </div>
        </div>
      </div>

      {/* 3. CONTROLS, SEARCH & STATUS TABS */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {[
              { id: 'all', label: 'All Records', count: tabCounts.all },
              { id: 'active', label: 'Active', count: tabCounts.active },
              { id: 'completed', label: 'Completed', count: tabCounts.completed },
              { id: 'pending', label: 'Pending', count: tabCounts.pending },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedStatus(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  selectedStatus === tab.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    selectedStatus === tab.id
                      ? 'bg-white/20 text-white dark:bg-black/10 dark:text-slate-900'
                      : 'bg-slate-200/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search & Type Filter */}
          <div className="flex items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search employee, code, reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-700 dark:text-zinc-300 outline-none cursor-pointer"
            >
              <option value="all">All Loan Types</option>
              <option value="festival_advance">Festival / Diwali Advance</option>
              <option value="emergency">Emergency Advance</option>
              <option value="salary_advance">Salary Advance</option>
              <option value="personal">Personal Loan</option>
              <option value="medical">Medical Assistance</option>
            </select>
          </div>
        </div>

        {/* 4. LOANS & ADVANCES MASTER LEDGER TABLE */}
        <div className="pt-3">
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-zinc-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-zinc-950/60 border-b border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 font-semibold text-[11px]">
                <tr>
                  <th className="py-3 px-3.5">Employee</th>
                  <th className="py-3 px-3">Loan Classification</th>
                  <th className="py-3 px-3.5 text-right">Principal</th>
                  <th className="py-3 px-3 text-right">Monthly EMI</th>
                  <th className="py-3 px-3.5">Repayment Progress</th>
                  <th className="py-3 px-3 text-right">Recovered</th>
                  <th className="py-3 px-3 text-right">Balance</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                {filteredLoans.map((l) => {
                  const progressPct = l.amount > 0 ? Math.min(100, Math.round(((l.totalPaid || 0) / l.amount) * 100)) : 100;
                  const isFestival = l.loanType === 'festival_advance';
                  const isEmergency = l.loanType === 'emergency';
                  const isCompleted = l.status === 'completed';
                  const isPending = l.status === 'pending';

                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                      {/* Employee Info */}
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={l.avatar}
                            name={l.employeeName}
                            className="w-8 h-8 rounded-full ring-1 ring-slate-200 dark:ring-zinc-700"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900 dark:text-white leading-tight">{l.employeeName}</p>
                              {l.employeeStatus && l.employeeStatus !== 'active' && (
                                <span className="text-[9px] px-1 py-0.2 rounded font-bold uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  {l.employeeStatus}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 font-mono">
                              #{l.employeeCode} • {l.department}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Loan Classification */}
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold capitalize ${
                            isFestival
                              ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/80'
                              : isEmergency
                              ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200/80'
                              : 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200/80'
                          }`}
                        >
                          {l.loanType.replace(/_/g, ' ')}
                        </span>
                        {l.reason && (
                          <p className="text-[10px] text-slate-400 max-w-[160px] truncate mt-0.5" title={l.reason}>
                            {l.reason}
                          </p>
                        )}
                      </td>

                      {/* Principal Amount */}
                      <td className="py-3 px-3.5 text-right font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
                        ₹{l.amount.toLocaleString('en-IN')}
                      </td>

                      {/* Monthly EMI */}
                      <td className="py-3 px-3 text-right font-bold text-purple-700 dark:text-purple-400 tabular-nums">
                        ₹{l.monthlyEmi.toLocaleString('en-IN')}/mo
                      </td>

                      {/* Repayment Progress */}
                      <td className="py-3 px-3.5 min-w-[140px]">
                        <div className="flex justify-between text-[10px] text-slate-500 font-medium mb-1">
                          <span>
                            {l.paidMonths}/{l.tenureMonths} mos
                            {(l.deferredMonths || 0) > 0 && (
                              <span className="ml-1 text-amber-600 dark:text-amber-400 font-semibold">
                                (+{l.deferredMonths} def)
                              </span>
                            )}
                          </span>
                          <span className="font-bold">{progressPct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isCompleted ? 'bg-blue-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </td>

                      {/* Recovered Amount */}
                      <td className="py-3 px-3 text-right font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        ₹{l.totalPaid.toLocaleString('en-IN')}
                      </td>

                      {/* Outstanding Balance */}
                      <td className="py-3 px-3 text-right font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        ₹{l.balanceAmount.toLocaleString('en-IN')}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            isCompleted
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200'
                              : isPending
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>

                      {/* Action Menu */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenInstallments(l)}
                            disabled={isLoadingSchedule}
                            className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-zinc-800 dark:text-slate-300 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                            title="View month-by-month EMI & deferral schedule"
                          >
                            Schedule
                          </button>

                          {isPending && isHRorAdmin && (
                            <button
                              onClick={() => handleUpdateStatus(l.id, 'active')}
                              className="p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900 transition-colors cursor-pointer"
                              title="Approve Loan"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {l.status === 'active' && isHRorAdmin && (
                            <button
                              onClick={() => {
                                setShowRepayModal(l);
                                setRepayAmount(Math.min(l.monthlyEmi, l.balanceAmount));
                              }}
                              className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 dark:hover:bg-purple-900/60 transition-colors cursor-pointer"
                              title="Record Manual Repayment"
                            >
                              Settle EMI
                            </button>
                          )}

                          {isHRorAdmin && (
                            <button
                              onClick={() => handleDeleteLoan(l.id, l.employeeName)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Cancel / Delete Loan"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {isLoading && (
                  <tr>
                    <td colSpan={9} className="py-12">
                      <SectionLoader
                        minHeight={160}
                        text="Loading employee loans and advances..."
                        subtext="Retrieving principal balances, EMI amortization, and interest ledgers"
                      />
                    </td>
                  </tr>
                )}

                {error && !isLoading && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center mx-auto text-rose-500">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                        Failed to retrieve loans data
                      </h4>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        {error}
                      </p>
                      <Button size="sm" variant="outline" onClick={fetchLoansData} className="rounded-xl text-xs">
                        Retry Loading
                      </Button>
                    </td>
                  </tr>
                )}

                {filteredLoans.length === 0 && !isLoading && !error && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-slate-400">
                        <Coins className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                        No loans matching criteria
                      </h4>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        No active employee loans match your search filters. Click "Issue Loan / Advance" above to add records.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {/* ========================================================= */}
      {/* 5. MODAL: ISSUE NEW LOAN / SALARY ADVANCE                 */}
      {/* ========================================================= */}
      {showIssueModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-slate-200/90 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Issue Employee Loan / Salary Advance
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Sanction company staff financial advance with automated payroll deductions
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowIssueModal(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIssueLoanSubmit} className="space-y-3.5 text-xs">
              {/* Select Employee */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Beneficiary Employee *
                </label>
                <select
                  value={issueForm.employeeId}
                  onChange={(e) => setIssueForm({ ...issueForm, employeeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none cursor-pointer"
                  required
                >
                  <option value="">-- Choose Staff Member --</option>
                  {(adminUsers || []).map((u: any) => (
                    <option key={u.id} value={u.employee?.id || u.id}>
                      {u.name} ({u.employee?.employeeCode || 'N/A'} - {u.employee?.department || 'Operations'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Loan Type */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Loan / Advance Classification
                </label>
                <select
                  value={issueForm.loanType}
                  onChange={(e) => setIssueForm({ ...issueForm, loanType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none cursor-pointer"
                >
                  <option value="festival_advance">Festival / Diwali Advance</option>
                  <option value="salary_advance">Monthly Salary Advance</option>
                  <option value="personal">Personal Staff Loan</option>
                  <option value="emergency">Emergency Financial Assistance</option>
                  <option value="medical">Medical Assistance Fund</option>
                </select>
              </div>

              {/* Principal Amount & Quick Presets */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 dark:text-zinc-300">
                    Principal Amount (₹) *
                  </label>
                  <div className="flex items-center gap-1">
                    {[10000, 25000, 50000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleAmountOrTenureChange(preset, issueForm.tenureMonths)}
                        className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 cursor-pointer"
                      >
                        ₹{(preset / 1000)}k
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min="1000"
                  step="500"
                  value={issueForm.amount}
                  onChange={(e) => handleAmountOrTenureChange(Number(e.target.value), issueForm.tenureMonths)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none font-bold tabular-nums"
                  required
                />
              </div>

              {/* Tenure & Monthly EMI */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Tenure (Months) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="36"
                    value={issueForm.tenureMonths}
                    onChange={(e) => handleAmountOrTenureChange(issueForm.amount, Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                    Monthly EMI Cut (₹)
                  </label>
                  <input
                    type="number"
                    min="100"
                    value={issueForm.monthlyEmi}
                    onChange={(e) => setIssueForm({ ...issueForm, monthlyEmi: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/60 text-xs text-purple-900 dark:text-purple-200 outline-none font-bold tabular-nums"
                    required
                  />
                </div>
              </div>

              {/* Disbursed Date */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Sanction & Disbursal Date
                </label>
                <input
                  type="date"
                  value={issueForm.disbursedDate}
                  onChange={(e) => setIssueForm({ ...issueForm, disbursedDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              {/* Reason / Notes */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Reason / Sanction Notes
                </label>
                <textarea
                  value={issueForm.reason}
                  onChange={(e) => setIssueForm({ ...issueForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none h-16 resize-none"
                  placeholder="e.g. Diwali festive bonus advance sanctioned by Director"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowIssueModal(false)}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="rounded-xl text-xs bg-purple-600 hover:bg-purple-700 text-white"
                >
                  Sanction & Issue Loan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 6. MODAL: MANUAL SETTLEMENT / REPAYMENT                   */}
      {/* ========================================================= */}
      {showRepayModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200/90 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Record Manual Settlement
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Settle EMI or partial loan balance for {showRepayModal.employeeName}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowRepayModal(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleManualRepaySubmit} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800 space-y-1">
                <div className="flex justify-between text-slate-500">
                  <span>Current Outstanding:</span>
                  <strong className="text-slate-900 dark:text-white font-mono">
                    ₹{showRepayModal.balanceAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Scheduled Monthly EMI:</span>
                  <strong className="text-purple-600 dark:text-purple-400 font-mono">
                    ₹{showRepayModal.monthlyEmi.toLocaleString('en-IN')}/mo
                  </strong>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Settlement Amount (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={showRepayModal.balanceAmount}
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white font-bold tabular-nums outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                  Settlement Notes / Transaction Ref
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cash settlement or bank transfer ref"
                  value={repayNote}
                  onChange={(e) => setRepayNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowRepayModal(null)}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="rounded-xl text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Confirm Settlement
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 7. MODAL: INSTALLMENT & DEFERRED TENURE SCHEDULE          */}
      {/* ========================================================= */}
      {installmentModalData && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl p-6 max-w-2xl w-full shadow-2xl border border-slate-200/90 dark:border-zinc-800 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-purple-600" />
                  <span>Installment Schedule — {installmentModalData.loan.employeeName}</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Principal ₹{installmentModalData.loan.amount.toLocaleString('en-IN')} • EMI ₹{installmentModalData.loan.monthlyEmi.toLocaleString('en-IN')}/mo • Tenure {installmentModalData.loan.tenureMonths} mos
                  {installmentModalData.deferredMonths > 0
                    ? ` + ${installmentModalData.deferredMonths} deferred (${installmentModalData.effectiveTotalMonths} effective mos)`
                    : ''}
                </p>
              </div>
              <button
                onClick={() => setInstallmentModalData(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto rounded-xl border border-slate-200 dark:border-zinc-800 flex-1">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-zinc-800/80 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {installmentModalData.installments.map((row: any, idx: number) => {
                    const instNo = row.installmentNumber ?? row.installmentNo ?? idx + 1;
                    const mLabel = row.monthLabel || row.periodLabel || row.periodKey || '—';
                    const statusBadge =
                      row.status === 'recovered'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : row.status === 'deferred'
                        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300'
                        : row.status === 'pending'
                        ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
                        : row.status === 'reversed'
                        ? 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-zinc-800 dark:text-slate-400'
                        : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-zinc-800/60 dark:text-slate-300';
                    const statusLabel =
                      row.label ||
                      (row.status === 'recovered'
                        ? `Recovered in ${mLabel}`
                        : row.status === 'deferred'
                        ? `Deferred (${mLabel} — extended +1 mo)`
                        : row.status === 'pending'
                        ? 'Pending'
                        : row.status === 'reversed'
                        ? 'Reversed'
                        : 'Scheduled');
                    return (
                      <tr key={`${row.periodKey || idx}-${instNo}`}>
                        <td className="py-2 px-3 font-mono text-slate-500">{instNo}</td>
                        <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">
                          {mLabel}
                        </td>
                        <td className="py-2 px-3">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadge}`}>
                            {statusLabel}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          ₹{Number(row.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                          {row.note || row.label || '—'}
                        </td>
                      </tr>
                    );
                  })}
                  {installmentModalData.installments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No installments scheduled yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setInstallmentModalData(null)}
                className="rounded-xl text-xs"
              >
                Close Schedule
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
