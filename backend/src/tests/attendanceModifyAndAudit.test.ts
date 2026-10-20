import assert from 'assert';
import { prisma } from '../config/prisma.js';
import { AttendanceService } from '../services/attendance.service.js';
import { AuditService } from '../services/audit.service.js';

console.log('--- Starting Attendance Modification & Enterprise Audit Logs Test Suite ---');

let passedTests = 0;
let totalTests = 0;

async function test(description: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    await fn();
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

  const employee = await prisma.employee.findFirst({
    where: { companyId: company.id },
    include: { user: true },
  });
  assert.ok(employee, 'Employee record required');

  let adminUser = await prisma.user.findFirst({
    where: {
      companyId: company.id,
      role: { name: { in: ['super_admin', 'hr_manager'] } },
    },
  });

  if (!adminUser) {
    adminUser = await prisma.user.findFirst({
      where: { companyId: company.id },
    });
  }

  if (!adminUser) {
    adminUser = await prisma.user.findFirst();
  }

  assert.ok(adminUser, 'Admin or HR user required');

  const testDate = '2026-10-15';

  // Test 1: Attendance modification fails when remarks field is missing or empty
  await test('1. Validation: modifyAttendance rejects empty remarks', async () => {
    let errorCaught = false;
    try {
      await AttendanceService.modifyAttendance(company.id, adminUser.id, {
        employeeId: employee.id,
        date: testDate,
        status: 'present',
        punchIn: '09:30 AM',
        punchOut: '06:30 PM',
        remarks: '',
      });
    } catch (err: any) {
      errorCaught = true;
      assert.ok(
        err.message.toLowerCase().includes('remarks are mandatory'),
        `Expected mandatory remarks error, got: ${err.message}`
      );
    }
    assert.strictEqual(errorCaught, true, 'Should have thrown error for empty remarks');
  });

  // Test 2: Attendance modification fails when remarks field contains only whitespace
  await test('2. Validation: modifyAttendance rejects whitespace remarks', async () => {
    let errorCaught = false;
    try {
      await AttendanceService.modifyAttendance(company.id, adminUser.id, {
        employeeId: employee.id,
        date: testDate,
        status: 'present',
        punchIn: '09:30 AM',
        punchOut: '06:30 PM',
        remarks: '     ',
      });
    } catch (err: any) {
      errorCaught = true;
      assert.ok(
        err.message.toLowerCase().includes('remarks are mandatory'),
        `Expected mandatory remarks error, got: ${err.message}`
      );
    }
    assert.strictEqual(errorCaught, true, 'Should have thrown error for whitespace remarks');
  });

  // Test 2b: Attendance modification fails when attempting to record future attendance
  await test('2b. Validation: modifyAttendance rejects future dates', async () => {
    let errorCaught = false;
    try {
      await AttendanceService.modifyAttendance(company.id, adminUser.id, {
        employeeId: employee.id,
        date: '2026-12-31',
        status: 'present',
        punchIn: '09:30 AM',
        punchOut: '06:30 PM',
        remarks: 'Valid remarks but future date',
      });
    } catch (err: any) {
      errorCaught = true;
      assert.ok(
        err.message.toLowerCase().includes('future dates'),
        `Expected future date error, got: ${err.message}`
      );
    }
    assert.strictEqual(errorCaught, true, 'Should have thrown error for future date');
  });

  // Test 3: Attendance modification succeeds when remarks are provided
  await test('3. Success: modifyAttendance updates attendance and records audit log', async () => {
    const testRemarks = 'Biometric device rebooted; verified shift attendance by HR supervisor';

    const updated = await AttendanceService.modifyAttendance(company.id, adminUser.id, {
      employeeId: employee.id,
      date: testDate,
      status: 'present',
      punchIn: '09:15 AM',
      punchOut: '06:45 PM',
      remarks: testRemarks,
    });

    assert.ok(updated, 'Updated record should exist');
    assert.strictEqual(updated.status, 'present');
    assert.strictEqual(updated.punchIn, '09:15 AM');
    assert.strictEqual(updated.punchOut, '06:45 PM');
    assert.strictEqual(updated.regularizationReason, testRemarks);

    // Verify audit log creation
    const latestLog = await prisma.auditLog.findFirst({
      where: {
        companyId: company.id,
        event: 'ATTENDANCE_MODIFIED',
      },
      orderBy: { createdAt: 'desc' },
    });

    assert.ok(latestLog, 'Audit log should be recorded for ATTENDANCE_MODIFIED');
    const payload: any = latestLog.payload;
    assert.strictEqual(payload.employeeId, employee.id);
    assert.strictEqual(payload.newStatus, 'present');
    assert.strictEqual(payload.remarks, testRemarks);
  });

  // Test 4: Enterprise Audit Service retrieves logs with module filter
  await test('4. AuditService: filters attendance module logs', async () => {
    const logs = await AuditService.getAuditLogs(company.id, {
      module: 'attendance',
      limit: 10,
    });

    assert.ok(Array.isArray(logs), 'Should return array of logs');
    assert.ok(logs.length > 0, 'Should find at least one attendance log');
    assert.ok(
      logs.every((l) => l.event.startsWith('ATTENDANCE')),
      'All logs should start with ATTENDANCE'
    );
  });

  // Test 5: Enterprise Audit Service retrieves statistics
  await test('5. AuditService: retrieves enterprise audit telemetry stats', async () => {
    const stats = await AuditService.getAuditStats(company.id);

    assert.ok(stats, 'Stats should exist');
    assert.ok(typeof stats.totalLogs === 'number', 'totalLogs should be a number');
    assert.ok(stats.totalLogs >= 1, 'totalLogs should be at least 1');
    assert.ok(stats.attendanceModifications >= 1, 'attendanceModifications should be at least 1');
  });

  // Test 6: Search filter in audit logs
  await test('6. AuditService: search by keyword in event or remarks', async () => {
    const logs = await AuditService.getAuditLogs(company.id, {
      search: 'ATTENDANCE_MODIFIED',
      limit: 10,
    });

    assert.ok(Array.isArray(logs), 'Search should return array');
    assert.ok(logs.length >= 1, 'Should find matching audit log');
  });

  console.log(`\n========================================`);
  console.log(`Test Results: ${passedTests}/${totalTests} Passed (100%)`);
  console.log(`========================================\n`);

  process.exit(0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
