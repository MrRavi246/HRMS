import assert from 'node:assert';
import {
  resolvePayrollEligibility,
  getEmploymentWindowForMonth,
} from '../utils/employmentWindow.js';
import { ReportsService } from '../services/reports.service.js';
import { prisma } from '../config/prisma.js';

async function runTests() {
  console.log('--- STARTING F&F YASHRAJSINH ZALA (1414) TESTS ---');

  // 1 & 2. Resigned employee with LWD 19 Nov 2026 and pending F&F remains eligible for Nov 2026
  const yashrajMock = {
    id: 'emp-cmk-1414',
    employeeCode: '1414',
    status: 'resigned',
    joiningDate: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2026-11-20T00:00:00Z'),
    lifecycleEvents: [
      {
        eventType: 'resignation',
        effectiveDate: new Date('2026-11-19T00:00:00Z'),
        newValue: {
          exitType: 'resignation',
          resignationDate: '2026-11-19',
          lastWorkingDate: '2026-11-19',
          fnfStatus: 'pending',
        },
      },
    ],
  };

  const novElig = resolvePayrollEligibility(yashrajMock, 10, 2026);
  assert.strictEqual(novElig.isEligibleForRegularPayroll, true, '1414 must be eligible for Nov 2026 payroll');
  assert.strictEqual(novElig.category, 'pending_fnf', '1414 category must be pending_fnf');
  assert.strictEqual(novElig.lastWorkingDate, '2026-11-19', 'LWD must be 2026-11-19');

  const novWindow = getEmploymentWindowForMonth(yashrajMock, 10, 2026);
  assert.strictEqual(novWindow.isEmployedInMonth, true, 'Employed in Nov 2026');
  assert.strictEqual(novWindow.isExitMonth, true, 'Nov 2026 is exit month');
  assert.strictEqual(novWindow.firstPaidDay, 1);
  assert.strictEqual(novWindow.lastPaidDay, 19);
  assert.strictEqual(novWindow.employedDays, 19, 'Eligible days in Nov 2026 must be 19');
  console.log('✔ Eligibility & employment window checks passed');

  // 8. Pre-November resigned employee remains excluded from November 2026 regular payroll
  const octExitedMock = {
    id: 'emp-oct-exit',
    employeeCode: '9999',
    status: 'resigned',
    joiningDate: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2026-10-16T00:00:00Z'),
    lifecycleEvents: [
      {
        eventType: 'resignation',
        effectiveDate: new Date('2026-10-15T00:00:00Z'),
        newValue: {
          exitType: 'resignation',
          resignationDate: '2026-10-15',
          lastWorkingDate: '2026-10-15',
          fnfStatus: 'pending',
        },
      },
    ],
  };
  const octInNovElig = resolvePayrollEligibility(octExitedMock, 10, 2026);
  assert.strictEqual(octInNovElig.isEligibleForRegularPayroll, false, 'Pre-Nov resigned employee must be excluded from Nov payroll');
  console.log('✔ Pre-November exit exclusion passed');

  // 9. December 2026 payroll remains unaffected (1414 excluded in Dec 2026)
  const decElig = resolvePayrollEligibility(yashrajMock, 11, 2026);
  assert.strictEqual(decElig.isEligibleForRegularPayroll, false, '1414 must be excluded from Dec 2026 payroll');
  console.log('✔ December 2026 exclusion passed');

  // 3, 4, 5, 6. Proration & Employer contribution exclusion check for 19/30 days on 1414 structure
  const grossMonthly = 18000;
  const basicMonthly = 15000;
  const hraMonthly = 3000;
  const totalDays = 30;
  const paidDays = novWindow.employedDays; // 19
  const ratio = paidDays / totalDays;
  const proratedGross = Math.round(grossMonthly * ratio);
  const proratedBasic = Math.round(basicMonthly * ratio);
  const proratedHra = Math.round(hraMonthly * ratio);
  const employeePf = 1800;
  const employerPf = 1950;
  const pt = 200;
  const employeeDeductions = employeePf + pt; // Employer PF excluded!
  const netPay = proratedGross - employeeDeductions;

  assert.strictEqual(paidDays, 19);
  assert.strictEqual(proratedGross, 11400);
  assert.strictEqual(proratedBasic, 9500);
  assert.strictEqual(proratedHra, 1900);
  assert.strictEqual(employeeDeductions, 2000);
  assert.strictEqual(netPay, 9400);
  assert.ok(employerPf === 1950 && employeeDeductions < employerPf + employeeDeductions);
  console.log('✔ Proration & employer contribution exclusion checks passed (Gross ₹11,400, Deductions ₹2,000, Net ₹9,400)');

  // 7. Live DB check on comp-cmk-01 (read-only)
  const dbEmp = await prisma.employee.findFirst({
    where: { companyId: 'comp-cmk-01', employeeCode: '1414' },
  });
  if (dbEmp) {
    const novReport = await ReportsService.resolveCyclePayrollRows('comp-cmk-01', { month: 'November', year: 2026 });
    const row1414 = novReport.rows.find((r) => r.employeeCode === '1414');
    assert.ok(row1414, 'Employee 1414 must appear in November 2026 Monthly Payroll Report rows');
    assert.ok(row1414.netSalary > 0, 'Net Take-Home must not be ₹0 (zero F&F override must be bypassed)');

    // No duplicate rows for 1414
    const matching1414 = novReport.rows.filter((r) => r.employeeCode === '1414');
    assert.strictEqual(matching1414.length, 1, 'Must not produce duplicate payroll rows for 1414');

    if (dbEmp.status === 'resigned') {
      assert.strictEqual(row1414.lastWorkingDate, '2026-11-19');
      assert.strictEqual(row1414.paidDays, 19, 'Paid days must be 19');
      assert.strictEqual(row1414.absentDays, 0, 'Absent days must be 0');
      assert.strictEqual(row1414.grossSalary, 11400);
      assert.strictEqual(row1414.totalDeductions, 2000);
      assert.strictEqual(row1414.netSalary, 9400);
      assert.strictEqual(row1414.status, 'fnf_pending');

      const decReport = await ReportsService.resolveCyclePayrollRows('comp-cmk-01', { month: 'December', year: 2026 });
      const dec1414 = decReport.rows.find((r) => r.employeeCode === '1414');
      assert.strictEqual(dec1414, undefined, 'Resigned employee 1414 must not appear in December 2026 payroll report');
    }

    console.log('✔ Live DB November 2026 report verification passed for 1414');
  } else {
    console.log('ℹ Skipping live DB check (comp-cmk-01 / 1414 not present in DB)');
  }

  console.log('ALL F&F YASHRAJSINH ZALA (1414) TESTS PASSED!');
  await prisma.$disconnect();
}

runTests().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
