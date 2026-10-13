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
  status: 'active' | 'completed' | 'pending';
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
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Loans & Salary Advances Ledger ({loans.length} Records)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Audited company loans, monthly EMI deductions, and historical repayments linked to payslips
            </p>
          </div>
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
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {loan.status === 'active' ? 'Active Repayment' : 'Fully Repaid'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Tenure: {loan.tenureMonths} Months • Paid: {loan.paidMonths} Months ({loan.tenureMonths - loan.paidMonths} Remaining)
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
    </div>
  );
};
