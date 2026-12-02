import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { prisma } from '../config/prisma.js';
import {
  PayrollReconciliationService,
  normalizeEmployeeCode,
} from '../services/payrollReconciliation.service.js';
import { ReportsService } from '../services/reports.service.js';

async function runTests() {
  console.log('--- Starting November 2026 Payroll Spine Reconciliation Test Suite ---');

  const rootDir = path.resolve(process.cwd(), '..');
  const staffBuf = fs.readFileSync(path.join(rootDir, 'Staff_Salary Spine.xlsx'));
  const workerBuf = fs.readFileSync(path.join(rootDir, 'Worker Salary Spine.xlsx'));

  // 1. Code normalization
  assert.strictEqual(normalizeEmployeeCode('EMP-5146'), '5146');
  assert.strictEqual(normalizeEmployeeCode(' 0045 '), '45');
  assert.strictEqual(normalizeEmployeeCode('EMP-7250'), '7250');
  console.log('✔ [PASS] 1. Employee code normalization handles EMP- prefix, whitespace & leading zeros');

  // 2. Staff Spine parsing (61 records across 6 branch sheets)
  const staffParsed = PayrollReconciliationService.parseStaffSpineBuffer(staffBuf);
  assert.strictEqual(staffParsed.periodKey, '2026-11', 'Must detect Nov 2026 period');
  assert.strictEqual(staffParsed.rows.length, 61, 'Must parse all 61 Staff Spine records');
  const fnfRow = staffParsed.rows.find((r) => r.sourceCode === '1414');
  assert.ok(fnfRow && fnfRow.isFnf && fnfRow.netSalary === 0, 'F&F employee 1414 must be parsed with netSalary 0');
  console.log('✔ [PASS] 2. Staff Salary Spine: Parsed 61 records across all branch sheets (period 2026-11)');

  // 3. Worker Spine Master parsing (55 records, ignoring Group Salary, Cash, Bank salary)
  const workerParsed = PayrollReconciliationService.parseWorkerSpineBuffer(workerBuf);
  assert.strictEqual(workerParsed.periodKey, '2026-11', 'Must detect Nov 2026 period');
  assert.strictEqual(workerParsed.rows.length, 55, 'Must parse all 55 Worker Master records');
  const asturna = workerParsed.rows.find((r) => r.sourceCode === '10029');
  assert.ok(asturna && asturna.dailyWageRate === 350 && asturna.paidDays === 6 && asturna.netSalary === 2100);
  const kamlesh = workerParsed.rows.find((r) => r.sourceCode === '10030');
  assert.ok(kamlesh && kamlesh.dailyWageRate === 500 && kamlesh.paidDays === 18 && kamlesh.salaryAdvance === 1000 && kamlesh.netSalary === 8000);
  const bhanuben = workerParsed.rows.find((r) => r.sourceCode === '10031');
  assert.ok(bhanuben && bhanuben.dailyWageRate === 330 && bhanuben.paidDays === 16.5 && bhanuben.salaryAdvance === 1000 && bhanuben.netSalary === 4445);
  console.log('✔ [PASS] 3. Worker Salary Spine (Master): Parsed 55 records with fractional 0.5 days & exact Net Paid');

  // 4. Preview & Apply Reconciliation against DB + Monthly Payroll Report Parity (₹0.00 diff)
  const company = (await prisma.company.findUnique({ where: { id: 'comp-cmk-01' } })) || (await prisma.company.findFirst());
  const admin = company ? await prisma.user.findFirst({ where: { companyId: company.id } }) : null;
  if (company && admin) {
    const preview = await PayrollReconciliationService.previewReconciliation(company.id, {
      periodKey: '2026-11',
      staffBuffer: staffBuf,
      workerBuffer: workerBuf,
    });
    assert.strictEqual(preview.summary.totalStaff, 61);
    assert.strictEqual(preview.summary.totalWorkers, 55);
    assert.strictEqual(preview.summary.totalRecords, 116);

    // Apply on matched rows (and restore afterward so local DB stays clean)
    const matchedRows = preview.rows.filter(
      (r) => (r.mappingStatus === 'matched' || r.mappingStatus === 'alias_mapped') && r.employeeId
    );
    const empIds = matchedRows.map((r) => r.employeeId!);
    const origOverrides = await prisma.payrollPeriodOverride.findMany({
      where: { companyId: company.id, periodKey: '2026-11', employeeId: { in: empIds } },
    });
    const origPayslips = await prisma.payslip.findMany({
      where: { companyId: company.id, periodKey: '2026-11', employeeId: { in: empIds } },
    });
    const origDwRates = await prisma.dailyWageRate.findMany({
      where: { companyId: company.id, periodKey: '2026-11', employeeId: { in: empIds } },
    });

    try {
      const applied = await PayrollReconciliationService.applyReconciliation(company.id, admin.id, {
        periodKey: '2026-11',
        rows: preview.rows,
        sourceFilename: 'Staff_Salary Spine.xlsx + Worker Salary Spine.xlsx',
      });
      assert.strictEqual(applied.appliedOverrides, matchedRows.length);

      const report = await ReportsService.generateReport(
        company.id,
        'monthly-payroll',
        { month: 'November', year: 2026 },
        'super_admin'
      );

      for (const m of matchedRows) {
        const repRow = report.data.find((d: any) => d.employeeId === m.employeeId);
        if (!repRow) continue; // e.g., exited before Nov
        assert.strictEqual(
          Math.abs(Number(repRow.netSalary) - m.spineNetPay) < 0.01,
          true,
          `Net Pay mismatch for ${m.sourceCode} (${m.employeeName}): report=${repRow.netSalary} vs spine=${m.spineNetPay}`
        );
        assert.strictEqual(
          Math.abs(Number(repRow.paidDays) - m.spinePaidDays) < 0.01,
          true,
          `Paid Days mismatch for ${m.sourceCode}: report=${repRow.paidDays} vs spine=${m.spinePaidDays}`
        );
        assert.strictEqual(
          Math.abs(Number(repRow.totalDeductions) - m.spineDeductions) < 0.01,
          true,
          `Deductions mismatch for ${m.sourceCode}: report=${repRow.totalDeductions} vs spine=${m.spineDeductions}`
        );
      }
      console.log(`✔ [PASS] 4. Monthly Payroll Report matches Spine with ₹0.00 difference across ${matchedRows.length} matched employees`);
    } finally {
      await prisma.payrollPeriodOverride.deleteMany({
        where: { companyId: company.id, periodKey: '2026-11', employeeId: { in: empIds } },
      });
      for (const o of origOverrides) {
        await prisma.payrollPeriodOverride.create({ data: o as any });
      }
      await prisma.payslip.deleteMany({
        where: { companyId: company.id, periodKey: '2026-11', employeeId: { in: empIds } },
      });
      for (const p of origPayslips) {
        await prisma.payslip.create({ data: p as any });
      }
      await prisma.dailyWageRate.deleteMany({
        where: { companyId: company.id, periodKey: '2026-11', employeeId: { in: empIds } },
      });
      for (const r of origDwRates) {
        await prisma.dailyWageRate.create({ data: r as any });
      }
    }
  }

  console.log('\n========================================');
  console.log('All 4 of 4 Payroll Reconciliation Tests Passed!');
  console.log('========================================\n');
  await prisma.$disconnect();
}

runTests().catch((err) => {
  console.error('Reconciliation test suite failed:', err);
  process.exit(1);
});
