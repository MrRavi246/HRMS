import { prisma } from '../config/prisma.js';

async function main() {
  const companies = await prisma.company.findMany({
    select: { id: true, name: true, slug: true, status: true },
  });
  console.log('COMPANIES IN DB:', JSON.stringify(companies, null, 2));

  const employees = await prisma.employee.findMany({
    take: 5,
    select: {
      id: true,
      employeeCode: true,
      companyId: true,
      status: true,
      user: { select: { name: true, email: true } },
    },
  });
  console.log('SAMPLE EMPLOYEES:', JSON.stringify(employees, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
