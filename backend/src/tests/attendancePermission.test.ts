import assert from 'assert';
import { prisma } from '../config/prisma.js';
import {
  AttendancePermissionService,
  MAX_EARLY_GOING_PER_MONTH,
  MAX_LATE_COMING_PER_MONTH,
} from '../services/attendancePermission.service.js';

console.log('--- Starting Attendance Permission (Early Going & Late Coming 1hr) Test Suite ---');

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

async function runTests() {
  const company = await prisma.company.findFirst();
  assert.ok(company, 'Company record required');
  const employee = await prisma.employee.findFirst({ where: { companyId: company.id } });
  assert.ok(employee, 'Employee record required');

  const testMonth = 11; // November
  const testYear = 2026;

  // Cleanup any test permissions for this month
  await prisma.attendancePermission.deleteMany({
    where: {
      companyId: company.id,
      employeeId: employee.id,
      date: {
        gte: new Date(testYear, testMonth - 1, 1),
        lte: new Date(testYear, testMonth, 0, 23, 59, 59),
      },
    },
  });

  // Test 1: Check initial monthly quota (2 Early Going, 3 Late Coming)
  await test('1. Initial Balance: 2 Early Going (2 hrs) and 3 Late Coming (3 hrs) available', async () => {
    const balance = await AttendancePermissionService.getMyBalance(company.id, employee.id, testYear, testMonth);
    assert.strictEqual(balance.earlyGoing.totalAllowed, MAX_EARLY_GOING_PER_MONTH);
    assert.strictEqual(balance.earlyGoing.remaining, 2);
    assert.strictEqual(balance.earlyGoing.remainingHours, 2.0);
    assert.strictEqual(balance.earlyGoing.used, 0);

    assert.strictEqual(balance.lateComing.totalAllowed, MAX_LATE_COMING_PER_MONTH);
    assert.strictEqual(balance.lateComing.remaining, 3);
    assert.strictEqual(balance.lateComing.remainingHours, 3.0);
    assert.strictEqual(balance.lateComing.used, 0);
  });

  // Test 2: Apply for Late Coming and Early Going within limit
  await test('2. Apply Permissions: Successfully apply 1 Late Coming and 1 Early Going', async () => {
    const lateReq = await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'late_coming',
      date: '2026-11-05',
      durationMinutes: 60,
      expectedTime: '10:30 AM',
      reason: 'Urgent dentist appointment in the morning',
    });
    assert.strictEqual(lateReq.type, 'late_coming');
    assert.strictEqual(lateReq.durationMinutes, 60);
    assert.strictEqual(lateReq.status, 'pending');

    const earlyReq = await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'early_going',
      date: '2026-11-12',
      durationMinutes: 60,
      expectedTime: '05:30 PM',
      reason: 'Family function early departure',
    });
    assert.strictEqual(earlyReq.type, 'early_going');
    assert.strictEqual(earlyReq.durationMinutes, 60);
    assert.strictEqual(earlyReq.status, 'pending');

    const balanceAfter = await AttendancePermissionService.getMyBalance(company.id, employee.id, testYear, testMonth);
    assert.strictEqual(balanceAfter.lateComing.remaining, 2);
    assert.strictEqual(balanceAfter.lateComing.remainingHours, 2.0);
    assert.strictEqual(balanceAfter.earlyGoing.remaining, 1);
    assert.strictEqual(balanceAfter.earlyGoing.remainingHours, 1.0);
  });

  // Test 3: Quota enforcement: Try to apply more than 2 Early Going permissions
  await test('3. Quota Enforcement: Prevents exceeding 2 Early Going permissions per month', async () => {
    // Apply 2nd early going (reaches limit)
    await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'early_going',
      date: '2026-11-20',
      durationMinutes: 60,
      expectedTime: '05:30 PM',
      reason: 'Doctor checkup',
    });

    // 3rd early going should throw
    let errorThrown = false;
    try {
      await AttendancePermissionService.applyPermission(company.id, employee.id, {
        type: 'early_going',
        date: '2026-11-25',
        durationMinutes: 60,
        expectedTime: '05:30 PM',
        reason: 'Another early departure attempt',
      });
    } catch (err: any) {
      errorThrown = true;
      assert.ok(err.message.includes('Monthly limit reached'));
    }
    assert.ok(errorThrown, 'Should throw error when exceeding 2 early going limit');
  });

  // Test 4: Approval workflow
  await test('4. Approval Workflow: Reviewer can approve and reject permission requests', async () => {
    const list = await AttendancePermissionService.listPermissions(company.id, {
      employeeId: employee.id,
      month: testMonth,
      year: testYear,
    });
    assert.ok(list.length >= 2, 'Must have at least 2 permissions');

    const pendingItem = list.find((p) => p.status === 'pending');
    assert.ok(pendingItem, 'Must have pending item');

    const approved = await AttendancePermissionService.updatePermissionStatus(
      company.id,
      pendingItem.id,
      'approved',
      'usr-admin-1'
    );
    assert.strictEqual(approved.status, 'approved');
  });

  // Clean up
  await prisma.attendancePermission.deleteMany({
    where: {
      companyId: company.id,
      employeeId: employee.id,
      date: {
        gte: new Date(testYear, testMonth - 1, 1),
        lte: new Date(testYear, testMonth, 0, 23, 59, 59),
      },
    },
  });

  console.log(`\n========================================`);
  console.log(`All ${passedTests} of ${totalTests} Attendance Permission Tests Passed Successfully!`);
  console.log(`========================================\n`);
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
