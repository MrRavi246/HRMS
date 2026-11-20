import assert from 'assert';
import xlsx from 'xlsx';
import { ReportsService, REPORT_CATALOG } from '../services/reports.service.js';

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

  console.log(`\n========================================`);
  console.log(`All ${passedTests} of ${totalTests} Reports Unit Tests Passed Successfully!`);
  console.log(`========================================\n`);
}

runReportTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
