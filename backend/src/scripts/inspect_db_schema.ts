import { prisma } from '../config/prisma.js';

async function checkColumns() {
  const tables: any = await prisma.$queryRawUnsafe('SHOW TABLES');
  console.log('Tables:', tables);

  const marrCols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM employee_masters LIKE "%marr%"');
  console.log('Columns matching marr in employee_masters:', marrCols);

  const dobCols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM employee_masters LIKE "%birth%"');
  console.log('Columns matching birth in employee_masters:', dobCols);

  const maritalCols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM employee_masters LIKE "%marital%"');
  console.log('Columns matching marital in employee_masters:', maritalCols);

  const empJoinCols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM employees LIKE "%join%"');
  console.log('Columns matching join in employees:', empJoinCols);

  const empDobCols: any = await prisma.$queryRawUnsafe('SHOW COLUMNS FROM employees LIKE "%birth%"');
  console.log('Columns matching birth in employees:', empDobCols);

  // Sample data check:
  const countWithDob = await prisma.employeeMaster.count({
    where: { dateOfBirth: { not: null } },
  });
  const countWithMarital = await prisma.employeeMaster.count({
    where: { maritalStatus: { not: null } },
  });
  const totalMasters = await prisma.employeeMaster.count();
  const totalEmployees = await prisma.employee.count({ where: { status: 'active' } });

  console.log({
    totalActiveEmployees: totalEmployees,
    totalMasters,
    countWithDob,
    countWithMarital,
  });

  const sampleMasters = await prisma.employeeMaster.findMany({
    take: 5,
    select: {
      employeeId: true,
      dateOfBirth: true,
      maritalStatus: true,
    },
  });
  console.log('Sample Master records:', sampleMasters);

  await prisma.$disconnect();
}

checkColumns().catch((e) => {
  console.error(e);
  process.exit(1);
});
