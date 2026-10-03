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
import { getBackendMediaUrl } from '../../services/api';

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
            <h3 className="text-base font-extrabold text-primaryText">
              {isHRorAdmin ? 'Company-Wide Expense Claims & Reimbursables' : 'My Expense Reimbursement Claims'}
            </h3>
            <p className="text-xs text-secondaryText mt-0.5">
              {isHRorAdmin
                ? 'Review business expenses, tax receipts, and authorize employee payouts'
                : `Showing expense vouchers submitted by ${currentUser.name}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search claim..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
              />
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none focus:bg-white font-medium cursor-pointer"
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
              className="text-xs cursor-pointer"
            >
              Submit Expense Claim
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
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
            <tbody className="divide-y divide-slate-100">
              {filteredClaims.map((claim) => (
                <tr key={claim.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-2 font-bold text-primaryText">{claim.title}</td>
                  {isHRorAdmin && (
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <img src={claim.avatar} alt={claim.submittedBy} className="w-6 h-6 rounded-full object-cover ring-1 ring-white" />
                        <span className="font-semibold text-slate-700">{claim.submittedBy}</span>
                      </div>
                    </td>
                  )}
                  <td className="py-3.5">
                    <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                      {claim.category}
                    </span>
                  </td>
                  <td className="py-3.5 font-mono text-secondaryText">{claim.date}</td>
                  <td className="py-3.5">
                    {claim.receiptUrl ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(claim)}
                          className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer bg-white relative group/th shadow-2xs"
                          title="Click to view attached proof"
                        >
                          <img
                            src={getBackendMediaUrl(claim.receiptUrl)}
                            alt="Proof thumbnail"
                            className="w-full h-full object-cover group-hover/th:scale-110 transition-transform"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center text-slate-400 -z-10">
                            <Receipt className="w-4 h-4" />
                          </div>
                          <div className="absolute inset-0 bg-black/25 opacity-0 group-hover/th:opacity-100 flex items-center justify-center text-white transition-opacity">
                            <Eye className="w-3.5 h-3.5" />
                          </div>
                        </button>
                        <button
                          onClick={() => setSelectedReceipt(claim)}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 px-2.5 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>View Proof</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">No proof attached</span>
                    )}
                  </td>
                  <td className="py-3.5 font-mono font-black text-[#111318]">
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
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] border border-emerald-200 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                            title="Approve expense reimbursement"
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => rejectExpenseClaim(claim.id)}
                            className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                            title="Decline expense voucher"
                          >
                            <X className="w-3 h-3" />
                            <span>Decline</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-semibold">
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
            <div className="text-center py-10 text-slate-400 text-xs">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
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
