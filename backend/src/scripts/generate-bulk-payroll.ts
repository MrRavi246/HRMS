import { prisma } from '../config/prisma.js';
import { PayrollService } from '../services/payroll.service.js';
import { NotificationService } from '../services/notification.service.js';

async function main() {
  console.log('=== CMK HRMS BULK HISTORICAL PAYROLL GENERATOR ===\n');

  const company = await prisma.company.findFirst({
    where: { status: 'active' },
  });

  if (!company) {
    console.error('No active company found');
    process.exit(1);
  }

  const companyId = company.id;
  console.log(`Target Company: ${company.name} (${companyId})`);

  const employeesCount = await prisma.employee.count({
    where: { companyId, status: 'active' },
  });
  console.log(`Active Workforce Headcount: ${employeesCount} staff\n`);

  // 1. Generate August 2026 Payroll
  console.log('Generating August 2026 payroll...');
  const augRes = await PayrollService.generateMonthlyPayroll(companyId, {
    month: 'August',
    year: 2026,
    diwaliBonusPercent: 8.33,
    disburseNow: true,
  });
  console.log(`✓ August 2026 Processed: ${augRes.processedEmployeesCount} payslips (${augRes.status})`);

  // 2. Generate September 2026 Payroll
  console.log('Generating September 2026 payroll...');
  const sepRes = await PayrollService.generateMonthlyPayroll(companyId, {
    month: 'September',
    year: 2026,
    diwaliBonusPercent: 8.33,
    disburseNow: true,
  });
  console.log(`✓ September 2026 Processed: ${sepRes.processedEmployeesCount} payslips (${sepRes.status})`);

  // 3. Verify total payslips in database
  const totalPayslips = await prisma.payslip.count({
    where: { companyId },
  });
  console.log(`\n=== DONE: Database now contains ${totalPayslips} verified payslips across all employees! ===`);
}

main()
  .catch((err) => {
    console.error('Error running bulk payroll generator:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
