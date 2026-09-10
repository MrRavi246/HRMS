import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding for CMK HRMS...');

  // 1. Create Default Company
  const company = await prisma.company.upsert({
    where: { slug: 'cmk-enterprise' },
    update: {},
    create: {
      id: 'comp-cmk-01',
      name: 'CMK Enterprise HQ',
      slug: 'cmk-enterprise',
      domain: 'cmkhrms.com',
      status: 'active',
    },
  });

  // 2. Create Roles
  const roles = [
    { id: 1, name: 'super_admin', displayName: 'Super Admin', description: 'Complete system access, security governance, and enterprise configuration' },
    { id: 2, name: 'hr_manager', displayName: 'HR Manager', description: 'People operations, payroll execution, ATS recruitment, and leave approvals' },
    { id: 3, name: 'department_manager', displayName: 'Department Manager', description: 'Team approvals, task delegations, performance, and shift approvals' },
    { id: 4, name: 'employee', displayName: 'Employee ESS', description: 'Self-service attendance, leave requests, expense claims, and personal payslips' },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { id: r.id },
      update: { displayName: r.displayName, description: r.description },
      create: r,
    });
  }

  // 3. Hash default password
  const defaultPassword = await bcrypt.hash('Admin@123456', 10);

  // 4. Create Departments
  const departmentsData = [
    {
      id: 'dept-1',
      companyId: company.id,
      name: 'Product & Engineering',
      code: 'ENG-PROD',
      hodName: 'Aarav Sharma',
      hodDesignation: 'Staff Product Architect',
      membersCount: 142,
      budget: '₹1.84 Cr / quarter',
    },
    {
      id: 'dept-2',
      companyId: company.id,
      name: 'Human Resources & People Ops',
      code: 'HR-PEOPLE',
      hodName: 'Sneha Patel',
      hodDesignation: 'Senior HR Business Partner',
      membersCount: 28,
      budget: '₹42.5 Lakhs / quarter',
    },
    {
      id: 'dept-3',
      companyId: company.id,
      name: 'Engineering & Architecture',
      code: 'ENG-ARCH',
      hodName: 'Rohan Mehra',
      hodDesignation: 'Director of Engineering',
      membersCount: 96,
      budget: '₹1.45 Cr / quarter',
    },
    {
      id: 'dept-4',
      companyId: company.id,
      name: 'Design & Experience Studio',
      code: 'DES-UX',
      hodName: 'Kamal David',
      hodDesignation: 'Lead Product Designer',
      membersCount: 34,
      budget: '₹38.2 Lakhs / quarter',
    },
    {
      id: 'dept-5',
      companyId: company.id,
      name: 'Finance & Legal Operations',
      code: 'FIN-LEG',
      hodName: 'Arjun Kapoor',
      hodDesignation: 'Senior Financial Controller',
      membersCount: 22,
      budget: '₹29.0 Lakhs / quarter',
    },
    {
      id: 'dept-6',
      companyId: company.id,
      name: 'Marketing & Growth Engine',
      code: 'MKT-GROWTH',
      hodName: 'Divya Nair',
      hodDesignation: 'Product Marketing Lead',
      membersCount: 45,
      budget: '₹65.0 Lakhs / quarter',
    },
  ];

  for (const dept of departmentsData) {
    await prisma.department.upsert({
      where: { id: dept.id },
      update: dept,
      create: dept,
    });
  }

  // 5. Seed Users & Employee records for the 4 demo personas
  const demoUsers = [
    {
      id: 'usr-admin-01',
      name: 'Aarav Sharma',
      email: 'admin@cmkhrms.com',
      roleId: 1,
      phone: '+91 98765 43210',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      empCode: 'EMP-001',
      dept: 'Product & Engineering',
      designation: 'Chief Technology Officer & Super Admin',
      branch: 'Bengaluru Tech Park (HQ)',
      manager: 'Executive Board',
    },
    {
      id: 'usr-hr-02',
      name: 'Sneha Patel',
      email: 'hr@cmkhrms.com',
      roleId: 2,
      phone: '+91 98765 43211',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
      empCode: 'EMP-002',
      dept: 'Human Resources & People Ops',
      designation: 'Head of People Operations',
      branch: 'Bengaluru Tech Park (HQ)',
      manager: 'Aarav Sharma',
    },
    {
      id: 'usr-mgr-03',
      name: 'Rohan Mehra',
      email: 'manager@cmkhrms.com',
      roleId: 3,
      phone: '+91 98765 43212',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      empCode: 'EMP-003',
      dept: 'Engineering & Architecture',
      designation: 'Director of Engineering',
      branch: 'Bengaluru Tech Park (HQ)',
      manager: 'Aarav Sharma',
    },
    {
      id: 'usr-emp-04',
      name: 'Jenny Wilson',
      email: 'employee@cmkhrms.com',
      roleId: 4,
      phone: '+91 98765 43213',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
      empCode: 'EMP-104',
      dept: 'Engineering & Architecture',
      designation: 'Senior Frontend Engineer',
      branch: 'Bengaluru Tech Park (HQ)',
      manager: 'Rohan Mehra',
    },
  ];

  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        password: defaultPassword,
        roleId: u.roleId,
        avatar: u.avatar,
        phone: u.phone,
      },
      create: {
        id: u.id,
        companyId: company.id,
        roleId: u.roleId,
        name: u.name,
        email: u.email,
        password: defaultPassword,
        phone: u.phone,
        avatar: u.avatar,
        status: 'active',
      },
    });

    await prisma.employee.upsert({
      where: { userId: user.id },
      update: {
        department: u.dept,
        designation: u.designation,
        reportingManagerName: u.manager,
      },
      create: {
        companyId: company.id,
        userId: user.id,
        employeeCode: u.empCode,
        department: u.dept,
        designation: u.designation,
        branch: u.branch,
        reportingManagerName: u.manager,
        phone: u.phone,
        shift: 'General Shift (09:30 AM - 06:30 PM)',
        status: 'active',
      },
    });
  }

  // Find employee Jenny Wilson for detailed records
  const jennyEmp = await prisma.employee.findFirst({
    where: { employeeCode: 'EMP-104' },
  });

  if (jennyEmp) {
    // 6. Seed Leave Balances
    const balances = [
      { type: 'CL', name: 'Casual Leave', allocated: 12, used: 3, pending: 1, remaining: 8 },
      { type: 'SL', name: 'Sick Leave', allocated: 10, used: 2, pending: 0, remaining: 8 },
      { type: 'PL', name: 'Privilege Leave', allocated: 18, used: 4, pending: 0, remaining: 14 },
      { type: 'Comp-Off', name: 'Compensatory Off', allocated: 4, used: 1, pending: 0, remaining: 3 },
    ];

    for (const b of balances) {
      await prisma.leaveBalance.upsert({
        where: {
          employeeId_type_year: {
            employeeId: jennyEmp.id,
            type: b.type,
            year: 2026,
          },
        },
        update: b,
        create: {
          companyId: company.id,
          employeeId: jennyEmp.id,
          ...b,
          year: 2026,
        },
      });
    }

    // 7. Seed Sample Leave Request
    const existingLeave = await prisma.leaveRequest.findFirst({
      where: { employeeId: jennyEmp.id },
    });
    if (!existingLeave) {
      await prisma.leaveRequest.create({
        data: {
          companyId: company.id,
          employeeId: jennyEmp.id,
          type: 'Casual Leave (CL)',
          startDate: new Date('2026-09-15'),
          endDate: new Date('2026-09-16'),
          days: 2.0,
          reason: 'Personal family event in native town',
          status: 'pending',
        },
      });
    }

    // 8. Seed Payslips
    const existingPayslip = await prisma.payslip.findFirst({
      where: { employeeId: jennyEmp.id, month: 'August 2026' },
    });
    if (!existingPayslip) {
      await prisma.payslip.create({
        data: {
          companyId: company.id,
          employeeId: jennyEmp.id,
          month: 'August 2026',
          year: 2026,
          grossSalary: 125000,
          basicSalary: 62500,
          hra: 31250,
          conveyance: 5000,
          specialAllowance: 26250,
          pf: 7500,
          pt: 200,
          tds: 8500,
          loanEmi: 0,
          netSalary: 108800,
          status: 'paid',
          paidOn: '2026-08-31',
        },
      });
    }

    // 9. Seed Assets
    const existingAsset = await prisma.asset.findUnique({
      where: { assetCode: 'AST-LPT-901' },
    });
    if (!existingAsset) {
      await prisma.asset.create({
        data: {
          companyId: company.id,
          employeeId: jennyEmp.id,
          assetCode: 'AST-LPT-901',
          name: 'Apple MacBook Pro M3 (16GB, 512GB)',
          category: 'Laptop',
          serialNumber: 'C02G89A2Q05D',
          assignedDate: new Date('2024-03-15'),
          warrantyExpiry: new Date('2027-03-15'),
          status: 'in_use',
        },
      });
    }

    // 10. Seed Tasks
    const existingTask = await prisma.task.findFirst({
      where: { assignedToId: jennyEmp.id },
    });
    if (!existingTask) {
      await prisma.task.create({
        data: {
          companyId: company.id,
          assignedToId: jennyEmp.id,
          title: 'Complete HRMS Dashboard Tech Stack Integration',
          description: 'Connect React Hook Form + Zod and TanStack Query with Express Prisma backend',
          priority: 'urgent',
          dueDate: new Date('2026-09-10'),
          progress: 85,
          completed: false,
          taskType: 'task',
          subtasks: {
            create: [
              { title: 'Update Prisma MySQL schema', done: true },
              { title: 'Implement Node Express REST API', done: true },
              { title: 'Connect TanStack Query hooks', done: false },
            ],
          },
        },
      });
    }
  }

  // 11. Seed ATS Job Openings & Candidates
  const job = await prisma.jobOpening.create({
    data: {
      companyId: company.id,
      title: 'Senior Full Stack Engineer (React + Node.js)',
      department: 'Engineering & Architecture',
      location: 'Bengaluru / Hybrid',
      experience: '4-7 Years',
      vacancies: 3,
      applicantsCount: 48,
      status: 'active',
      salaryRange: '₹24 - 32 LPA',
      candidates: {
        create: [
          {
            companyId: company.id,
            name: 'Pooja Hegde',
            role: 'Senior Full Stack Engineer',
            email: 'pooja.hegde@example.com',
            phone: '+91 99887 76655',
            experience: '5.5 Years',
            source: 'LinkedIn',
            matchScore: 94,
            skills: ['React', 'TypeScript', 'Node.js', 'Express', 'Prisma', 'MySQL'],
            status: 'shortlisted',
            aiRecommendation: 'High match. Proven track record in high-scale SaaS architectures with TypeScript.',
            avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
          },
        ],
      },
    },
  });

  // 12. Seed Audit Log
  await prisma.auditLog.create({
    data: {
      companyId: company.id,
      event: 'system.initialized',
      ipAddress: '127.0.0.1',
      userAgent: 'SeedScript/1.0',
      payload: { status: 'success', message: 'CMK HRMS database initialized with modern technology stack' },
    },
  });

  console.log('✅ Database seeded successfully with demo users, roles, departments, and modules!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
