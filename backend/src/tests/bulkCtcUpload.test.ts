import assert from 'assert';
import xlsx from 'xlsx';
import { BulkCtcUploadService, FileParsedRow } from '../services/bulkCtcUpload.service.js';

console.log('--- Starting Bulk CTC Upload Test Suite ---');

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

async function runAllTests() {
  // TEST 1: Header Detection with 1-row header
  await test('1. Header detection: Detects standard 1-row header', () => {
    const rows = [
      ['Employee Code*', 'Employee Name', 'Branch', 'Department', 'CTC (Monthly)*', 'Basic*', 'HRA'],
      ['1001', 'John Doe', 'Head Office', 'Tech', 50000, 30000, 15000],
    ];
    const { headerIndex, columnMap } = BulkCtcUploadService.detectHeaderRowIndex(rows);
    assert.strictEqual(headerIndex, 0, 'Header should be at row index 0');
    assert.strictEqual(columnMap.employeeCode, 0, 'employeeCode should be column 0');
    assert.strictEqual(columnMap.ctc, 4, 'ctc should be column 4');
    assert.strictEqual(columnMap.basic, 5, 'basic should be column 5');
  });

  // TEST 2: Header Detection with offset / 2-row header (like real sample file)
  await test('2. Header detection: Detects header row preceded by empty and title rows (within first 10 rows)', () => {
    const rows = [
      [],
      ['Employee Details', null, null, null, 'Total Gross', 'Deductions'],
      ['Code', 'Employee Name', 'Branch', 'Department', 'Designation', 'CTC ', 'Basic', 'H.R.A', 'Other Allowance', 'PF employee', 'PF Employer ', 'P.Tax'],
      ['12', 'Ronak Chavda', 'Head Office', 'ACCOUNT', 'SR EXECUTIVE', 36500, 25200, 11300, 0, 0, 0, 200],
    ];
    const { headerIndex, columnMap } = BulkCtcUploadService.detectHeaderRowIndex(rows);
    assert.strictEqual(headerIndex, 2, 'Header should be at row index 2');
    assert.strictEqual(columnMap.employeeCode, 0, 'employeeCode should be column 0');
    assert.strictEqual(columnMap.ctc, 5, 'ctc should be column 5');
    assert.strictEqual(columnMap.basic, 6, 'basic should be column 6');
    assert.strictEqual(columnMap.hra, 7, 'hra should be column 7');
  });

  // TEST 3: Column Alias Mapping (case-insensitive & trimmed)
  await test('3. Alias mapping: Correctly maps diverse real-world column aliases', () => {
    const aliasesTestRow = [
      ['  EMP CODE  ', 'Staff Name', 'LOCATION', 'DEPT.', 'Monthly Wage', 'Basic Pay', 'H.R.A.', 'Special Allowance', 'EPF', 'PF ER', 'P.Tax.', 'Income Tax', 'Diwali Bonus'],
    ];
    const { headerIndex, columnMap } = BulkCtcUploadService.detectHeaderRowIndex(aliasesTestRow);
    assert.strictEqual(headerIndex, 0);
    assert.strictEqual(columnMap.employeeCode, 0);
    assert.strictEqual(columnMap.employeeName, 1);
    assert.strictEqual(columnMap.branch, 2);
    assert.strictEqual(columnMap.department, 3);
    assert.strictEqual(columnMap.ctc, 4);
    assert.strictEqual(columnMap.basic, 5);
    assert.strictEqual(columnMap.hra, 6);
    assert.strictEqual(columnMap.otherAllowance, 7);
    assert.strictEqual(columnMap.pfEmployee, 8);
    assert.strictEqual(columnMap.pfEmployer, 9);
    assert.strictEqual(columnMap.pt, 10);
    assert.strictEqual(columnMap.tds, 11);
    assert.strictEqual(columnMap.bonus, 12);
  });

  // TEST 4: Total-row and formula summary row skipping
  await test('4. Total row skipping: Skips blank codes, "TOTAL", and formula summary rows', () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA'],
      ['101', 'Alice Smith', 40000, 24000, 10000],
      ['102', 'Bob Jones', 50000, 30000, 12500],
      [null, null, 90000, 54000, 22500], // Blank summary row
      ['TOTAL', 'Summary', 90000, 54000, 22500], // Explicit TOTAL row
      ['Grand Total', '', 90000, 54000, 22500], // Grand Total row
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const { rows } = BulkCtcUploadService.parseWorkbook(buffer);
    assert.strictEqual(rows.length, 2, 'Only the 2 actual employees should be parsed');
    assert.strictEqual(rows[0].employeeCode, '101');
    assert.strictEqual(rows[1].employeeCode, '102');
  });

  // TEST 5: Worker sheet parsing and Monthly mapping
  await test('5. Worker sheet parsing: Uses "Monthly" column as CTC for worker rows', () => {
    const wb = xlsx.utils.book_new();
    const workerData = [
      ['Code', 'Employee Name', 'Branch', 'Department', 'Designation', 'Per day ', 'Monthly '],
      ['W-01', 'Ramesh Worker', 'Factory', 'PRODUCTION', 'HELPER', 500, 13000],
      ['W-02', 'Suresh Worker', 'Factory', 'PRODUCTION', 'HELPER', 600, 15600],
    ];
    const ws = xlsx.utils.aoa_to_sheet(workerData);
    xlsx.utils.book_append_sheet(wb, ws, 'Worker');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const { rows } = BulkCtcUploadService.parseWorkbook(buffer);
    assert.strictEqual(rows.length, 2);
    assert.strictEqual(rows[0].employeeCode, 'W-01');
    assert.strictEqual(rows[0].ctc, 13000, 'Monthly column should be mapped to CTC');
    assert.strictEqual(rows[0].employeeType, 'Worker');
    assert.strictEqual(rows[1].employeeCode, 'W-02');
    assert.strictEqual(rows[1].ctc, 15600);
  });

  // TEST 6: Duplicate code detection in file
  await test('6. Duplicate detection: Flags duplicate codes across rows as errors', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA'],
      ['12', 'Ronak Chavda', 36500, 25200, 11300],
      ['12', 'Ronak Duplicate', 38000, 26000, 12000], // Duplicate code
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const result = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'test.xlsx', 'next_month');
    const duplicateErrors = result.issues.filter((i) => i.type === 'error' && i.message.includes('Duplicate'));
    assert.strictEqual(duplicateErrors.length, 2, 'Both duplicate rows should be flagged with an error');
    assert.strictEqual(result.matched.length, 0, 'Duplicate rows should not be accepted as matched');
  });

  // TEST 7: Breakdown sum warning and Name mismatch warning
  await test('7. Validation warnings: Warns on breakdown mismatch & DB name difference without blocking match', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA', 'Other Allowance'],
      ['12', 'Different Name In File', 36500, 20000, 10000, 2000], // Sum = 32000 vs CTC = 36500, Name differs from Ronak Rajeshbhai Chavda
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const result = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'test.xlsx', 'next_month');
    assert.strictEqual(result.matched.length, 1, 'Row should still match because warnings do not block match');
    assert.strictEqual(result.matched[0].code, '12');

    const warnings = result.issues.filter((i) => i.type === 'warning');
    const hasSumWarning = warnings.some((w) => w.message.includes('differs from CTC'));
    const hasNameWarning = warnings.some((w) => w.message.includes('differs from database name'));
    assert.ok(hasSumWarning, 'Should have breakdown mismatch warning');
    assert.ok(hasNameWarning, 'Should have name discrepancy warning');
  });

  // TEST 8: Reconciliation - Not in system & Missing from file
  await test('8. Reconciliation: Accurately identifies unmapped file rows and missing system employees', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA'],
      ['UNKNOWN-999', 'Ghost Employee', 40000, 24000, 10000],
      ['12', 'Ronak Rajeshbhai Chavda', 36500, 25200, 11300],
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const result = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'test.xlsx', 'next_month');
    assert.strictEqual(result.notInSystem.length, 1, 'UNKNOWN-999 should be in notInSystem');
    assert.strictEqual(result.notInSystem[0].code, 'UNKNOWN-999');

    assert.ok(result.missingFrom.length > 50, 'All other DB employees should be listed in missingFrom');
    assert.ok(result.missingFrom[0].isActive, 'Active employees should be prioritized at the top of missingFrom');
  });

  // TEST 9: Real Sample File Compatibility (`Employee CTC (2).xlsx`)
  await test('9. Real sample file: Successfully parses and scans "Employee CTC (2).xlsx"', async () => {
    const fs = await import('fs');
    const samplePath = fs.existsSync('./Employee CTC (2).xlsx') ? './Employee CTC (2).xlsx' : '../Employee CTC (2).xlsx';
    const sampleBuffer = fs.readFileSync(samplePath);

    const result = await BulkCtcUploadService.scanFile('comp-cmk-01', sampleBuffer, 'Employee CTC (2).xlsx', 'next_month');
    assert.ok(result.summary.rowsInFile > 100, `Should parse over 100 rows, found: ${result.summary.rowsInFile}`);
    assert.ok(result.summary.matchedCount > 0, `Should match DB employees, found: ${result.summary.matchedCount}`);
    console.log(`   Sample file scan summary: ${result.summary.rowsInFile} rows, ${result.summary.matchedCount} matched, ${result.summary.missingFromCount} missing from file, ${result.summary.notInSystemCount} not in system, ${result.summary.errorCount} errors`);
  });

  // TEST 10: Mode logic & Payroll lock protection for "all_time" mode
  await test('10. Payroll lock protection: Blocks "all_time" mode when past processed payroll records exist', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA'],
      ['12', 'Ronak Rajeshbhai Chavda', 36500, 25200, 11300],
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const scanResult = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'lock_test.xlsx', 'all_time');

    let errorThrown = false;
    try {
      await BulkCtcUploadService.applyBulkUpload('comp-cmk-01', scanResult.token, 'all_time');
    } catch (err: any) {
      errorThrown = true;
      assert.ok(err.message.includes('Cannot apply CTC for "All Time"'), 'Should report blocked all_time application');
      assert.ok(err.message.includes('September 2026') || err.message.includes('Payroll records already locked'), 'Should list affected months');
    }
    assert.ok(errorThrown, 'Should throw error blocking all_time when locked payroll exists');
  });

  // TEST 11: Mode next_month applies revisions successfully
  await test('11. Apply mode "next_month": Successfully applies revision for 1st of next month in atomic transaction', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA', 'Other Allowance'],
      ['12', 'Ronak Rajeshbhai Chavda', 37000, 22200, 9250, 5550],
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const scanResult = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'apply_test.xlsx', 'next_month');
    const applyResult = await BulkCtcUploadService.applyBulkUpload('comp-cmk-01', scanResult.token, 'next_month');

    assert.strictEqual(applyResult.appliedCount, 1, 'Should apply 1 record');
    assert.strictEqual(applyResult.mode, 'next_month');
  });

  // TEST 12: Mode current_month applies revisions successfully without being blocked
  await test('12. Apply mode "current_month": Successfully applies revision for 1st of current month without lock failure', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC', 'Basic', 'HRA', 'Other Allowance'],
      ['12', 'Ronak Rajeshbhai Chavda', 38000, 22800, 9500, 5700],
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Staff');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const scanResult = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'apply_current_test.xlsx', 'current_month');
    const applyResult = await BulkCtcUploadService.applyBulkUpload('comp-cmk-01', scanResult.token, 'current_month');

    assert.strictEqual(applyResult.appliedCount, 1, 'Should apply 1 record');
    assert.strictEqual(applyResult.mode, 'current_month');
    assert.ok(applyResult.message.includes('Successfully applied CTC structure revisions'));
  });

  // TEST 13: File with only 'CTC' column (like user screenshot: 27000, 49000...)
  await test('13. User File Excerpt: File with only "CTC" column counts value as Monthly CTC / Gross Salary', async () => {
    const wb = xlsx.utils.book_new();
    const sheetData = [
      ['Code', 'Employee Name', 'CTC'],
      ['12', 'Ronak Rajeshbhai Chavda', 27000],
    ];
    const ws = xlsx.utils.aoa_to_sheet(sheetData);
    xlsx.utils.book_append_sheet(wb, ws, 'Sheet1');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const scanResult = await BulkCtcUploadService.scanFile('comp-cmk-01', buffer, 'ctc_only.xlsx', 'next_month');
    assert.strictEqual(scanResult.matched.length, 1, 'Should match employee 12');
    const row = scanResult.matched[0];
    assert.strictEqual(row.newCtc, 27000, 'newCtc should be 27000 (Monthly CTC / Gross Salary)');
    assert.strictEqual(row.newBasic, Math.round(27000 * 0.6), 'Basic should default to 60% of Monthly CTC/Gross (16200)');
    assert.strictEqual(row.hra, 27000 - row.newBasic, 'HRA should be remainder of Monthly CTC/Gross (10800)');
    assert.strictEqual(row.newBasic + row.hra, 27000, 'Basic + HRA must equal 27000');
    // Check that there is no breakdown sum warning
    const sumWarnings = scanResult.issues.filter((i) => i.type === 'warning' && i.message.includes('differs from CTC'));
    assert.strictEqual(sumWarnings.length, 0, 'Should have no breakdown sum warning for single CTC column');
  });

  console.log(`\n========================================`);
  console.log(`All ${passedTests} of ${totalTests} Bulk CTC Unit Tests Passed Successfully!`);
  console.log(`========================================\n`);
}

runAllTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
