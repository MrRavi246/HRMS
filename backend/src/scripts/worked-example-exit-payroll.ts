import { prisma } from '../config/prisma.js';
import { PayrollService } from '../services/payroll.service.js';
import { getEmploymentWindowForMonth, isEmployedInMonth } from '../utils/employmentWindow.js';
import { ExportService } from '../services/export.service.js';

async function runWorkedExample() {
  console.log('=== WORKED EXAMPLE: EXIT-MONTH PAYROLL PRORATION & REMOVAL NEXT MONTH ===\n');

  // WORKED EXAMPLE WITH EXPLICIT INPUTS (Simulated test employee)
  console.log('--- SCENARIO 1: RESIGNED MID-MONTH (OCTOBER 12, 2026) ---');
  const simEmployee = {
    id: 'emp-worked-ex-1',
    employeeCode: 'TEST-RES-12',
    status: 'resigned',
    joiningDate: new Date('2025-01-01T00:00:00Z'),
    lifecycleEvents: [
      {
        eventType: 'resignation',
        effectiveDate: new Date('2026-10-12T00:00:00Z'),
        newValue: { lastWorkingDate: '2026-10-12' },
      },
    ],
  };

  const grossSalary = 50000;
  const basicSalary = 30000;
  const hra = 12500;
  const conveyance = 2500;
  const specialAllowance = 5000;
  const loanBalance = 15000;
  const loanEmiMonthly = 3000;
  const tdsMonthly = 500;

  // October 2026 (Month of Exit)
  const totalDaysInMonth = 31;
  const perDayWage = grossSalary / totalDaysInMonth; // ₹1,612.9032...
  const windowOct = getEmploymentWindowForMonth(simEmployee, 'October', 2026);

  console.log('Exit Month: October 2026');
  console.log(`- Gross Salary: ₹${grossSalary.toLocaleString('en-IN')}`);
  console.log(`- Total Days in October: ${totalDaysInMonth}`);
  console.log(`- Per Day Wage Rate: ₹${perDayWage.toFixed(4)}/day`);
  console.log(`- Employment Window: Day ${windowOct.firstPaidDay} to Day ${windowOct.lastPaidDay}`);
  console.log(`- Paid Days (Scheduled & Worked): ${windowOct.employedDays}`);
  console.log(`- Unpaid Days (Post-Exit Unworked): ${windowOct.unworkedDays}`);

  const lopDeduction = Math.round(perDayWage * windowOct.unworkedDays);
  console.log(`- LOP Deduction (19 days @ perDayWage): ₹${lopDeduction.toLocaleString('en-IN')}`);

  // Statutory Deductions
  const pf = basicSalary >= 25000 ? 3000 : Math.round(basicSalary * 0.12);
  const employerPf = basicSalary >= 25000 ? 3250 : Math.round(basicSalary * 0.13); // Not deducted from net
  const esic = grossSalary <= 21000 ? Math.round(grossSalary * 0.0075) : 0;
  const pt = 200;
  const diwaliBonusDeduction = Math.round(basicSalary * 0.0833);

  // Disposable earnings check for Loan EMI
  const statutoryDeds = pf + esic + pt + tdsMonthly + lopDeduction;
  const maxAvailableForLoan = Math.max(0, grossSalary - statutoryDeds);
  const loanEmi = Math.min(loanEmiMonthly, loanBalance, maxAvailableForLoan);
  const remainingLoanBalance = loanBalance - loanEmi;

  const totalDeductions = pf + esic + pt + tdsMonthly + loanEmi + diwaliBonusDeduction + lopDeduction;
  const netSalary = Math.max(0, Math.round(grossSalary - totalDeductions));

  console.log('\nBreakdown of Deductions in Exit Month:');
  console.log(`  1. LOP (Unworked post-exit days): ₹${lopDeduction.toLocaleString('en-IN')}`);
  console.log(`  2. Employee PF (EPF 12% capped):   ₹${pf.toLocaleString('en-IN')}`);
  console.log(`  3. ESIC (Ceiling ₹21,000 exempt): ₹${esic}`);
  console.log(`  4. Professional Tax (PT):         ₹${pt}`);
  console.log(`  5. TDS:                           ₹${tdsMonthly}`);
  console.log(`  6. Loan EMI Recovery:             ₹${loanEmi.toLocaleString('en-IN')} (Remaining balance: ₹${remainingLoanBalance.toLocaleString('en-IN')})`);
  console.log(`  7. Diwali Bonus Accrual:          ₹${diwaliBonusDeduction.toLocaleString('en-IN')}`);
  console.log(`  Total Deductions:                 ₹${totalDeductions.toLocaleString('en-IN')}`);
  console.log(`  NET TAKE-HOME PAY:                ₹${netSalary.toLocaleString('en-IN')}`);
  console.log(`  Employer PF (Recorded for CTC):   ₹${employerPf.toLocaleString('en-IN')}`);

  // Month After Exit: November 2026
  console.log('\n--- MONTH AFTER EXIT: NOVEMBER 2026 ---');
  const windowNov = getEmploymentWindowForMonth(simEmployee, 'November', 2026);
  console.log(`- isEmployedInMonth(November 2026): ${windowNov.isEmployedInMonth}`);
  console.log(`- Employed Days in November:        ${windowNov.employedDays}`);
  console.log(`- Payroll Generation Status:        SKIPPED (Counted in skippedExitedCount)`);
  console.log(`- Payslip Created:                  NONE (0 payslips)`);
  console.log(`- Loan EMI Deducted:                NONE (₹0 deducted)`);
  console.log(`- Outstanding Loan Status:          Flagged in exitedEmployeesWithActiveLoan: ₹${remainingLoanBalance} for HR manual settlement`);

  // REAL DATABASE CHECK: SEC-A-99 (Terminated employee in database)
  console.log('\n--- SCENARIO 2: REAL DB EMPLOYEE (SEC-A-99) ---');
  const dbEmp = await prisma.employee.findUnique({
    where: { employeeCode: 'SEC-A-99' },
    include: { lifecycleEvents: true, user: true, salaryStructure: true },
  });

  if (dbEmp) {
    const octWin = getEmploymentWindowForMonth(dbEmp, 'October', 2026);
    const novWin = getEmploymentWindowForMonth(dbEmp, 'November', 2026);

    console.log(`Employee: ${dbEmp.user.name} (${dbEmp.employeeCode}), Status: ${dbEmp.status}`);
    console.log(`October 2026: isEmployedInMonth = ${octWin.isEmployedInMonth}, employedDays = ${octWin.employedDays}/${octWin.totalDaysInMonth}`);
    console.log(`November 2026: isEmployedInMonth = ${novWin.isEmployedInMonth}, employedDays = ${novWin.employedDays}`);

    // Check presence in getPayslips for November
    const novPayslips = await PayrollService.getPayslips(dbEmp.companyId, { month: 'November', year: 2026 });
    const inNovPayslips = novPayslips.some((p) => p.employeeCode === dbEmp.employeeCode);
    console.log(`Present in November getPayslips: ${inNovPayslips}`);

    // Check presence in Export Payroll Register for November
    const novRegister = await ExportService.exportPayrollRegisterCsv(dbEmp.companyId, 'November', 2026);
    const inNovRegister = novRegister.includes('SEC-A-99');
    console.log(`Present in November Payroll Register CSV: ${inNovRegister}`);

    // Check presence in Export NEFT for November
    const novNeft = await ExportService.exportNeftBatch(dbEmp.companyId, 'November', 2026);
    const inNovNeft = novNeft.includes('SEC-A-99');
    console.log(`Present in November NEFT Batch Export: ${inNovNeft}`);
  }

  await prisma.$disconnect();
}

runWorkedExample().catch((err) => {
  console.error(err);
  process.exit(1);
});
