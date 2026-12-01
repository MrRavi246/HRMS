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
  const company =
    (await prisma.company.findUnique({ where: { id: 'comp-cmk-01' } })) ||
    (await prisma.company.findFirst());
  assert.ok(company, 'Company record required');

  // Pick an employee with an active department manager
  let employee = await prisma.employee.findFirst({
    where: { companyId: company.id, id: 'emp-cmk-10007' },
  });
  if (!employee) {
    employee = await prisma.employee.findFirst({ where: { companyId: company.id } });
  }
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
  await test('2. Apply Permissions: Successfully apply 1 Late Coming and 1 Early Going with multi-stage status', async () => {
    const lateReq = await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'late_coming',
      date: '2026-11-05',
      durationMinutes: 60,
      expectedTime: '10:30 AM',
      reason: 'Urgent dentist appointment in the morning',
    });
    assert.strictEqual(lateReq.type, 'late_coming');
    assert.strictEqual(lateReq.durationMinutes, 60);
    // Initial status should be pending_manager (or pending_hr if employee is dept manager / skipped)
    assert.ok(['pending_manager', 'pending_hr'].includes(lateReq.status));
    assert.ok(['manager', 'hr'].includes(lateReq.currentStage || ''));

    const earlyReq = await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'early_going',
      date: '2026-11-12',
      durationMinutes: 60,
      expectedTime: '05:30 PM',
      reason: 'Family function early departure',
    });
    assert.strictEqual(earlyReq.type, 'early_going');
    assert.strictEqual(earlyReq.durationMinutes, 60);
    assert.ok(['pending_manager', 'pending_hr'].includes(earlyReq.status));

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

  // Test 4: Two-stage approval workflow (Dept Manager -> HR) with named audit trail
  await test('4. Two-Stage Workflow: Dept Manager approves -> advances to pending_hr -> HR approves -> approved', async () => {
    const list = await AttendancePermissionService.listPermissions(company.id, {
      employeeId: employee.id,
      month: testMonth,
      year: testYear,
    });
    const pendingItem = list.find((p) => p.status === 'pending_manager' || p.status === 'pending');
    assert.ok(pendingItem, 'Must have pending_manager item');

    // Find department manager for applicant's department
    const deptManager = await prisma.user.findFirst({
      where: { id: 'usr-cmk-10003' }, // Dheeraj Kashyap, Dept Manager for SALES_MARKETING
    });
    const superAdmin = await prisma.user.findFirst({
      where: { role: { name: 'super_admin' }, companyId: company.id },
    });
    const hrUser = await prisma.user.findFirst({
      where: { role: { name: { in: ['hr_manager', 'super_admin'] } }, companyId: company.id },
    });

    assert.ok(superAdmin, 'Super admin user required for test');
    assert.ok(hrUser, 'HR user required for test');

    // Test Self-Approval Protection: Applicant cannot approve their own permission
    const applicantUser = await prisma.user.findFirst({ where: { employee: { id: employee.id } } });
    if (applicantUser) {
      let selfApprovalBlocked = false;
      try {
        await AttendancePermissionService.updatePermissionStatus(
          company.id,
          pendingItem.id,
          'approved',
          {
            userId: applicantUser.id,
            name: applicantUser.name,
            role: 'employee',
            employeeId: employee.id,
          }
        );
      } catch (err: any) {
        selfApprovalBlocked = true;
        assert.ok(err.message.includes('NO_SELF_APPROVAL'));
      }
      assert.ok(selfApprovalBlocked, 'Self-approval must be strictly blocked');
    }

    // Stage 1: Department Manager approves (Dheeraj Kashyap)
    const stage1Actor = deptManager || superAdmin;
    const stage1Approved = await AttendancePermissionService.updatePermissionStatus(
      company.id,
      pendingItem.id,
      'approved',
      {
        userId: stage1Actor.id,
        name: stage1Actor.name,
        role: deptManager ? 'department_manager' : 'super_admin',
      },
      undefined,
      'manager_approve',
      'Approved by Department Manager'
    );

    assert.strictEqual(stage1Approved.status, 'pending_hr');
    assert.strictEqual(stage1Approved.currentStage, 'hr');
    assert.strictEqual(stage1Approved.managerApprovalStatus, 'approved');
    assert.strictEqual(stage1Approved.managerApprovedByName, stage1Actor.name);

    // Stage 2: HR Manager / Super Admin gives final approval
    const stage2Approved = await AttendancePermissionService.updatePermissionStatus(
      company.id,
      pendingItem.id,
      'approved',
      {
        userId: hrUser.id,
        name: hrUser.name,
        role: 'hr_manager',
      },
      undefined,
      'hr_approve',
      'Final HR approval granted'
    );

    assert.strictEqual(stage2Approved.status, 'approved');
    assert.strictEqual(stage2Approved.currentStage, 'completed');
    assert.strictEqual(stage2Approved.hrApprovalStatus, 'approved');
    assert.strictEqual(stage2Approved.hrApprovedByName, hrUser.name);
    assert.strictEqual(stage2Approved.approvedByName, hrUser.name);

    // Check AuditLog for the approval trail with names
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        companyId: company.id,
        targetId: pendingItem.id,
      },
      orderBy: { createdAt: 'asc' },
    });
    assert.ok(auditLogs.length >= 2, 'Must have recorded audit log entries for apply and approvals');
    const hrApprovalLog = auditLogs.find((l) => l.event === 'permission_hr_approved');
    assert.ok(hrApprovalLog, 'Audit log must include permission_hr_approved event');
    assert.ok(hrApprovalLog.summary.includes(hrUser.name), 'Audit log summary must include approver name');
    assert.ok(hrApprovalLog.summary.includes(stage1Actor.name), 'Audit log summary must include stage 1 approver name');
  });

  // Test 5: Rejection stage captures rejectedByName and reason
  await test('5. Rejection: Captures rejecter name, rejectedStage, and mandatory reason', async () => {
    const list = await AttendancePermissionService.listPermissions(company.id, {
      employeeId: employee.id,
      month: testMonth,
      year: testYear,
    });
    const anotherPending = list.find((p) => p.status === 'pending_manager' || p.status === 'pending');
    if (anotherPending) {
      const superAdmin = await prisma.user.findFirst({
        where: { role: { name: 'super_admin' }, companyId: company.id },
      });
      assert.ok(superAdmin, 'Super admin user required');

      const rejected = await AttendancePermissionService.updatePermissionStatus(
        company.id,
        anotherPending.id,
        'rejected',
        {
          userId: superAdmin.id,
          name: superAdmin.name,
          role: 'super_admin',
        },
        'Shift coverage insufficient on this date',
        'reject'
      );

      assert.strictEqual(rejected.status, 'rejected');
      assert.strictEqual(rejected.rejectedStage, 'manager');
      assert.strictEqual(rejected.rejectedByName, superAdmin.name);
      assert.strictEqual(rejected.rejectionReason, 'Shift coverage insufficient on this date');
    }
  });

  // Test 6: 1-hr grace ONLY applies when permission is fully approved (pending stays half_day)
  await test('6. Attendance Sync: Late-in / Early-out is half_day until HR final approval grants 1-hr grace', async () => {
    const testDateLate = new Date(Date.UTC(testYear, testMonth - 1, 20));
    const testDateEarly = new Date(Date.UTC(testYear, testMonth - 1, 21));

    await prisma.attendance.deleteMany({
      where: {
        companyId: company.id,
        employeeId: employee.id,
        date: { in: [testDateLate, testDateEarly] },
      },
    });
    await prisma.attendancePermission.deleteMany({
      where: {
        companyId: company.id,
        employeeId: employee.id,
        date: { in: [testDateLate, testDateEarly] },
      },
    });

    // Create half_day attendance for late punch-in (10:15 AM on 09:30 AM shift)
    await prisma.attendance.create({
      data: {
        companyId: company.id,
        employeeId: employee.id,
        date: testDateLate,
        punchIn: '10:15 AM',
        punchOut: '06:30 PM',
        workingHours: '8h 15m',
        status: 'half_day',
        location: 'Test Biometric',
      },
    });

    const latePerm = await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'late_coming',
      date: `${testYear}-${String(testMonth).padStart(2, '0')}-20`,
      durationMinutes: 60,
      expectedTime: '10:15 AM',
      reason: 'Traffic delay verification test',
    });

    const hrUser = await prisma.user.findFirst({
      where: { role: { name: 'hr_manager' }, companyId: company.id },
    });
    const superAdmin = await prisma.user.findFirst({
      where: { role: { name: 'super_admin' }, companyId: company.id },
    });
    const stage1Actor = superAdmin || hrUser;
    assert.ok(hrUser && stage1Actor, 'Approvers required for test 6');

    if (latePerm.status === 'pending_manager') {
      await AttendancePermissionService.updatePermissionStatus(
        company.id,
        latePerm.id,
        'approved',
        { userId: stage1Actor.id, name: stage1Actor.name, role: 'super_admin' },
        undefined,
        'manager_approve'
      );
      const attWhilePendingHr = await prisma.attendance.findUnique({
        where: { employeeId_date: { employeeId: employee.id, date: testDateLate } },
      });
      assert.strictEqual(attWhilePendingHr?.status, 'half_day', 'Must remain half_day while permission is pending_hr');
    }

    await AttendancePermissionService.updatePermissionStatus(
      company.id,
      latePerm.id,
      'approved',
      { userId: hrUser.id, name: hrUser.name, role: 'hr_manager' },
      undefined,
      'hr_approve'
    );

    const attAfterLateApprove = await prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: testDateLate } },
    });
    assert.strictEqual(attAfterLateApprove?.status, 'present', 'Must upgrade to present once 1-hr late_coming is approved');

    // Also test early punch-out (05:45 PM) upgrading when 1-hr early_going is approved
    await prisma.attendance.create({
      data: {
        companyId: company.id,
        employeeId: employee.id,
        date: testDateEarly,
        punchIn: '09:30 AM',
        punchOut: '05:45 PM',
        workingHours: '8h 15m',
        status: 'half_day',
        location: 'Test Biometric',
      },
    });

    const earlyPerm = await AttendancePermissionService.applyPermission(company.id, employee.id, {
      type: 'early_going',
      date: `${testYear}-${String(testMonth).padStart(2, '0')}-21`,
      durationMinutes: 60,
      expectedTime: '05:45 PM',
      reason: 'Medical appointment verification test',
    });

    if (earlyPerm.status === 'pending_manager') {
      await AttendancePermissionService.updatePermissionStatus(
        company.id,
        earlyPerm.id,
        'approved',
        { userId: stage1Actor.id, name: stage1Actor.name, role: 'super_admin' },
        undefined,
        'manager_approve'
      );
    }
    await AttendancePermissionService.updatePermissionStatus(
      company.id,
      earlyPerm.id,
      'approved',
      { userId: hrUser.id, name: hrUser.name, role: 'hr_manager' },
      undefined,
      'hr_approve'
    );

    const attAfterEarlyApprove = await prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId: employee.id, date: testDateEarly } },
    });
    assert.strictEqual(attAfterEarlyApprove?.status, 'present', 'Must upgrade to present once 1-hr early_going is approved');

    // Clean up test attendance rows
    await prisma.attendance.deleteMany({
      where: {
        companyId: company.id,
        employeeId: employee.id,
        date: { in: [testDateLate, testDateEarly] },
      },
    });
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
