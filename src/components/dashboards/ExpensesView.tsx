import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Receipt,
  Plus,
  FileCheck,
  Clock,
  DollarSign,
  CheckCircle,
  Search,
  Filter,
  Check,
  X,
  Paperclip,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const ExpensesView: React.FC = () => {
  const { expenseClaims, approveExpenseClaim, setModalState, activeRole, currentUser, showToast } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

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

  const myTotalClaims = filteredClaims.reduce((sum, c) => sum + c.amount, 0);
  const myPendingClaims = filteredClaims.filter(c => c.status === 'pending').reduce((sum, c) => sum + c.amount, 0);
  const myPaidClaims = filteredClaims.filter(c => c.status === 'paid' || c.status === 'approved').reduce((sum, c) => sum + c.amount, 0);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* Expense KPI Stats */}
      {isHRorAdmin ? (
        /* HR / Admin View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Total Claims (August)"
            value="₹84,200"
            subtitle="Across 34 employee submissions"
            icon={Receipt}
            accentColor="brand"
          />
          <MetricCard
            title="Pending HR Approvals"
            value="₹14,589"
            subtitle="6 claims in queue"
            icon={Clock}
            accentColor="amber"
          />
          <MetricCard
            title="Reimbursed to Employees"
            value="₹69,611"
            subtitle="Settled directly in payroll"
            icon={FileCheck}
            accentColor="purple"
          />
          <MetricCard
            title="Top Expense Category"
            value="Travel & Client"
            subtitle="48% of company claims"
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
              className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none focus:bg-white"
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
              className="text-xs"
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
                        <img src={claim.avatar} alt={claim.submittedBy} className="w-6 h-6 rounded-full object-cover" />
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
                    <button
                      onClick={() => showToast(`Opening tax invoice for ${claim.title}`)}
                      className="text-xs font-semibold text-[#65A30D] hover:underline flex items-center gap-1"
                    >
                      <Paperclip className="w-3.5 h-3.5" /> View Receipt
                    </button>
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
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] border border-emerald-200 transition-colors"
                          >
                            Approve
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-semibold">Settled ✓</span>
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
    </div>
  );
};
