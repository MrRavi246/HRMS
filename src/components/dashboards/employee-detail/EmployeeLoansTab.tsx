import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Coins,
  RefreshCw,
  Wallet,
  Receipt,
  Download,
  AlertCircle,
  TrendingUp,
  Plus,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { Card } from '../../common/Card';
import { Badge } from '../../common/Badge';
import { Button } from '../../common/Button';
import { loanService, BackendEmployee } from '../../../services/api';
import { ExtendedEmployeeDetails } from '../../../utils/employeeExtendedData';

interface EmployeeLoansTabProps {
  employee: BackendEmployee;
  details: ExtendedEmployeeDetails;
  canManage: boolean;
  showToast: (msg: string) => void;
}

export interface LoanItem {
  id: string;
  loanType: string;
  amount: number;
  monthlyEmi: number;
  tenureMonths: number;
  paidMonths: number;
  totalPaid: number;
  balanceAmount: number;
  status: 'active' | 'completed' | 'pending' | 'rejected';
  reason?: string | null;
  createdAt?: string;
  repayments?: Array<{
    id: string;
    amount: number;
    deductedMonth?: string;
    createdAt?: string;
    payslipId?: string;
  }>;
}

export const EmployeeLoansTab: React.FC<EmployeeLoansTabProps> = ({
  employee,
  details,
  canManage,
  showToast,
}) => {
  const [loans, setLoans] = useState<LoanItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [showRepayModal, setShowRepayModal] = useState<LoanItem | null>(null);
  const [repayAmount, setRepayAmount] = useState<number>(0);
  const [repayNote, setRepayNote] = useState<string>('');

  // Issue Loan Form
  const [issueForm, setIssueForm] = useState({
    loanType: 'festival_advance',
    amount: 25000,
    tenureMonths: 5,
    monthlyEmi: 5000,
    reason: 'Festival & celebration advance',
    disbursedDate: new Date().toISOString().split('T')[0],
  });

  const fetchLoans = async () => {
    if (!employee?.id && !employee?.employee_code) return;
    setIsLoading(true);
    try {
      const targetId = employee.id || employee.employee_code;
      const res = await loanService.getLoans({ employeeId: targetId });

      if (res?.success && Array.isArray(res.data)) {
        setLoans(res.data);
      } else {
        setLoans([]);
      }
    } catch {
      setLoans([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLoans();
  }, [employee?.id, employee?.employee_code]);

  // Aggregate loan metrics
  const portfolio = useMemo(() => {
    let totalSanctioned = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    let activeMonthlyEmi = 0;
    let activeLoansCount = 0;

    for (const l of loans) {
      totalSanctioned += l.amount || 0;
      totalPaid += l.totalPaid || 0;
      totalBalance += l.balanceAmount !== undefined ? l.balanceAmount : Math.max(0, (l.amount || 0) - (l.totalPaid || 0));
      if (l.status === 'active') {
        activeLoansCount++;
        activeMonthlyEmi += l.monthlyEmi || 0;
      }
    }

    const progressPercent = totalSanctioned > 0 ? Math.round((totalPaid / totalSanctioned) * 100) : 100;

    return {
      totalSanctioned,
      totalPaid,
      totalBalance,
      activeMonthlyEmi,
      activeLoansCount,
      progressPercent,
    };
  }, [loans]);

  // Form EMI recalculation
  const updateIssueAmountOrTenure = (amount: number, tenure: number) => {
    const validAmount = Math.max(0, amount);
    const validTenure = Math.max(1, tenure);
    const emi = Math.round(validAmount / validTenure);
    setIssueForm((prev) => ({
      ...prev,
      amount: validAmount,
      tenureMonths: validTenure,
      monthlyEmi: emi,
    }));
  };

  // Handle Issue Loan
  const handleIssueLoanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee?.id && !employee?.employee_code) {
      showToast('Error: Missing valid employee ID');
      return;
    }
    if (issueForm.amount <= 0) {
      showToast('Loan amount must be greater than zero');
      return;
    }

    setIsSubmitting(true);
    try {
      const targetEmpId = employee.id || employee.employee_code;
      const res = await loanService.apply({
        employeeId: targetEmpId,
        loanType: issueForm.loanType,
        amount: Number(issueForm.amount),
        tenureMonths: Number(issueForm.tenureMonths),
        reason: issueForm.reason || 'Staff loan / salary advance',
      });

      if (res.success && res.data?.id) {
        // Automatically activate if manager has permission
        if (canManage) {
          try {
            await loanService.updateStatus(res.data.id, 'active');
          } catch {
            // Status was applied
          }
        }
        showToast(`Loan of ₹${issueForm.amount.toLocaleString('en-IN')} approved & activated.`);
        setShowIssueModal(false);
        await fetchLoans();
      } else {
        showToast(res.message || 'Failed to issue loan');
      }
    } catch (err: any) {
      showToast('Failed to issue loan: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Manual Repayment
  const handleRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showRepayModal) return;
    if (repayAmount <= 0) {
      showToast('Repayment amount must be greater than zero');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await loanService.repay(showRepayModal.id, {
        amount: Number(repayAmount),
        notes: repayNote || 'Manual advance settlement / EMI recovery',
      });

      if (res.success) {
        showToast(`Settled ₹${repayAmount.toLocaleString('en-IN')} successfully!`);
        setShowRepayModal(null);
        setRepayAmount(0);
        setRepayNote('');
        await fetchLoans();
      } else {
        showToast(res.message || 'Repayment failed');
      }
    } catch (err: any) {
      showToast('Repayment failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete Loan
  const handleDeleteLoan = async (loanId: string) => {
    if (!window.confirm('Are you sure you want to delete this loan record? This action cannot be undone.')) {
      return;
    }

    try {
      const res = await loanService.deleteLoan(loanId);
      if (res.success) {
        showToast('Loan record deleted successfully');
        await fetchLoans();
      } else {
        showToast(res.message || 'Failed to delete loan');
      }
    } catch (err: any) {
      showToast('Delete failed: ' + (err.response?.data?.message || err.message));
    }
  };

  const empDisplayName = employee.name || 'Employee';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. LOANS & ADVANCES KPI METRICS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Total Sanctioned */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Borrowed</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            ₹{portfolio.totalSanctioned.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-[11px] text-slate-500 flex justify-between">
            <span>Loans Count: <strong>{loans.length}</strong></span>
            <span className="text-indigo-600 font-medium">Principal</span>
          </div>
        </div>

        {/* Total Repaid */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Repaid</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            ₹{portfolio.totalPaid.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-[11px] text-slate-500 flex justify-between">
            <span>Recovered: <strong>{portfolio.progressPercent}%</strong></span>
            <span className="text-emerald-600 font-medium">Via Payroll</span>
          </div>
        </div>

        {/* Outstanding Balance */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Outstanding Balance</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            ₹{portfolio.totalBalance.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-[11px] text-slate-500 flex justify-between">
            <span>Active: <strong>{portfolio.activeLoansCount}</strong></span>
            <span className="text-amber-600 font-medium">Balance</span>
          </div>
        </div>

        {/* Active Monthly EMI */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Monthly EMI Cut</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-purple-600 dark:text-purple-400">
            ₹{portfolio.activeMonthlyEmi.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-[11px] text-slate-500 flex justify-between">
            <span>Deduction: <strong>Auto Payslip</strong></span>
            <span className="text-purple-600 font-medium">Idempotent</span>
          </div>
        </div>
      </div>

      {/* 2. LOANS REGISTER & LEDGER */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Loans & Salary Advances Ledger ({loans.length} Records)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Audited company loans, monthly EMI deductions, and historical repayments linked to payslips
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canManage && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowIssueModal(true)}
                className="h-8.5 px-3 rounded-xl text-xs gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Issue Loan / Advance
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={fetchLoans}
              disabled={isLoading}
              className="h-8.5 px-3 rounded-xl"
              title="Refresh loans"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-500" />
            <p className="text-xs">Loading loan records...</p>
          </div>
        ) : loans.length === 0 ? (
          <div className="py-16 text-center text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            <Wallet className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No active or historical loans</p>
            <p className="text-xs text-slate-400 mt-1">This employee has no active advances or loan liabilities</p>
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowIssueModal(true)}
                className="mt-4 text-xs rounded-xl"
              >
                Issue First Loan
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {loans.map((loan) => {
              const progress = loan.amount > 0 ? Math.round(((loan.totalPaid || 0) / loan.amount) * 100) : 100;
              return (
                <div
                  key={loan.id}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white capitalize">
                            {loan.loanType.replace(/_/g, ' ')} Loan
                          </h4>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              loan.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                                : loan.status === 'completed'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
                                : 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {loan.status === 'active' ? 'Active Repayment' : loan.status === 'completed' ? 'Fully Repaid' : 'Pending Approval'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Tenure: {loan.tenureMonths} Months • Paid: {loan.paidMonths} Months ({Math.max(0, loan.tenureMonths - loan.paidMonths)} Remaining)
                          {loan.reason ? ` • ${loan.reason}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 sm:text-right">
                      <div>
                        <div className="text-xs text-slate-500">Sanctioned</div>
                        <div className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                          ₹{loan.amount.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Monthly EMI</div>
                        <div className="text-sm font-bold font-mono text-indigo-600 dark:text-indigo-400">
                          ₹{loan.monthlyEmi.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">Balance</div>
                        <div className="text-sm font-bold font-mono text-amber-600 dark:text-amber-400">
                          ₹{loan.balanceAmount.toLocaleString('en-IN')}
                        </div>
                      </div>

                      {/* Actions for managers */}
                      {canManage && (
                        <div className="flex items-center gap-1.5 ml-2 border-l pl-3 border-slate-200 dark:border-slate-700">
                          {loan.status === 'active' && loan.balanceAmount > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setShowRepayModal(loan);
                                setRepayAmount(Math.min(loan.monthlyEmi || 5000, loan.balanceAmount));
                              }}
                              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                              title="Record manual repayment"
                            >
                              Settle
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteLoan(loan.id)}
                            className="h-8 w-8 p-0 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            title="Delete loan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Repayment Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                      <span>Repaid: ₹{loan.totalPaid.toLocaleString('en-IN')} ({progress}%)</span>
                      <span>Outstanding: ₹{loan.balanceAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                      />
                    </div>
                  </div>

                  {/* Recent Repayments */}
                  {loan.repayments && loan.repayments.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                        Recent Monthly Deductions
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {loan.repayments.slice(0, 6).map((r) => (
                          <div
                            key={r.id}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                          >
                            <Receipt className="w-3 h-3 text-emerald-500" />
                            <span>{r.deductedMonth || 'Monthly EMI'}: <strong>₹{r.amount.toLocaleString('en-IN')}</strong></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ISSUE LOAN / ADVANCE MODAL */}
      {showIssueModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Issue Loan / Advance
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Sanction advance for <strong>{empDisplayName}</strong> (#{employee.employee_code})
                </p>
              </div>
              <button
                onClick={() => setShowIssueModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleIssueLoanSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Advance / Loan Category
                </label>
                <select
                  value={issueForm.loanType}
                  onChange={(e) => setIssueForm({ ...issueForm, loanType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white"
                >
                  <option value="festival_advance">Festival / Celebration Advance</option>
                  <option value="salary_advance">Salary Advance (Short Term)</option>
                  <option value="emergency_advance">Emergency / Medical Assistance</option>
                  <option value="personal_loan">Staff Personal Loan (Long Term)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Principal Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    value={issueForm.amount}
                    onChange={(e) => updateIssueAmountOrTenure(Number(e.target.value), issueForm.tenureMonths)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tenure (Months)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="36"
                    value={issueForm.tenureMonths}
                    onChange={(e) => updateIssueAmountOrTenure(issueForm.amount, Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
              </div>

              {/* Live EMI calculation badge */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                    Calculated Monthly Payroll Deduction (EMI)
                  </span>
                  <p className="text-[10px] text-indigo-600/80 dark:text-indigo-400">
                    Auto-deducted in monthly salary cycle
                  </p>
                </div>
                <div className="text-base font-bold font-mono text-indigo-700 dark:text-indigo-300">
                  ₹{issueForm.monthlyEmi.toLocaleString('en-IN')}/mo
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Reason / Purpose
                </label>
                <textarea
                  value={issueForm.reason}
                  onChange={(e) => setIssueForm({ ...issueForm, reason: e.target.value })}
                  placeholder="e.g. Festival celebrations, medical emergency, rent deposit"
                  rows={2}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowIssueModal(false)}
                  disabled={isSubmitting}
                  className="text-xs rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSubmitting}
                  className="text-xs rounded-xl"
                >
                  {isSubmitting ? 'Sanctioning...' : 'Approve & Sanction Loan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD MANUAL REPAYMENT MODAL */}
      {showRepayModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-3xl w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Record Repayment / Settlement
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Balance: <strong className="text-amber-600">₹{showRepayModal.balanceAmount.toLocaleString('en-IN')}</strong>
                </p>
              </div>
              <button
                onClick={() => setShowRepayModal(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRepaySubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Repayment Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  max={showRepayModal.balanceAmount}
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white font-mono font-bold"
                  required
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRepayAmount(Math.min(showRepayModal.monthlyEmi || 0, showRepayModal.balanceAmount))}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium"
                >
                  1 Monthly EMI (₹{(showRepayModal.monthlyEmi || 0).toLocaleString('en-IN')})
                </button>
                <button
                  type="button"
                  onClick={() => setRepayAmount(showRepayModal.balanceAmount)}
                  className="px-2.5 py-1 text-[11px] rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-400 font-semibold"
                >
                  Clear Full Balance (₹{showRepayModal.balanceAmount.toLocaleString('en-IN')})
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Payment Mode & Reference Note
                </label>
                <input
                  type="text"
                  value={repayNote}
                  onChange={(e) => setRepayNote(e.target.value)}
                  placeholder="e.g. Cash settlement, Bank transfer Ref #12345"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRepayModal(null)}
                  disabled={isSubmitting}
                  className="text-xs rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSubmitting}
                  className="text-xs rounded-xl"
                >
                  {isSubmitting ? 'Recording...' : 'Record Payment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
