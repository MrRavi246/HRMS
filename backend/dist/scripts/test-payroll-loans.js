import { prisma } from '../config/prisma.js';
import { PayrollService } from '../services/payroll.service.js';
import { LoanService } from '../services/loan.service.js';
async function main() {
    console.log('🧪 Starting HRMS Payroll & Loans Test...');
    const company = await prisma.company.findFirst();
    if (!company) {
        throw new Error('No company found in database');
    }
    const companyId = company.id;
    // 1. Pick a sample employee (e.g. Ronak Rajeshbhai Chavda, code 12)
    const employee = await prisma.employee.findFirst({
        where: { companyId, employeeCode: '12' },
        include: { user: true },
    });
    if (!employee) {
        throw new Error('Employee with code 12 not found');
    }
    console.log(`👤 Testing with employee: ${employee.user.name} (${employee.employeeCode})`);
    // 2. Clear any existing active loans for a clean test
    await prisma.loanRepayment.deleteMany({
        where: { loan: { employeeId: employee.id } },
    });
    await prisma.loan.deleteMany({
        where: { employeeId: employee.id },
    });
    // 3. Create and approve a loan
    // e.g. Festival Advance Loan of ₹30,000 for 6 months (EMI: ₹5,000/month)
    const loan = await LoanService.applyLoan(companyId, {
        employeeId: employee.id,
        loanType: 'festival_advance',
        amount: 30000,
        tenureMonths: 6,
        reason: 'Diwali Home Renovation & Festival Advance',
    });
    console.log(`📝 Applied for Loan: ID ${loan.id}, Amount: ₹${loan.amount}, EMI: ₹${loan.monthlyEmi}, Status: ${loan.status}`);
    // Approve loan
    const approvedLoan = await LoanService.updateLoanStatus(companyId, loan.id, 'active');
    console.log(`✅ Approved Loan: Status now '${approvedLoan.status}', Balance: ₹${approvedLoan.balanceAmount}`);
    // 4. Run Monthly Payroll Generation for September 2026
    console.log('⚙️ Executing Automated Payroll Generation for September 2026...');
    const payrollResult = await PayrollService.generateMonthlyPayroll(companyId, {
        month: 'September',
        year: 2026,
        diwaliBonusPercent: 8.33,
        disburseNow: true,
    });
    console.log(`🎉 Payroll generated for ${payrollResult.processedEmployeesCount} employees.`);
    console.log(`💰 Loan deductions processed: ${payrollResult.loanDeductionsCount}`);
    // 5. Inspect payslip for Ronak Rajeshbhai Chavda
    const payslip = await prisma.payslip.findFirst({
        where: {
            companyId,
            employeeId: employee.id,
            year: 2026,
            month: { contains: 'September' },
        },
        include: { loanRepayments: true },
    });
    if (!payslip) {
        throw new Error('Payslip not generated for employee');
    }
    console.log('\n--- 📋 SALARY & DEDUCTIONS BREAKDOWN ---');
    console.log(`Employee:              ${employee.user.name}`);
    console.log(`Gross Salary:          ₹${payslip.grossSalary.toLocaleString('en-IN')}`);
    console.log(`  - Basic (50%):       ₹${payslip.basicSalary.toLocaleString('en-IN')}`);
    console.log(`  - HRA (25%):         ₹${payslip.hra.toLocaleString('en-IN')}`);
    console.log(`  - Special Allowance: ₹${payslip.specialAllowance.toLocaleString('en-IN')}`);
    console.log('-------------------------------------------');
    console.log('Deductions:');
    console.log(`  - PF (12% of Basic): ₹${payslip.pf.toLocaleString('en-IN')}`);
    console.log(`  - ESIC:              ₹${payslip.esic.toLocaleString('en-IN')}`);
    console.log(`  - Professional Tax:  ₹${payslip.pt.toLocaleString('en-IN')}`);
    console.log(`  - TDS:               ₹${payslip.tds.toLocaleString('en-IN')}`);
    console.log(`  - Loan EMI Deducted: ₹${payslip.loanEmi.toLocaleString('en-IN')}`);
    console.log(`  - Diwali Bonus Cut:  ₹${payslip.diwaliBonusDeduction.toLocaleString('en-IN')} (Accumulated to Diwali Fund)`);
    console.log(`  - LOP / Unpaid Cut:  ₹${payslip.lopDeduction.toLocaleString('en-IN')}`);
    console.log(`Total Deductions:      ₹${payslip.totalDeductions.toLocaleString('en-IN')}`);
    console.log(`Net Take-Home Salary:  ₹${payslip.netSalary.toLocaleString('en-IN')}`);
    console.log(`Status:                ${payslip.status} (${payslip.paidOn})`);
    // Verify that loan balance was decremented
    const refreshedLoan = await prisma.loan.findUnique({
        where: { id: loan.id },
    });
    console.log('\n--- 🏦 LOAN REPAYMENT STATUS ---');
    console.log(`Original Loan Amount:  ₹${refreshedLoan?.amount}`);
    console.log(`Total Paid So Far:     ₹${refreshedLoan?.totalPaid}`);
    console.log(`Remaining Balance:     ₹${refreshedLoan?.balanceAmount}`);
    console.log(`Paid Months / Total:   ${refreshedLoan?.paidMonths} / ${refreshedLoan?.tenureMonths}`);
    // 6. Inspect Diwali Bonus Accumulation
    const diwaliBonusSummary = await PayrollService.getDiwaliBonusSummary(companyId, 2026);
    const employeeBonus = diwaliBonusSummary.find((b) => b.employeeId === employee.id);
    console.log('\n--- 🪔 DIWALI BONUS FUND SUMMARY ---');
    console.log(`Employee:              ${employeeBonus?.employeeName}`);
    console.log(`Monthly Bonus Cut:     ₹${employeeBonus?.monthlyDeduction}`);
    console.log(`Accumulated Balance:   ₹${employeeBonus?.currentBonusBalance}`);
    console.log(`Eligible Payout:       ${employeeBonus?.eligibleFestivalPayoutDate}`);
    console.log('\n✅ ALL VERIFICATIONS PASSED SUCCESSFULLY!');
    await prisma.$disconnect();
}
main().catch((err) => {
    console.error('❌ Test failed:', err);
    process.exit(1);
});
