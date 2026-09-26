import { PrismaClient } from '../backend/prisma/generated/client/index.js';

const prisma = new PrismaClient();

async function seedLeaves() {
  console.log('Seeding rich leaves across departments for September and August 2026...');

  const company = await prisma.company.findFirst();
  if (!company) {
    console.error('No company found');
    return;
  }
  const companyId = company.id;

  // Find employees in various departments
  const employees = await prisma.employee.findMany({
    where: { companyId, status: 'active' },
    include: { user: true },
  });

  console.log(`Found ${employees.length} active employees`);

  // Define some realistic leave records for various employees
  const sampleLeaves = [
    {
      empCode: '1045', // Riddhi Yogesh Puranik (HR)
      type: 'Casual Leave',
      startDate: new Date('2026-09-08'),
      endDate: new Date('2026-09-08'),
      days: 1,
      reason: 'Personal family function and home commitment',
    },
    {
      empCode: '8', // Deshani Nikunj Ashokbhai (Purchase)
      type: 'Sick Leave',
      startDate: new Date('2026-09-11'),
      endDate: new Date('2026-09-12'),
      days: 2,
      reason: 'Seasonal viral flu and rest advised by physician',
    },
    {
      empCode: '2002', // Niraj Yadav (Dispatch)
      type: 'Compensatory Off',
      startDate: new Date('2026-09-18'),
      endDate: new Date('2026-09-18'),
      days: 1,
      reason: 'Comp-off credited against Sunday urgent dispatch clearance',
    },
    {
      empCode: '2', // Malaviya Nitinkumar Vishnubhai (Production)
      type: 'Privilege Leave (Earned Leave)',
      startDate: new Date('2026-09-04'),
      endDate: new Date('2026-09-05'),
      days: 2,
      reason: 'Annual family religious pilgrimage and ancestral village visit',
    },
    {
      empCode: '10003', // Dheeraj Kashyap (Sales)
      type: 'Casual Leave',
      startDate: new Date('2026-09-21'),
      endDate: new Date('2026-09-22'),
      days: 2,
      reason: 'Urgent municipal document registry work in hometown',
    },
    {
      empCode: '10006', // Kiran H (Dispatch)
      type: 'Sick Leave',
      startDate: new Date('2026-09-14'),
      endDate: new Date('2026-09-15'),
      days: 2,
      reason: 'Dental surgery and prescribed antibiotic rest',
    },
    {
      empCode: '10010', // Bijal Chauhan (QC/QA)
      type: 'Privilege Leave (Earned Leave)',
      startDate: new Date('2026-09-09'),
      endDate: new Date('2026-09-10'),
      days: 2,
      reason: 'Sister wedding celebration in Ahmedabad',
    },
    {
      empCode: '10016', // Jainish Khandhar (IT)
      type: 'Casual Leave',
      startDate: new Date('2026-09-23'),
      endDate: new Date('2026-09-23'),
      days: 1,
      reason: 'Passport renewal appointment and biometric interview',
    },
    // August leaves
    {
      empCode: '12', // Ronak Chavda (Account)
      type: 'Casual Leave',
      startDate: new Date('2026-08-14'),
      endDate: new Date('2026-08-14'),
      days: 1,
      reason: 'Long weekend family trip before Independence Day',
    },
    {
      empCode: '1045', // Riddhi Puranik
      type: 'Privilege Leave (Earned Leave)',
      startDate: new Date('2026-08-20'),
      endDate: new Date('2026-08-21'),
      days: 2,
      reason: 'Annual health checkup and travel',
    },
  ];

  for (const sl of sampleLeaves) {
    const emp = employees.find((e) => e.employeeCode === sl.empCode);
    if (!emp) continue;

    const existing = await prisma.leaveRequest.findFirst({
      where: {
        companyId,
        employeeId: emp.id,
        startDate: sl.startDate,
      },
    });

    if (!existing) {
      await prisma.leaveRequest.create({
        data: {
          companyId,
          employeeId: emp.id,
          type: sl.type,
          startDate: sl.startDate,
          endDate: sl.endDate,
          days: sl.days,
          reason: sl.reason,
          status: 'approved',
          managerApprovalStatus: 'approved',
          hrApprovalStatus: 'approved',
          appliedOn: new Date(sl.startDate.getTime() - 4 * 24 * 60 * 60 * 1000),
        },
      });
      console.log(`Created approved leave for ${emp.user.name} (${sl.empCode}) - ${sl.type}`);
    }
  }

  console.log('Sample leaves seeded successfully.');
}

seedLeaves()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());
