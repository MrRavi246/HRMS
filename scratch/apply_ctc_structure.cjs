const { PrismaClient } = require('../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
const { execSync } = require('child_process');

async function main() {
  console.log('--- STARTING CTC STRUCTURE UPDATE ---');

  // 1. Parse Excel data
  const output = execSync('python3 scratch/parse_excel.py').toString();
  const excelRows = JSON.parse(output);

  // 2. Fetch all DB employees with user and salary structure
  const dbEmps = await prisma.employee.findMany({
    include: { user: true, salaryStructure: true }
  });

  const dbCodeMap = new Map();
  const dbNameMap = new Map();
  for (const e of dbEmps) {
    dbCodeMap.set(String(e.employeeCode).trim().toLowerCase(), e);
    dbNameMap.set(String(e.user.name).trim().toLowerCase(), e);
  }

  let updatedCount = 0;
  let createdCount = 0;
  const auditLog = [];

  for (const r of excelRows) {
    const d = r.data;
    const code = d.B ? String(d.B).trim() : '';
    const name = d.C ? String(d.C).trim() : '';
    if (!code && !name) continue;

    let emp = dbCodeMap.get(code.toLowerCase());
    if (!emp) {
      emp = dbNameMap.get(name.toLowerCase());
    }

    if (!emp) {
      continue; // Unmatched rows will be documented in the markdown file
    }

    const basicSalary = parseFloat(d.R || '0');
    const hra = parseFloat(d.S || '0');
    const specialAllowance = parseFloat(d.T || '0');
    const grossSalary = parseFloat(d.V || '0');
    let ctc = parseFloat(d.AQ || '0');
    const ctcPm = parseFloat(d.AR || '0');
    if (ctc === 0 && ctcPm > 0) {
      ctc = ctcPm * 12;
    }

    const pfValue = parseFloat(d.W || '0');
    const pfApplicable = pfValue > 0;
    const esicValue = parseFloat(d.X || '0');
    const esicApplicable = esicValue > 0;
    const ptValue = parseFloat(d.Y || '0');
    const ptApplicable = ptValue > 0;
    const tdsMonthly = parseFloat(d.Z || '0');
    const diwaliBonusMonthlyDeduction = Math.round(basicSalary * 0.0833);

    const structureData = {
      companyId: emp.companyId,
      employeeId: emp.id,
      ctc,
      grossSalary,
      basicSalary,
      hra,
      conveyance: 0,
      specialAllowance,
      pfApplicable,
      pfType: 'amount',
      pfValue,
      esicApplicable,
      ptApplicable,
      tdsMonthly,
      diwaliBonusApplicable: true,
      diwaliBonusType: 'percentage',
      diwaliBonusValue: 8.33,
      diwaliBonusMonthlyDeduction,
    };

    if (emp.salaryStructure) {
      await prisma.salaryStructure.update({
        where: { employeeId: emp.id },
        data: structureData,
      });
      updatedCount++;
    } else {
      await prisma.salaryStructure.create({
        data: structureData,
      });
      createdCount++;
    }

    auditLog.push({
      code: emp.employeeCode,
      name: emp.user.name,
      grossSalary,
      basicSalary,
      hra,
      specialAllowance,
      ctc,
      pfValue,
      ptValue,
      tdsMonthly,
    });
  }

  // Handle special dual-admin record for Ghanshyambhai Chovatiya (DIR-111) if present
  const dir111 = await prisma.employee.findFirst({
    where: { employeeCode: 'DIR-111' },
    include: { salaryStructure: true }
  });
  if (dir111) {
    const dirData = {
      companyId: dir111.companyId,
      employeeId: dir111.id,
      ctc: 5398200,
      grossSalary: 448050,
      basicSalary: 225000,
      hra: 150000,
      conveyance: 0,
      specialAllowance: 73050,
      pfApplicable: true,
      pfType: 'amount',
      pfValue: 1800,
      esicApplicable: false,
      ptApplicable: true,
      tdsMonthly: 45000,
      diwaliBonusApplicable: true,
      diwaliBonusType: 'percentage',
      diwaliBonusValue: 8.33,
      diwaliBonusMonthlyDeduction: Math.round(225000 * 0.0833),
    };
    if (dir111.salaryStructure) {
      await prisma.salaryStructure.update({
        where: { employeeId: dir111.id },
        data: dirData,
      });
    } else {
      await prisma.salaryStructure.create({
        data: dirData,
      });
    }
    updatedCount++;
    console.log('Synchronized Director CTC for DIR-111 (Ghanshyambhai Chovatiya)');
  }

  console.log(`\nSUCCESS: Updated ${updatedCount} salary structures, Created ${createdCount} new structures.`);

  // 3. Update existing September 2026 payslips to match new CTC structures
  console.log('\n--- RECALCULATING EXISTING PAYSLIPS FOR UPDATED EMPLOYEES ---');
  const payslips = await prisma.payslip.findMany({
    include: {
      employee: {
        include: { salaryStructure: true }
      }
    }
  });

  let updatedPayslipCount = 0;
  for (const p of payslips) {
    const struct = p.employee?.salaryStructure;
    if (!struct || struct.grossSalary <= 0) continue;

    const basicSalary = struct.basicSalary;
    const hra = struct.hra;
    const conveyance = struct.conveyance;
    const specialAllowance = struct.specialAllowance;
    const grossSalary = basicSalary + hra + conveyance + specialAllowance;

    const pf = struct.pfApplicable ? (struct.pfType === 'amount' ? struct.pfValue : Math.round(Math.min(basicSalary, 15000) * 0.12)) : 0;
    const esic = struct.esicApplicable ? Math.round(grossSalary * 0.0075) : 0;
    const pt = struct.ptApplicable ? (grossSalary >= 15000 ? 200 : 0) : 0;
    const tds = struct.tdsMonthly || 0;
    const diwaliBonusDeduction = struct.diwaliBonusApplicable ? Math.round(basicSalary * 0.0833) : 0;
    const totalDeductions = pf + esic + pt + tds + diwaliBonusDeduction + (p.loanEmi || 0) + (p.lopDeduction || 0);
    const netSalary = Math.max(0, Math.round(grossSalary - totalDeductions));

    await prisma.payslip.update({
      where: { id: p.id },
      data: {
        grossSalary,
        basicSalary,
        hra,
        conveyance,
        specialAllowance,
        pf,
        esic,
        pt,
        tds,
        diwaliBonusDeduction,
        totalDeductions,
        netSalary,
      }
    });
    updatedPayslipCount++;
  }

  console.log(`Updated ${updatedPayslipCount} payslips with authentic CTC breakdowns.`);

  await prisma.$disconnect();
}

main().catch(console.error);
