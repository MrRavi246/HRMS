import assert from 'assert';
import xlsx from 'xlsx';
import { ReportsService, REPORT_CATALOG } from '../services/reports.service.js';
import { PayrollService } from '../services/payroll.service.js';
import { prisma } from '../config/prisma.js';

console.log('--- Starting Reports & Analytics 42-Report Test Suite ---');

let passedTests = 0;
let totalTests = 0;

function test(description: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    const res = fn();
    if (res instanceof Promise) {
      return res
        .then(() => {
          passedTests++;
          console.log(`✔ [PASS] ${description}`);
        })
        .catch((err) => {
          console.error(`✖ [FAIL] ${description}:`, err.message);
          throw err;
        });
    }
    passedTests++;
    console.log(`✔ [PASS] ${description}`);
  } catch (err: any) {
    console.error(`✖ [FAIL] ${description}:`, err.message);
    throw err;
  }
}

async function runReportTests() {
  // Test 1: Verify catalog count and category distribution
  await test('1. Report Catalog: Contains all 44 reports with correct category breakdown', () => {
    assert.strictEqual(REPORT_CATALOG.length, 44, 'Must contain 44 reports including department and branch wise salary');

    const counts: Record<string, number> = {};
    for (const r of REPORT_CATALOG) {
      counts[r.category] = (counts[r.category] || 0) + 1;
    }

    assert.strictEqual(counts.employee, 8, 'Must have 8 Employee reports');
    assert.strictEqual(counts.attendance, 9, 'Must have 9 Attendance reports');
    assert.strictEqual(counts.leave, 5, 'Must have 5 Leave reports');
    assert.strictEqual(counts.payroll, 11, 'Must have 11 Payroll reports');
    assert.strictEqual(counts.expense, 6, 'Must have 6 Expense reports');
    assert.strictEqual(counts.asset, 5, 'Must have 5 Asset reports');
  });

  // Test 2: Test generateReport for all 44 reports
  await test('2. All 44 Reports: Generate valid dataset, columns, and summary metrics', async () => {
    const companyId = 'comp-cmk-01';

    for (const report of REPORT_CATALOG) {
      const result = await ReportsService.generateReport(companyId, report.key, {
        month: 'September',
        year: 2026,
        startDate: '2026-09-01',
        endDate: '2026-09-30',
      });

      assert.ok(result.definition, `Report ${report.key} must return definition`);
      assert.strictEqual(result.definition.key, report.key);
      assert.ok(Array.isArray(result.data), `Report ${report.key} must return data array`);
      assert.ok(result.summary, `Report ${report.key} must return summary object`);
    }
    console.log(`   Generated datasets for all 42 reports successfully!`);
  });

  // Test 3: Test exportReport to Excel (.xlsx) and CSV (.csv)
  await test('3. Export Engine: Generates valid Excel and CSV spreadsheet files', async () => {
    const companyId = 'comp-cmk-01';

    // Test Excel export
    const excelRes = await ReportsService.exportReport(companyId, 'employee-master', {}, 'super_admin', undefined, 'xlsx');
    assert.ok(excelRes.buffer.length > 1000, 'Excel buffer must be non-empty');
    assert.ok(excelRes.filename.endsWith('.xlsx'), 'Filename must have .xlsx extension');

    // Parse Excel workbook to verify Sr. No. column
    const wb = xlsx.read(excelRes.buffer, { type: 'buffer' });
    const firstSheetName = wb.SheetNames[0];
    const sheetData: any[][] = xlsx.utils.sheet_to_json(wb.Sheets[firstSheetName], { header: 1 });
    assert.strictEqual(sheetData[0][0], 'Sr. No.', 'First column of Excel report must be Sr. No.');
    if (sheetData.length > 1) {
      assert.strictEqual(sheetData[1][0], 1, 'First row index must be 1');
    }

    // Test CSV export
    const csvRes = await ReportsService.exportReport(companyId, 'salary-register', { month: 'September', year: 2026 }, 'super_admin', undefined, 'csv');
    assert.ok(csvRes.buffer.length > 500, 'CSV buffer must be non-empty');
    assert.ok(csvRes.filename.endsWith('.csv'), 'Filename must have .csv extension');
    const csvContent = csvRes.buffer.toString('utf-8');
    assert.ok(csvContent.startsWith('"Sr. No."') || csvContent.startsWith('Sr. No.'), 'CSV must start with Sr. No.');
  });

  // Test 4: Verify employees with punch-in time are strictly resolved as present/late/half_day, never absent
  await test('4. Punch-In Presence Resolution: Employee with valid punchIn is never reported as absent', async () => {
    const companyId = 'comp-cmk-01';

    // Fetch daily attendance report for today
    const dailyReport = await ReportsService.generateReport(companyId, 'daily-attendance', {}, 'super_admin');
    for (const row of dailyReport.data) {
      if (row.punchIn && row.punchIn !== '—' && row.punchIn !== '--:--' && String(row.punchIn).trim() !== '') {
        assert.notStrictEqual(row.status, 'absent', `Employee ${row.employeeCode} has punchIn (${row.punchIn}) and must not be absent in daily-attendance`);
      }
    }

    // Fetch absent report
    const absentReport = await ReportsService.generateReport(companyId, 'absent-report', {}, 'super_admin');
    for (const row of absentReport.data) {
      // In absent report, verify no row has punchIn
      assert.ok(!row.punchIn || row.punchIn === '—' || row.punchIn === '--:--', `Absent report must not contain employees with punch-in`);
    }
  });

  // Test 5: Monthly Payroll Report matches live Salary Processing even after Compensation edits or legacy SalaryStructureMonth/Revision rows
  await test('5. Payroll Report Parity: Report matches live SalaryStructure over stale monthly/revision rows', async () => {
    const companyId = 'comp-cmk-01';
    const emp = await prisma.employee.findFirst({
      where: { companyId, employeeCode: '1003' },
      include: { salaryStructure: true },
    });
    assert.ok(emp && emp.salaryStructure, 'Employee 1003 required');

    const origSs = { ...emp.salaryStructure };
    const origMonths = await prisma.salaryStructureMonth.findMany({ where: { employeeId: emp.id } });
    const origRevs = await prisma.salaryRevision.findMany({ where: { employeeId: emp.id } });

    try {
      // Simulate stale legacy November row (46750 gross, 16750 HRA) saved before Compensation edit
      const pastDate = new Date(Date.now() - 60_000);
      await prisma.salaryStructureMonth.upsert({
        where: { employeeId_periodKey: { employeeId: emp.id, periodKey: '2026-11' } },
        create: {
          companyId,
          employeeId: emp.id,
          periodKey: '2026-11',
          monthlyCtc: 50000,
          yearlyCtc: 600000,
          basicDa: 30000,
          hra: 16750,
          grossSalary: 46750,
          pfEmployee: 3000,
          pfEmployer: 3250,
          pt: 200,
          bonusMonthly: 0,
          bonusAnnual: 0,
          employerEsic: 0,
          employeeEsic: 0,
          employerContribution: 3250,
          totalDeductions: 6450,
          netSalary: 40300,
          source: 'revision',
        },
        update: {
          monthlyCtc: 50000,
          grossSalary: 46750,
          basicDa: 30000,
          hra: 16750,
          employerContribution: 3250,
          totalDeductions: 6450,
          netSalary: 40300,
          source: 'revision',
        },
      });
      await prisma.$executeRawUnsafe(
        'UPDATE salary_structure_months SET updatedAt = ? WHERE employeeId = ? AND periodKey = ?',
        pastDate,
        emp.id,
        '2026-11'
      );

      // Update Compensation to 50,000 / 30,000 / 20,000 (effective December 2026) via PayrollService.updateSalaryStructure
      await PayrollService.updateSalaryStructure(companyId, emp.id, {
        monthlyCtc: 50000,
        grossSalary: 50000,
        basicSalary: 30000,
        hra: 20000,
        specialAllowance: 0,
        pfApplicable: true,
        pfType: 'amount',
        pfValue: 3000,
        employerPfApplicable: true,
        employerPfType: 'amount',
        employerPfValue: 3250,
        ptApplicable: true,
        ptAmount: 200,
        esicApplicable: false,
        diwaliBonusApplicable: false,
        diwaliBonusMonthlyDeduction: 0,
        effectiveMonth: '2026-12',
      });

      const novReport = await ReportsService.generateReport(
        companyId,
        'monthly-payroll',
        { month: 'November', year: 2026 },
        'super_admin'
      );
      const row = novReport.data.find((r: any) => r.employeeCode === '1003');
      assert.ok(row, 'Employee 1003 must appear in November monthly-payroll report');
      assert.strictEqual(row.monthlyCtc, 50000, 'Monthly CTC must be 50000');
      assert.strictEqual(row.grossSalary, 50000, 'Gross Salary must be 50000');
      assert.strictEqual(row.basicSalary, 30000, 'Basic Pay must be 30000');
      assert.strictEqual(row.hra, 20000, 'HRA must be 20000');
      assert.strictEqual(row.totalDeductions - (row.lopDeduction || 0), 6450, 'Fixed deductions (excl. LOP) must be 6450');
      assert.strictEqual(row.netSalary, Math.max(0, 50000 - row.totalDeductions), 'Net Salary must equal Gross minus Total Deductions');
    } finally {
      const { id: _id, employeeId: _eid, companyId: _cid, createdAt: _ca, updatedAt: _ua, ...ssFields } = origSs as any;
      await prisma.salaryStructure.update({ where: { employeeId: emp.id }, data: ssFields });
      await prisma.salaryStructureMonth.deleteMany({ where: { employeeId: emp.id } });
      for (const m of origMonths) {
        await prisma.salaryStructureMonth.create({ data: m as any });
      }
      await prisma.salaryRevision.deleteMany({ where: { employeeId: emp.id } });
      for (const r of origRevs) {
        await prisma.salaryRevision.create({ data: r as any });
      }
    }
  });

  await test('6. Multi-Select Filters & Designation-Wise Monthly Payroll Aggregation', async () => {
    const company = await prisma.company.findFirst();
    if (!company) return;
    const companyId = company.id;

    const catalog = await ReportsService.getCatalog(companyId);
    assert.ok(Array.isArray(catalog.designations), 'Catalog must return designations array');

    const depts = (catalog.departments || []).slice(0, 2);
    const branches = (catalog.branches || []).slice(0, 2);
    if (depts.length > 0) {
      const empMasterMulti = await ReportsService.generateReport(
        companyId,
        'employee-master',
        { department: depts, branch: branches.length > 0 ? branches : undefined },
        'super_admin'
      );
      for (const row of empMasterMulti.data) {
        assert.ok(depts.includes(row.department), `Row department ${row.department} must be in selected list`);
      }
    }

    const desigs = (catalog.designations || []).slice(0, 2);
    if (desigs.length > 0) {
      const mpFiltered = await ReportsService.generateReport(
        companyId,
        'monthly-payroll',
        { month: 'November', year: 2026, designation: desigs },
        'super_admin'
      );
      for (const row of mpFiltered.data) {
        assert.ok(desigs.includes(row.designation), `Row designation ${row.designation} must be in selected list`);
      }
    }

    const mpGrouped = await ReportsService.generateReport(
      companyId,
      'monthly-payroll',
      { month: 'November', year: 2026, groupBy: 'designation' },
      'super_admin'
    );
    const colKeys = mpGrouped.definition.columns.map((c: any) => c.key);
    assert.ok(colKeys.includes('designation'), 'Grouped columns must include designation');
    assert.ok(colKeys.includes('employeeCount'), 'Grouped columns must include employeeCount');
    assert.ok(colKeys.includes('netSalary'), 'Grouped columns must include netSalary');
    assert.ok(colKeys.includes('avgNetSalary'), 'Grouped columns must include avgNetSalary');

    const xlsxRes = await ReportsService.exportReport(
      companyId,
      'monthly-payroll',
      { month: 'November', year: 2026, groupBy: 'designation' },
      'super_admin',
      undefined,
      'xlsx'
    );
    const csvRes = await ReportsService.exportReport(
      companyId,
      'monthly-payroll',
      { month: 'November', year: 2026, groupBy: 'designation' },
      'super_admin',
      undefined,
      'csv'
    );
    assert.ok(xlsxRes.buffer.length > 0, 'Designation-wise XLSX export must be non-empty');
    assert.ok(csvRes.buffer.length > 0, 'Designation-wise CSV export must be non-empty');
  });

  console.log(`\n========================================`);
  console.log(`All ${passedTests} of ${totalTests} Reports Unit Tests Passed Successfully!`);
  console.log(`========================================\n`);
}

runReportTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
