import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding dynamic data for Employee Dashboard...');

  const company = await prisma.company.findFirst();
  if (!company) {
    console.error('No company found in database!');
    return;
  }
  const companyId = company.id;

  const emp12 = await prisma.employee.findFirst({
    where: { OR: [{ id: 'emp-cmk-12' }, { employeeCode: '12' }] },
    include: { user: true },
  });

  if (!emp12) {
    console.error('Employee 12 not found in database!');
    return;
  }

  const empId = emp12.id;
  console.log(`Target Employee: ${emp12.user?.name} (${empId}, Code: ${emp12.employeeCode})`);

  // 1. Assets
  const assetCount = await prisma.asset.count();
  if (assetCount === 0) {
    console.log('Seeding corporate assets...');
    await prisma.asset.createMany({
      data: [
        {
          companyId,
          employeeId: empId,
          assetCode: 'AST-LPT-0428',
          name: 'Dell Latitude 5440 Enterprise Workstation (Intel Core i7, 32GB RAM, 1TB SSD)',
          category: 'Laptop',
          serialNumber: 'C02G901XMD6R',
          status: 'in_use',
          assignedDate: new Date('2024-01-12'),
          warrantyExpiry: new Date('2027-01-11'),
        },
        {
          companyId,
          employeeId: empId,
          assetCode: 'AST-MON-0812',
          name: 'Dell UltraSharp 27" 4K USB-C Hub Monitor (U2723QE)',
          category: 'Desktop',
          serialNumber: 'CN-0K793H-74261',
          status: 'in_use',
          assignedDate: new Date('2024-02-15'),
          warrantyExpiry: new Date('2027-02-14'),
        },
        {
          companyId,
          employeeId: empId,
          assetCode: 'AST-SIM-0199',
          name: 'Airtel Corporate Postpaid SIM (Unlimited 5G Data & VoLTE Calling)',
          category: 'SIM',
          serialNumber: '899187239100234',
          status: 'in_use',
          assignedDate: new Date('2024-01-12'),
          warrantyExpiry: new Date('2029-12-31'),
        },
        {
          companyId,
          employeeId: empId,
          assetCode: 'AST-ACC-0102',
          name: 'Logitech MX Master 3S Wireless Performance Mouse',
          category: 'Accessory',
          serialNumber: 'LZ9283746101',
          status: 'in_use',
          assignedDate: new Date('2024-03-01'),
          warrantyExpiry: new Date('2026-03-01'),
        },
      ],
    });
    console.log('Assets seeded successfully.');
  }

  // 2. Tasks & Subtasks
  const taskCount = await prisma.task.count();
  if (taskCount === 0) {
    console.log('Seeding sprint deliverables and tasks...');
    await prisma.task.create({
      data: {
        companyId,
        assignedToId: empId,
        title: 'Q3 Statutory GST & TDS Reconciliation',
        description: 'Verify input tax credits, vendor GSTR-2B filing mismatch and prepare TDS monthly challan file.',
        priority: 'urgent',
        dueDate: new Date('2026-09-28'),
        progress: 75,
        completed: false,
        taskType: 'review_request',
        reviewStatus: 'pending_review',
        subtasks: {
          create: [
            { title: 'Reconcile Purchase Register with GSTR-2B monthly summary', done: true },
            { title: 'Compute Section 194C / 194J TDS deductions on contract vouchers', done: true },
            { title: 'Submit sign-off package to Accounts Manager (Deshani Nikunj)', done: false },
          ],
        },
      },
    });

    await prisma.task.create({
      data: {
        companyId,
        assignedToId: empId,
        title: 'Vendor Payment Run & Bank CMS Batch Generation',
        description: 'Prepare authorized NEFT/RTGS batch file for HDFC Corporate portal and release vendor vouchers.',
        priority: 'high',
        dueDate: new Date('2026-09-30'),
        progress: 50,
        completed: false,
        taskType: 'task',
        reviewStatus: 'none',
        subtasks: {
          create: [
            { title: 'Verify Store GRN slips against original vendor tax invoices', done: true },
            { title: 'Format payment batch CSV as per HDFC CMS upload specifications', done: false },
          ],
        },
      },
    });

    await prisma.task.create({
      data: {
        companyId,
        assignedToId: empId,
        title: 'Fixed Asset Physical Verification & Barcode Tagging',
        description: 'Audit newly arrived machinery and IT equipment in Plant & Head Office.',
        priority: 'medium',
        dueDate: new Date('2026-10-05'),
        progress: 25,
        completed: false,
        taskType: 'delegation',
        reviewStatus: 'none',
        subtasks: {
          create: [
            { title: 'Scan and log asset tags in ERP master register', done: true },
            { title: 'Generate depreciation schedule for Q3 financials', done: false },
          ],
        },
      },
    });
    console.log('Tasks and subtasks seeded successfully.');
  }

  // 3. Expense Claims
  const expenseCount = await prisma.expenseClaim.count();
  if (expenseCount === 0) {
    console.log('Seeding expense claims...');
    await prisma.expenseClaim.createMany({
      data: [
        {
          companyId,
          employeeId: empId,
          title: 'Client GST Audit Consultation & Travel Conveyance',
          category: 'Travel',
          amount: 1850,
          date: new Date('2026-09-18'),
          status: 'paid',
        },
        {
          companyId,
          employeeId: empId,
          title: 'Quarterly Statutory Tax Portal Digital Signature Renewals',
          category: 'Office',
          amount: 4200,
          date: new Date('2026-09-21'),
          status: 'approved',
        },
        {
          companyId,
          employeeId: empId,
          title: 'Broadband High-Speed Fibre & Corporate SIM Utility (Sept 2026)',
          category: 'Internet',
          amount: 1499,
          date: new Date('2026-09-24'),
          status: 'pending',
        },
      ],
    });
    console.log('Expense claims seeded successfully.');
  }

  // 4. Leave Requests
  const leaveCount = await prisma.leaveRequest.count();
  if (leaveCount === 0) {
    console.log('Seeding leave requests...');
    await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId: empId,
        type: 'Privilege Leave (Earned Leave)',
        startDate: new Date('2026-09-16'),
        endDate: new Date('2026-09-17'),
        days: 2,
        reason: 'Family wedding celebration in native town',
        status: 'approved',
        managerApprovalStatus: 'approved',
        hrApprovalStatus: 'approved',
        appliedOn: new Date('2026-09-12'),
      },
    });

    await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId: empId,
        type: 'Privilege Leave (Earned Leave)',
        startDate: new Date('2026-10-02'),
        endDate: new Date('2026-10-03'),
        days: 2,
        reason: 'Medical consultation & periodic health checkup',
        status: 'pending_manager',
        managerApprovalStatus: 'pending',
        hrApprovalStatus: 'pending',
        appliedOn: new Date('2026-09-24'),
      },
    });
    console.log('Leave requests seeded successfully.');
  }

  // 5. Payslips
  const payslipCount = await prisma.payslip.count();
  if (payslipCount === 0) {
    console.log('Seeding recent certified payslips...');
    await prisma.payslip.createMany({
      data: [
        {
          companyId,
          employeeId: empId,
          month: 'August 2026',
          year: 2026,
          grossSalary: 36500,
          basicSalary: 18250,
          hra: 9125,
          conveyance: 0,
          specialAllowance: 9125,
          totalEarnings: 36500,
          pf: 1800,
          esic: 0,
          pt: 200,
          tds: 0,
          diwaliBonusDeduction: 1520,
          lopDeduction: 0,
          totalDeductions: 3520,
          netSalary: 32980,
          workingDays: 31,
          unpaidDays: 0,
          status: 'paid',
          paidOn: '2026-08-31',
        },
        {
          companyId,
          employeeId: empId,
          month: 'July 2026',
          year: 2026,
          grossSalary: 36500,
          basicSalary: 18250,
          hra: 9125,
          conveyance: 0,
          specialAllowance: 9125,
          totalEarnings: 36500,
          pf: 1800,
          esic: 0,
          pt: 200,
          tds: 0,
          diwaliBonusDeduction: 1520,
          lopDeduction: 0,
          totalDeductions: 3520,
          netSalary: 32980,
          workingDays: 31,
          unpaidDays: 0,
          status: 'paid',
          paidOn: '2026-07-31',
        },
      ],
    });
    console.log('Payslips seeded successfully.');
  }

  console.log('Dynamic Employee Dashboard seed complete!');
}

main()
  .catch((e) => {
    console.error('Error during seed:', e);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
