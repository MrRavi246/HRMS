import { formatPeriodKeyToMonthLabel, getCurrentISTPeriodKey } from '../utils/workerPolicy.js';

export interface ReconcileLoanInput {
  tx: any; // Prisma transaction client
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
  periodKey: string; // 'YYYY-MM'
  formattedMonth: string; // e.g. 'November 2026'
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
export async function reconcileLoanRepaymentForPayslip(
  input: ReconcileLoanInput
): Promise<ReconcileLoanOutcome> {
  const { tx, loan, payslipId, periodKey, formattedMonth, desiredAction, desiredAmount } = input;

  // Lookup existing repayment for this (loanId, periodKey) or legacy deductedMonth
  let existingRep = await tx.loanRepayment.findFirst({
    where: {
      loanId: loan.id,
      OR: [{ periodKey }, { deductedMonth: formattedMonth, periodKey: null }],
    },
  });

  const prevStatus = existingRep?.status || null;
  const prevRecoveredAmount = prevStatus === 'recovered' ? Number(existingRep.amount || 0) : 0;

  if (desiredAction === 'recover' && desiredAmount > 0) {
    if (!existingRep) {
      await tx.loanRepayment.create({
        data: {
          loanId: loan.id,
          payslipId,
          amount: desiredAmount,
          deductedMonth: formattedMonth,
          periodKey,
          status: 'recovered',
        },
      });

      const newBalance = Math.max(0, Number(loan.balanceAmount) - desiredAmount);
      const newTotalPaid = Number(loan.totalPaid) + desiredAmount;
      const newPaidMonths = Number(loan.paidMonths) + 1;
      const newStatus = newBalance === 0 ? 'completed' : 'active';

      await tx.loan.update({
        where: { id: loan.id },
        data: {
          balanceAmount: newBalance,
          totalPaid: newTotalPaid,
          paidMonths: newPaidMonths,
          status: newStatus,
        },
      });

      return { action: 'created_recovery', recoveredAmount: desiredAmount, newBalance };
    }

    // Existing row exists (either recovered earlier in same month, deferred earlier, or reversed earlier)
    const wasDeferred = prevStatus === 'deferred' || prevStatus === 'reversed';
    const deltaAmount = desiredAmount - prevRecoveredAmount;
    const paidMonthsDelta = prevStatus === 'recovered' ? 0 : 1;
    const deferredMonthsDelta = wasDeferred && Number(loan.deferredMonths || 0) > 0 ? -1 : 0;

    const newBalance = Math.max(0, Number(loan.balanceAmount) - deltaAmount);
    const newTotalPaid = Math.max(0, Number(loan.totalPaid) + deltaAmount);
    const newPaidMonths = Math.max(0, Number(loan.paidMonths) + paidMonthsDelta);
    const newDeferredMonths = Math.max(0, Number(loan.deferredMonths || 0) + deferredMonthsDelta);
    const newStatus = newBalance === 0 ? 'completed' : 'active';

    await tx.loanRepayment.update({
      where: { id: existingRep.id },
      data: {
        payslipId,
        amount: desiredAmount,
        deductedMonth: formattedMonth,
        periodKey,
        status: 'recovered',
      },
    });

    if (deltaAmount !== 0 || paidMonthsDelta !== 0 || deferredMonthsDelta !== 0 || loan.status !== newStatus) {
      await tx.loan.update({
        where: { id: loan.id },
        data: {
          balanceAmount: newBalance,
          totalPaid: newTotalPaid,
          paidMonths: newPaidMonths,
          deferredMonths: newDeferredMonths,
          status: newStatus,
        },
      });
    }

    return {
      action: prevStatus === 'recovered' && deltaAmount === 0 ? 'unchanged' : 'updated_recovery',
      recoveredAmount: desiredAmount,
      newBalance,
    };
  }

  // Case B: HR explicitly deferred recovery this month (toggle OFF)
  if (desiredAction === 'defer') {
    if (!existingRep) {
      await tx.loanRepayment.create({
        data: {
          loanId: loan.id,
          payslipId,
          amount: 0,
          deductedMonth: formattedMonth,
          periodKey,
          status: 'deferred',
        },
      });

      await tx.loan.update({
        where: { id: loan.id },
        data: {
          deferredMonths: Number(loan.deferredMonths || 0) + 1,
        },
      });

      return { action: 'deferred', recoveredAmount: 0, newBalance: Number(loan.balanceAmount) };
    }

    if (prevStatus === 'recovered') {
      // Reverse prior recovery in the same transaction & defer this month
      const newBalance = Number(loan.balanceAmount) + prevRecoveredAmount;
      const newTotalPaid = Math.max(0, Number(loan.totalPaid) - prevRecoveredAmount);
      const newPaidMonths = Math.max(0, Number(loan.paidMonths) - 1);

      await tx.loanRepayment.update({
        where: { id: existingRep.id },
        data: {
          payslipId,
          amount: 0,
          deductedMonth: formattedMonth,
          periodKey,
          status: 'reversed',
        },
      });

      await tx.loan.update({
        where: { id: loan.id },
        data: {
          balanceAmount: newBalance,
          totalPaid: newTotalPaid,
          paidMonths: newPaidMonths,
          deferredMonths: Number(loan.deferredMonths || 0) + 1,
          status: newBalance > 0 ? 'active' : 'completed',
        },
      });

      return { action: 'reversed_to_deferred', recoveredAmount: 0, newBalance };
    }

    // Already deferred or reversed previously in this same period -> idempotent!
    if (existingRep.payslipId !== payslipId || !existingRep.periodKey) {
      await tx.loanRepayment.update({
        where: { id: existingRep.id },
        data: { payslipId, periodKey },
      });
    }
    return { action: 'unchanged', recoveredAmount: 0, newBalance: Number(loan.balanceAmount) };
  }

  // Case C: Earned pay was 0 (skip_zero_earned)
  if (existingRep && prevStatus === 'recovered') {
    const newBalance = Number(loan.balanceAmount) + prevRecoveredAmount;
    const newTotalPaid = Math.max(0, Number(loan.totalPaid) - prevRecoveredAmount);
    const newPaidMonths = Math.max(0, Number(loan.paidMonths) - 1);

    await tx.loanRepayment.update({
      where: { id: existingRep.id },
      data: {
        payslipId,
        amount: 0,
        deductedMonth: formattedMonth,
        periodKey,
        status: 'reversed',
      },
    });

    await tx.loan.update({
      where: { id: loan.id },
      data: {
        balanceAmount: newBalance,
        totalPaid: newTotalPaid,
        paidMonths: newPaidMonths,
        status: newBalance > 0 ? 'active' : 'completed',
      },
    });
    return { action: 'reversed_to_deferred', recoveredAmount: 0, newBalance };
  }

  return { action: 'none', recoveredAmount: 0, newBalance: Number(loan.balanceAmount) };
}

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
export function buildLoanInstallmentSchedule(
  loan: {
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
  },
  currentPeriodKey: string = getCurrentISTPeriodKey()
): {
  effectiveTenureMonths: number;
  deferredMonths: number;
  installments: LoanInstallmentScheduleItem[];
} {
  const deferredMonths = Number(loan.deferredMonths || 0);
  const repayments = [...(loan.repayments || [])].sort((a, b) => {
    const ka = a.periodKey || a.deductedMonth || '';
    const kb = b.periodKey || b.deductedMonth || '';
    return ka.localeCompare(kb);
  });

  const recoveredRows = repayments.filter((r) => (r.status || 'recovered') === 'recovered');
  const priorBaselineCount = Math.max(0, Number(loan.paidMonths || 0) - recoveredRows.length);

  const installments: LoanInstallmentScheduleItem[] = [];
  let seq = 1;

  // 1. Pre-existing paidMonths without LoanRepayment rows (from initial data seed)
  for (let i = 0; i < priorBaselineCount; i++) {
    installments.push({
      installmentNumber: seq++,
      periodKey: null,
      monthLabel: `Prior Cycle #${i + 1}`,
      amount: loan.monthlyEmi,
      status: 'recovered',
      label: `Recovered (Prior #${i + 1})`,
    });
  }

  // 2. Recorded monthly LoanRepayment rows (recovered / deferred / reversed)
  const seenPeriodKeys = new Set<string>();
  for (const rep of repayments) {
    const pk = rep.periodKey || null;
    if (pk) seenPeriodKeys.add(pk);
    const labelMonth = pk ? formatPeriodKeyToMonthLabel(pk) : rep.deductedMonth;
    const st = (rep.status || 'recovered') as 'recovered' | 'deferred' | 'reversed';
    installments.push({
      installmentNumber: seq++,
      periodKey: pk,
      monthLabel: labelMonth,
      amount: st === 'recovered' ? rep.amount : 0,
      status: st,
      label:
        st === 'recovered'
          ? `Recovered in ${labelMonth}`
          : st === 'deferred'
          ? `Deferred (${labelMonth} — extended +1 mo)`
          : `Reversed (${labelMonth})`,
      payslipId: rep.payslipId || null,
    });
  }

  // 3. Project remaining balance months forward without doubling deferred EMIs
  let remBalance = Math.max(0, Number(loan.balanceAmount || 0));
  const lastPk = repayments
    .map((r) => r.periodKey)
    .filter(Boolean)
    .sort()
    .slice(-1)[0];

  let nextCursor = currentPeriodKey;
  if (lastPk && lastPk >= currentPeriodKey) {
    nextCursor = incrementPeriod(lastPk);
  }

  let safety = 0;
  let markedPending = false;
  while (remBalance > 0 && loan.monthlyEmi > 0 && safety < 120) {
    safety++;
    while (seenPeriodKeys.has(nextCursor)) {
      nextCursor = incrementPeriod(nextCursor);
    }
    const instAmt = Math.min(loan.monthlyEmi, remBalance);
    const isPending = !markedPending;
    markedPending = true;
    const labelMonth = formatPeriodKeyToMonthLabel(nextCursor);
    installments.push({
      installmentNumber: seq++,
      periodKey: nextCursor,
      monthLabel: labelMonth,
      amount: instAmt,
      status: isPending ? 'pending' : 'future',
      label: isPending ? `Pending (${labelMonth})` : `Scheduled (${labelMonth})`,
    });
    remBalance -= instAmt;
    nextCursor = incrementPeriod(nextCursor);
  }

  return {
    effectiveTenureMonths: Number(loan.tenureMonths || 0) + deferredMonths,
    deferredMonths,
    installments,
  };
}

function incrementPeriod(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m)) return periodKey;
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}
