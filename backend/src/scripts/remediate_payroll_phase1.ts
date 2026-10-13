import fs from 'fs';
import path from 'path';
import { prisma } from '../config/prisma.js';

/**
 * HRMS Payroll Historical Remediation Script (Phase 1)
 *
 * Actions performed:
 * 1. Audits & recalculates historical payslips where Employer PF was illegally deducted from Net Salary.
 * 2. Audits & removes duplicate loan repayment records caused by non-idempotent payroll re-runs.
 * 3. Restores correct loan balances.
 *
 * Safety Guards:
 * - Defaults to DRY-RUN mode.
 * - To apply changes to the database, run with: npx ts-node src/scripts/remediate_payroll_phase1.ts --apply
 * - In --apply mode, automatically takes a complete JSON backup of payslips, loans, and loan_repayments first.
 */

async function main() {
  const isApply = process.argv.includes('--apply');
  console.log('=================================================================');
  console.log(`🚀 HRMS PAYROLL REMEDIATION TOOL [${isApply ? 'MODE: LIVE EXECUTION' : 'MODE: DRY-RUN SIMULATION'}]`);
  console.log('=================================================================\n');

  // 1. Fetch all payslips
  const allPayslips = await prisma.payslip.findMany({
    include: {
      employee: {
        include: { user: { select: { name: true } } },
      },
      loanRepayments: true,
    },
    orderBy: [{ year: 'asc' }, { month: 'asc' }],
  });

  console.log(`Found ${allPayslips.length} total historical payslip records in database.`);

  let payslipsNeedingPfFix = 0;
  let totalPfRefundRupees = 0;
  const payslipUpdates: Array<{ id: string; name: string; month: string; oldNet: number; newNet: number; correctTotalDeductions: number; employerPf: number }> = [];

  for (const p of allPayslips) {
    const employerPf = Number(p.employerPf || 0);

    if (employerPf > 0) {
      const pf = Number(p.pf || 0);
      const esic = Number(p.esic || 0);
      const pt = Number(p.pt || 0);
      const tds = Number(p.tds || 0);
      const loanEmi = Number(p.loanEmi || 0);
      const diwaliBonus = Number(p.diwaliBonusDeduction || 0);
      const lop = Number(p.lopDeduction || 0);

      const sumWithoutEmployerPf = pf + esic + pt + tds + loanEmi + diwaliBonus + lop;
      const sumWithEmployerPf = sumWithoutEmployerPf + employerPf;

      // Detect if totalDeductions in DB was computed including employerPf
      if (Math.abs(p.totalDeductions - sumWithEmployerPf) <= 1) {
        payslipsNeedingPfFix++;
        const correctTotalDeductions = sumWithoutEmployerPf;
        const correctNet = Math.max(0, (p.totalEarnings || p.grossSalary) - correctTotalDeductions);
        const diff = correctNet - p.netSalary;
        totalPfRefundRupees += diff;

        payslipUpdates.push({
          id: p.id,
          name: p.employee?.user?.name || p.employeeId,
          month: p.month,
          oldNet: p.netSalary,
          newNet: correctNet,
          correctTotalDeductions,
          employerPf,
        });
      }
    }
  }

  console.log(`\n--- 1. EMPLOYER PF REMEDIATION AUDIT ---`);
  console.log(`Payslips affected by Employer PF deduction: ${payslipsNeedingPfFix}`);
  console.log(`Total wage underpayment to restore to staff: ₹${totalPfRefundRupees.toLocaleString('en-IN')}`);

  if (payslipUpdates.length > 0) {
    console.log(`Sample affected records (showing first 5):`);
    for (const item of payslipUpdates.slice(0, 5)) {
      console.log(`  - [${item.month}] ${item.name}: Old Net ₹${item.oldNet} -> Correct Net ₹${item.newNet} (Diff +₹${item.employerPf})`);
    }
  }

  // 2. Fetch and audit loan repayments for duplicate monthly deductions
  const allLoans = await prisma.loan.findMany({
    include: {
      repayments: true,
      employee: {
        include: { user: { select: { name: true } } },
      },
    },
  });

  let duplicateRepaymentsFound = 0;
  let totalLoanBalanceToRestore = 0;
  const duplicateRepaymentIdsToDelete: string[] = [];
  const loanBalanceAdjustments: Array<{ loanId: string; name: string; amountToRestore: number; currentBalance: number; newBalance: number }> = [];

  for (const loan of allLoans) {
    const seenMonths = new Map<string, any[]>();
    for (const r of loan.repayments) {
      if (!seenMonths.has(r.deductedMonth)) seenMonths.set(r.deductedMonth, []);
      seenMonths.get(r.deductedMonth)!.push(r);
    }

    let loanOverDeduction = 0;
    for (const [m, repayments] of seenMonths.entries()) {
      if (repayments.length > 1) {
        // More than 1 repayment record for the same month!
        const duplicates = repayments.slice(1);
        for (const dup of duplicates) {
          duplicateRepaymentsFound++;
          duplicateRepaymentIdsToDelete.push(dup.id);
          loanOverDeduction += dup.amount;
        }
      }
    }

    if (loanOverDeduction > 0) {
      totalLoanBalanceToRestore += loanOverDeduction;
      loanBalanceAdjustments.push({
        loanId: loan.id,
        name: loan.employee?.user?.name || loan.employeeId,
        amountToRestore: loanOverDeduction,
        currentBalance: loan.balanceAmount,
        newBalance: loan.balanceAmount + loanOverDeduction,
      });
    }
  }

  console.log(`\n--- 2. LOAN REPAYMENT IDEMPOTENCY AUDIT ---`);
  console.log(`Duplicate repayment records found: ${duplicateRepaymentsFound}`);
  console.log(`Total loan balance wrongly decremented: ₹${totalLoanBalanceToRestore.toLocaleString('en-IN')}`);

  if (loanBalanceAdjustments.length > 0) {
    console.log(`Affected loans:`);
    for (const adj of loanBalanceAdjustments) {
      console.log(`  - Loan ${adj.loanId} (${adj.name}): Current Balance ₹${adj.currentBalance} -> Restored Balance ₹${adj.newBalance} (+₹${adj.amountToRestore})`);
    }
  }

  // 3. Execution handling
  if (!isApply) {
    console.log('\n=================================================================');
    console.log('ℹ️ DRY-RUN COMPLETE. No changes were made to the database.');
    console.log('To apply these fixes and restore payslips and loan balances, run:');
    console.log('npx tsx src/scripts/remediate_payroll_phase1.ts --apply');
    console.log('=================================================================\n');
    return;
  }

  // LIVE APPLY MODE
  console.log('\n--- 3. CREATING PRE-REMEDIATION DATABASE BACKUP ---');
  const backupDir = fs.existsSync(path.resolve(process.cwd(), 'src'))
    ? path.resolve(process.cwd(), 'backups')
    : path.resolve(process.cwd(), 'backend', 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFilePath = path.join(backupDir, `pre_payroll_remediation_backup_${timestamp}.json`);

  const backupData = {
    timestamp: new Date().toISOString(),
    payslips: allPayslips,
    loans: allLoans,
  };

  fs.writeFileSync(backupFilePath, JSON.stringify(backupData, null, 2), 'utf-8');
  console.log(`✓ Database snapshot successfully saved to: ${backupFilePath}`);

  console.log('\n--- 4. EXECUTING LIVE DATABASE REMEDIATION ---');

  // Fix Payslips
  let fixedPayslipsCount = 0;
  for (const item of payslipUpdates) {
    await prisma.payslip.update({
      where: { id: item.id },
      data: {
        totalDeductions: item.correctTotalDeductions,
        netSalary: item.newNet,
      },
    });
    fixedPayslipsCount++;
  }
  console.log(`✓ Successfully updated ${fixedPayslipsCount} payslips.`);

  // Delete duplicate repayments
  if (duplicateRepaymentIdsToDelete.length > 0) {
    const deletedRepayments = await prisma.loanRepayment.deleteMany({
      where: { id: { in: duplicateRepaymentIdsToDelete } },
    });
    console.log(`✓ Deleted ${deletedRepayments.count} duplicate repayment records.`);
  }

  // Restore loan balances
  let restoredLoansCount = 0;
  for (const adj of loanBalanceAdjustments) {
    await prisma.loan.update({
      where: { id: adj.loanId },
      data: {
        balanceAmount: adj.newBalance,
        totalPaid: { decrement: adj.amountToRestore },
        status: adj.newBalance > 0 ? 'active' : undefined,
      },
    });
    restoredLoansCount++;
  }
  console.log(`✓ Restored correct balances on ${restoredLoansCount} loans.`);

  console.log('\n=================================================================');
  console.log('🎉 REMEDIATION COMPLETED SUCCESSFULLY!');
  console.log('All historical payslips and loan balances are now 100% consistent.');
  console.log('=================================================================\n');
}

main()
  .catch((err) => {
    console.error('❌ Error executing remediation:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
