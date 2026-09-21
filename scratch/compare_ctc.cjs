const { PrismaClient } = require('../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
const { execSync } = require('child_process');

async function main() {
  const dbEmps = await prisma.employee.findMany({
    include: { user: true, salaryStructure: true }
  });

  const output = execSync('python3 scratch/parse_excel.py').toString();
  const excelRows = JSON.parse(output);

  console.log('Total DB Employees:', dbEmps.length);
  console.log('Total Excel Rows with Code/Name:', excelRows.length);

  const dbCodeMap = new Map();
  const dbNameMap = new Map();
  for (const e of dbEmps) {
    dbCodeMap.set(String(e.employeeCode).trim().toLowerCase(), e);
    dbNameMap.set(String(e.user.name).trim().toLowerCase(), e);
  }

  const matched = [];
  const excelNotInDb = [];

  for (const r of excelRows) {
    const d = r.data;
    const code = d.B ? String(d.B).trim() : '';
    const name = d.C ? String(d.C).trim() : '';

    if (!code && !name) continue;

    let emp = dbCodeMap.get(code.toLowerCase());
    let matchType = 'code';
    if (!emp) {
      emp = dbNameMap.get(name.toLowerCase());
      matchType = 'name';
    }

    if (emp) {
      matched.push({ excelRow: r.row, excel: d, dbEmp: emp, matchType });
    } else {
      excelNotInDb.push({ row: r.row, code, name, data: d });
    }
  }

  console.log('Matched in DB:', matched.length);
  console.log('In Excel but NOT in DB:', excelNotInDb.length);
  if (excelNotInDb.length > 0) {
    console.log('\n--- EXCEL EMPLOYEES NOT IN DB ---');
    excelNotInDb.forEach(x => {
      console.log(`Row ${x.row}: Code="${x.code}" | Name="${x.name}" | Dept="${x.data.J}" | Desig="${x.data.K}" | CTC_PA=${x.data.AQ} | Gross=${x.data.V}`);
    });
  }

  const matchedDbIds = new Set(matched.map(m => m.dbEmp.id));
  const dbNotInExcel = dbEmps.filter(e => !matchedDbIds.has(e.id));
  console.log('\nIn DB but NOT in Excel:', dbNotInExcel.length);
  if (dbNotInExcel.length > 0) {
    console.log('\n--- DB EMPLOYEES NOT IN EXCEL ---');
    dbNotInExcel.forEach(e => {
      console.log(`Code="${e.employeeCode}" | Name="${e.user.name}" | Dept="${e.department}" | Desig="${e.designation}"`);
    });
  }

  await prisma.$disconnect();
}

main().catch(console.error);
