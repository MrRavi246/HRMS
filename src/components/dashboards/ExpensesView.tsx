import React, { useState, useMemo, useCallback } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Receipt,
  Plus,
  FileCheck,
  Clock,
  DollarSign,
  Search,
  Check,
  X,
  Paperclip,
  Eye,
  List,
  Grid,
  Filter,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { ExpenseClaim } from '../../types/hrms';
import { ExpenseProofModal } from '../modals/ExpenseProofModal';

export const ExpensesView: React.FC = () => {
  const {
    expenseClaims,
    approveExpenseClaim,
    rejectExpenseClaim,
    setModalState,
    activeRole,
    currentUser,
    dashboardViewMode,
    showToast,
  } = useHRMS();
  const isHRorAdmin = (activeRole === 'super_admin' || activeRole === 'hr_manager' || activeRole === 'department_manager') && dashboardViewMode !== 'ess';
  const [layoutMode, setLayoutMode] = useState<'table' | 'card'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedReceipt, setSelectedReceipt] = useState<ExpenseClaim | null>(null);

  const isMyClaim = useCallback(
    (exp: ExpenseClaim) => {
      const uName = (currentUser.name || '').toLowerCase().trim();
      const uCode = (currentUser.employeeCode || '').toLowerCase().trim();
      const uId = (currentUser.id || '').toLowerCase().trim();
      const sBy = (exp.submittedBy || '').toLowerCase().trim();
      const eCode = ((exp as any).employeeCode || '').toLowerCase().trim();
      const eId = ((exp as any).employeeId || '').toLowerCase().trim();

      return Boolean(
        (uName && (sBy === uName || sBy.includes(uName))) ||
        (uCode && (sBy.includes(uCode) || eCode === uCode || eId === uCode)) ||
        (uId && (eId === uId || sBy === uId))
      );
    },
    [currentUser]
  );

  const baseClaims = useMemo(() => {
    return isHRorAdmin ? expenseClaims : expenseClaims.filter(isMyClaim);
  }, [isHRorAdmin, expenseClaims, isMyClaim]);

  const filteredClaims = useMemo(() => {
    return baseClaims.filter((exp) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        exp.title.toLowerCase().includes(q) ||
        exp.submittedBy.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q);
      const matchesCategory = filterCategory === 'all' || exp.category === filterCategory;
      const matchesStatus = filterStatus === 'all' || exp.status === filterStatus;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [baseClaims, searchTerm, filterCategory, filterStatus]);

  const myTotalClaims = baseClaims.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const myPendingClaimsList = baseClaims.filter((c) => c.status === 'pending');
  const myPendingClaims = myPendingClaimsList.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const myPaidClaims = baseClaims
    .filter((c) => c.status === 'paid' || c.status === 'approved')
    .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  const totalAllAmount = expenseClaims.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const pendingClaimsList = expenseClaims.filter((c) => c.status === 'pending');
  const pendingClaimsTotal = pendingClaimsList.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const reimbursedTotal = expenseClaims.filter((c) => c.status === 'paid' || c.status === 'approved').reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  const categoryTotals: Record<string, number> = {};
  expenseClaims.forEach((c) => {
    categoryTotals[c.category] = (categoryTotals[c.category] || 0) + (Number(c.amount) || 0);
  });
  let topCategory = 'Travel';
  let maxCatAmount = 0;
  Object.entries(categoryTotals).forEach(([cat, amt]) => {
    if (amt > maxCatAmount) {
      maxCatAmount = amt;
      topCategory = cat;
    }
  });
  const topCatPercent = totalAllAmount > 0 ? Math.round((maxCatAmount / totalAllAmount) * 100) : 0;
  const currentMonthName = new Date().toLocaleString('en-US', { month: 'long' });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Top Level Mode Switcher (Inspired by TasksView) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[var(--surface-1)] p-2 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              filterStatus === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{isHRorAdmin ? 'All Expense Claims' : 'My Expense Claims'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
              {isHRorAdmin ? expenseClaims.length : baseClaims.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus('pending')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              filterStatus === 'pending'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>Pending Approvals</span>
            {(isHRorAdmin ? pendingClaimsList.length : myPendingClaimsList.length) > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-mono font-bold tabular-nums">
                {isHRorAdmin ? pendingClaimsList.length : myPendingClaimsList.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus('paid')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              filterStatus === 'paid'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Settled / Paid</span>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus('rejected')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              filterStatus === 'rejected'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <XCircle className="w-3.5 h-3.5 text-rose-500" />
            <span>Declined</span>
          </button>
        </div>

        <Button
          size="sm"
          variant="primary"
          onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
          icon={<Plus className="w-3.5 h-3.5" />}
          className="text-xs font-semibold rounded-xl"
        >
          Submit Claim
        </Button>
      </div>

      {/* 2. Executive KPI Cards */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title={`Total Claims (${currentMonthName})`}
            value={`₹${totalAllAmount.toLocaleString('en-IN')}`}
            subtitle={`Across ${expenseClaims.length} employee submissions`}
            icon={Receipt}
            accentColor="brand"
          />
          <MetricCard
            title="Pending HR Approvals"
            value={`₹${pendingClaimsTotal.toLocaleString('en-IN')}`}
            subtitle={`${pendingClaimsList.length} claims in approval queue`}
            icon={Clock}
            accentColor="amber"
          />
          <MetricCard
            title="Reimbursed to Staff"
            value={`₹${reimbursedTotal.toLocaleString('en-IN')}`}
            subtitle="Settled directly in payroll"
            icon={FileCheck}
            accentColor="purple"
          />
          <MetricCard
            title="Top Expense Category"
            value={topCategory}
            subtitle={`${topCatPercent}% of total company claims`}
            icon={DollarSign}
            accentColor="blue"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="My Total Claims"
            value={`₹${myTotalClaims.toLocaleString('en-IN')}`}
            subtitle="Current cycle submissions"
            icon={Receipt}
            accentColor="brand"
          />
          <MetricCard
            title="Pending Reimbursements"
            value={`₹${myPendingClaims.toLocaleString('en-IN')}`}
            subtitle="Awaiting manager signoff"
            icon={Clock}
            accentColor="amber"
          />
          <MetricCard
            title="Approved & Reimbursed"
            value={`₹${myPaidClaims.toLocaleString('en-IN')}`}
            subtitle="Credited in payroll"
            icon={FileCheck}
            accentColor="purple"
          />
          <MetricCard
            title="Claim Currency"
            value="INR (₹)"
            subtitle="Statutory GST bills verified"
            icon={DollarSign}
            accentColor="blue"
          />
        </div>
      )}

      {/* 3. Main Expense Vouchers Card */}
      <Card>
        {/* Card Header & Controls */}
        <div className="space-y-4 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isHRorAdmin ? 'Company-Wide Expense Claims & Reimbursements' : 'My Expense Claims'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isHRorAdmin
                  ? 'Review business expenses, tax invoices, and authorize employee reimbursements'
                  : `Showing expense vouchers submitted by ${currentUser.name}`}
              </p>
            </div>

            {/* Layout Mode Toggles (Table vs Card view, matching TasksView) */}
            <div className="flex items-center gap-2">
              <div className="flex items-center p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setLayoutMode('table')}
                  title="Table View"
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    layoutMode === 'table'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('card')}
                  title="Card View"
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    layoutMode === 'card'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Filter Bar (Matching TasksView 4-column filter row) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
            {/* Search */}
            <div className="lg:col-span-3 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search claim title, submitter, or category..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Filter */}
            <div className="lg:col-span-2">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                <option value="Travel">Travel</option>
                <option value="Food">Food</option>
                <option value="Hotel">Hotel</option>
                <option value="Internet">Internet</option>
                <option value="Office">Office</option>
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="paid">Paid</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
        </div>

        {/* 4. Layout Display: Table vs Card Grid */}
        {layoutMode === 'table' ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200/80 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Claim Title</th>
                  {isHRorAdmin && <th className="py-3 px-4">Submitted By</th>}
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Proof Attachment</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  {isHRorAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {filteredClaims.map((claim) => (
                  <tr key={claim.id} className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">{claim.title}</td>
                    {isHRorAdmin && (
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Avatar src={claim.avatar} name={claim.submittedBy} className="w-6 h-6 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)]" />
                          <span className="font-medium text-slate-700 dark:text-slate-300">{claim.submittedBy}</span>
                        </div>
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      <span className="text-[11px] font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                        {claim.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">{claim.date}</td>
                    <td className="py-3.5 px-4">
                      {claim.receiptUrl ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedReceipt(claim)}
                            className="w-8 h-8 rounded-xl overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shrink-0 cursor-pointer bg-white dark:bg-[var(--surface-2)] relative group/th shadow-2xs"
                            title="Click to view attached proof"
                          >
                            <img
                              src={claim.receiptUrl}
                              alt="Proof thumbnail"
                              className="w-full h-full object-cover group-hover/th:scale-110 transition-transform"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                            <div className="absolute inset-0 bg-black/25 opacity-0 group-hover/th:opacity-100 flex items-center justify-center text-white transition-opacity">
                              <Eye className="w-3 h-3" />
                            </div>
                          </button>
                          <button
                            onClick={() => setSelectedReceipt(claim)}
                            className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/60 dark:border-emerald-800/60 px-2.5 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>View Proof</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 italic">No proof attached</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      ₹{claim.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          claim.status === 'paid'
                            ? 'success'
                            : claim.status === 'approved'
                            ? 'purple'
                            : claim.status === 'pending'
                            ? 'warning'
                            : 'error'
                        }
                        dot
                      >
                        {claim.status.toUpperCase()}
                      </Badge>
                    </td>
                    {isHRorAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        {claim.status === 'pending' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => approveExpenseClaim(claim.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-medium text-[11px] border border-emerald-200/60 dark:border-emerald-800/60 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                              title="Approve expense reimbursement"
                            >
                              <Check className="w-3 h-3" />
                              <span>Approve</span>
                            </button>
                            <button
                              onClick={() => rejectExpenseClaim(claim.id)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-medium text-[11px] border border-rose-200/60 dark:border-rose-900/60 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Decline expense voucher"
                            >
                              <X className="w-3 h-3" />
                              <span>Decline</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                            {claim.status === 'rejected' ? 'Declined' : 'Settled'}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredClaims.length === 0 && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] mx-auto flex items-center justify-center text-slate-400">
                  <Receipt className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No expense claims found</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">Try adjusting your search or filter criteria.</p>
              </div>
            )}
          </div>
        ) : (
          /* Card View (Inspired by TasksView Card layout) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredClaims.map((claim) => (
              <div
                key={claim.id}
                className="bg-white dark:bg-[var(--surface-2)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] p-4 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 transition-all space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        {claim.category}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight mt-0.5">
                        {claim.title}
                      </h4>
                    </div>
                    <Badge
                      variant={
                        claim.status === 'paid'
                          ? 'success'
                          : claim.status === 'approved'
                          ? 'purple'
                          : claim.status === 'pending'
                          ? 'warning'
                          : 'error'
                      }
                      dot
                    >
                      {claim.status.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-1)] border border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Voucher Amount</span>
                      <span className="text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                        ₹{claim.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{claim.date}</span>
                  </div>

                  {isHRorAdmin && (
                    <div className="flex items-center gap-2 pt-1">
                      <Avatar src={claim.avatar} name={claim.submittedBy} className="w-5 h-5 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)]" />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{claim.submittedBy}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[var(--color-border)]">
                  {claim.receiptUrl ? (
                    <button
                      type="button"
                      onClick={() => setSelectedReceipt(claim)}
                      className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>View Receipt Proof</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">No receipt</span>
                  )}

                  {isHRorAdmin && claim.status === 'pending' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => approveExpenseClaim(claim.id)}
                        className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200/60 dark:border-emerald-800/60 flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        onClick={() => rejectExpenseClaim(claim.id)}
                        className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold border border-rose-200/60 dark:border-rose-900/60 flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {filteredClaims.length === 0 && (
              <div className="col-span-full py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] mx-auto flex items-center justify-center text-slate-400">
                  <Receipt className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No expense claims found</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">Try adjusting your search or filter criteria.</p>
              </div>
            )}
          </div>
        )}
      </Card>

      <ExpenseProofModal
        isOpen={!!selectedReceipt}
        claim={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
