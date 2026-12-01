export interface ReconcileLoanInput {
    tx: any;
    loan: {
        id: string;
        employeeId: string;
        amount: number;
        monthlyEmi: number;
        paidMonths: number;
        deferredMonths?: number | null;
        totalPaid: number;
        balanceAmount: number;
        status: string;
    };
    payslipId: string;
    periodKey: string;
    formattedMonth: string;
    desiredAction: 'recover' | 'defer' | 'skip_zero_earned';
    desiredAmount: number;
}
export interface ReconcileLoanOutcome {
    action: 'unchanged' | 'created_recovery' | 'updated_recovery' | 'reversed_to_deferred' | 'deferred' | 'none';
    recoveredAmount: number;
    newBalance: number;
}
/**
 * Shared idempotent loan-repayment reconciliation used by BOTH monthly and daily-wage payroll
 * inside a single Prisma transaction. Ensures at most ONE LoanRepayment row per (loanId, periodKey),
 * properly reconciles balance/paidMonths on un-paid regeneration deltas, and handles deferrals
 * cleanly without doubling future EMIs.
 */
export declare function reconcileLoanRepaymentForPayslip(input: ReconcileLoanInput): Promise<ReconcileLoanOutcome>;
export interface LoanInstallmentScheduleItem {
    installmentNumber: number;
    periodKey: string | null;
    monthLabel: string;
    amount: number;
    status: 'recovered' | 'deferred' | 'reversed' | 'pending' | 'future';
    label: string;
    payslipId?: string | null;
}
/**
 * Generates an accurate month-by-month loan installment schedule showing recovered months,
 * deferred/reversed months (which extend the end date without doubling next month's EMI),
 * current pending installment, and future remaining installments.
 */
export declare function buildLoanInstallmentSchedule(loan: {
    amount: number;
    monthlyEmi: number;
    tenureMonths: number;
    paidMonths: number;
    deferredMonths?: number | null;
    totalPaid: number;
    balanceAmount: number;
    status: string;
    disbursedDate?: Date | string | null;
    createdAt?: Date | string | null;
    repayments?: Array<{
        id: string;
        payslipId?: string | null;
        amount: number;
        deductedMonth: string;
        periodKey?: string | null;
        status?: string | null;
    }>;
}, currentPeriodKey?: string): {
    effectiveTenureMonths: number;
    deferredMonths: number;
    installments: LoanInstallmentScheduleItem[];
};
