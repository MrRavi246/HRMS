import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Receipt,
  Plus,
  FileCheck,
  Clock,
  DollarSign,
  CheckCircle,
  AlertCircle,
  Search,
  Filter,
  Check,
  X,
  Paperclip,
  Printer,
  Download,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { Card } from '../common/Card';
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
    showToast,
  } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [selectedReceipt, setSelectedReceipt] = useState<ExpenseClaim | null>(null);

  const filteredClaims = expenseClaims.filter((exp) => {
    if (!isHRorAdmin) {
      if (exp.submittedBy !== currentUser.name) {
        return false;
      }
    }
    const matchesSearch =
      exp.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exp.submittedBy.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'all' || exp.category === filterCategory;
    const matchesStatus = filterStatus === 'all' || exp.status === filterStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const myTotalClaims = filteredClaims.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const myPendingClaims = filteredClaims.filter(c => c.status === 'pending').reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  const myPaidClaims = filteredClaims.filter(c => c.status === 'paid' || c.status === 'approved').reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  // HR Organization metrics (Dynamic)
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
      {/* Expense KPI Stats */}
      {isHRorAdmin ? (
        /* HR / Admin View */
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
            subtitle={`${pendingClaimsList.length} claims in queue`}
            icon={Clock}
            accentColor="amber"
          />
          <MetricCard
            title="Reimbursed to Employees"
            value={`₹${reimbursedTotal.toLocaleString('en-IN')}`}
            subtitle="Settled directly in payroll"
            icon={FileCheck}
            accentColor="purple"
          />
          <MetricCard
            title="Top Expense Category"
            value={topCategory}
            subtitle={`${topCatPercent}% of company claims`}
            icon={DollarSign}
            accentColor="blue"
          />
        </div>
      ) : (
        /* Employee Personal Expense Stats */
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

      {/* Expense Vouchers Table */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {isHRorAdmin ? 'Company-Wide Expense Claims & Reimbursables' : 'My Expense Reimbursement Claims'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isHRorAdmin
                ? 'Review business expenses, tax receipts, and authorize employee payouts'
                : `Showing expense vouchers submitted by ${currentUser.name}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search claim..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white pl-8 pr-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] focus:bg-white dark:focus:bg-[var(--surface-1)] focus:border-slate-400 dark:focus:border-slate-500 outline-none transition-colors"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 outline-none font-medium cursor-pointer"
            >
              <option value="all">All Categories</option>
              <option value="Travel">Travel</option>
              <option value="Food">Food</option>
              <option value="Hotel">Hotel</option>
              <option value="Internet">Internet</option>
              <option value="Office">Office</option>
            </select>

            <Button
              size="sm"
              variant="primary"
              onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs rounded-xl font-semibold cursor-pointer"
            >
              Submit Expense Claim
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                <th className="pb-3 pl-2">Claim Title</th>
                {isHRorAdmin && <th className="pb-3">Submitted By</th>}
                <th className="pb-3">Category</th>
                <th className="pb-3">Date</th>
                <th className="pb-3">Receipt Document</th>
                <th className="pb-3">Claim Amount</th>
                <th className="pb-3">Status</th>
                {isHRorAdmin && <th className="pb-3 text-right pr-2">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]/60">
              {filteredClaims.map((claim) => (
                <tr key={claim.id} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/60 transition-colors">
                  <td className="py-3.5 pl-2 font-semibold text-slate-900 dark:text-white">{claim.title}</td>
                  {isHRorAdmin && (
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <img src={claim.avatar} alt={claim.submittedBy} className="w-6 h-6 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[var(--color-border)]" />
                        <span className="font-medium text-slate-700 dark:text-slate-300">{claim.submittedBy}</span>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5">
                    <span className="text-[11px] font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)]">
                      {claim.category}
                    </span>
                  </td>
                  <td className="py-3.5 font-mono text-slate-500 dark:text-slate-400 tabular-nums">{claim.date}</td>
                  <td className="py-3.5">
                    {claim.receiptUrl ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(claim)}
                          className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shrink-0 cursor-pointer bg-white dark:bg-[var(--surface-2)] relative group/th shadow-2xs"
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
                            <Eye className="w-3.5 h-3.5" />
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
                  <td className="py-3.5 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    ₹{claim.amount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5">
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
                    <td className="py-3.5 text-right pr-2">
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
                          {claim.status === 'rejected' ? 'Declined ✕' : 'Settled ✓'}
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {filteredClaims.length === 0 && (
            <div className="text-center py-10 text-slate-400 dark:text-slate-500 text-xs">
              <Receipt className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              No expense claims found.
            </div>
          )}
        </div>
      </Card>

      {/* Uploaded Expense Proof & Tax Invoice Modal */}
      <ExpenseProofModal
        isOpen={!!selectedReceipt}
        claim={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  );
};
