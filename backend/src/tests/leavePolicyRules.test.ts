import assert from 'node:assert';
import { prisma } from '../config/prisma.js';
import { LeaveService } from '../services/leave.service.js';
import { validateLeaveRequest, isLeaveWithoutPay } from '../utils/leaveValidator.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from '../utils/weeklyOff.js';

async function runLeavePolicyTests() {
  console.log('=== STARTING COMPREHENSIVE LEAVE & WEEKLY-OFF POLICY TEST SUITE ===\n');

  // Find an active confirmed regular employee (with reporting manager & leave balance) for integration testing
  const employee = await prisma.employee.findFirst({
    where: {
      status: 'active',
      confirmationStatus: 'confirmed',
      reportingManagerId: { not: null },
      user: { role: { name: 'employee' } },
      leaveBalances: { some: { remaining: { gte: 2 } } },
    },
    include: { company: true },
  });

  if (!employee) {
    console.error('No active employee found for testing.');
    process.exit(1);
  }

  const companyId = employee.companyId;
  const employeeId = employee.id;

  console.log(`Testing with employee: ${employee.employeeCode || employee.id} (Company: ${companyId})\n`);

  // Initial cleanup of test date ranges to ensure idempotency
  await prisma.leaveRequest.deleteMany({
    where: {
      companyId,
      employeeId,
      startDate: {
        in: [
          new Date('2026-11-20T00:00:00.000Z'),
          new Date('2026-12-01T00:00:00.000Z'),
          new Date('2026-12-10T00:00:00.000Z'),
          new Date('2026-12-21T00:00:00.000Z'),
        ],
      },
    },
  });

  // Ensure known baseline leave balance
  let balance = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });

  if (!balance) {
    balance = await prisma.leaveBalance.create({
      data: {
        companyId,
        employeeId,
        type: 'LEAVE',
        name: 'Annual Leave',
        allocated: 18,
        used: 2,
        pending: 0,
        remaining: 16,
      },
    });
  } else {
    // Reset pending to 0 for clean test run
    balance = await prisma.leaveBalance.update({
      where: { id: balance.id },
      data: { pending: 0 },
    });
  }

  const mockOfficeEmp = {
    id: 'emp-office-test',
    confirmationStatus: 'confirmed',
    weeklyOff: 'Sunday',
    workingSite: 'Office',
  };

  // -------------------------------------------------------------
  // UNIT TEST 1: isLeaveWithoutPay detection
  // -------------------------------------------------------------
  console.log('Test 1: isLeaveWithoutPay recognizes LWP variants');
  assert.strictEqual(isLeaveWithoutPay('Leave Without Pay'), true);
  assert.strictEqual(isLeaveWithoutPay('Leave Without Pay (LWP)'), true);
  assert.strictEqual(isLeaveWithoutPay('LWP'), true);
  assert.strictEqual(isLeaveWithoutPay('unpaid leave'), true);
  assert.strictEqual(isLeaveWithoutPay('loss of pay'), true);
  assert.strictEqual(isLeaveWithoutPay('LOP'), true);
  assert.strictEqual(isLeaveWithoutPay('Paid Leave'), false);
  assert.strictEqual(isLeaveWithoutPay('Casual Leave'), false);
  assert.strictEqual(isLeaveWithoutPay('Sick Leave'), false);
  assert.strictEqual(isLeaveWithoutPay('Outdoor Duty'), false);
  console.log('✔ Test 1 passed: isLeaveWithoutPay correctly classifies leave types\n');

  // -------------------------------------------------------------
  // UNIT TEST 2: Paid Leave > 3 consecutive calendar days is rejected
  // -------------------------------------------------------------
  console.log('Test 2: Paid Leave exceeding 3 consecutive calendar days is rejected');
  const fourDaysPaid = validateLeaveRequest({
    companyId,
    employee: mockOfficeEmp,
    type: 'Casual Leave',
    startDate: '2026-11-02',
    endDate: '2026-11-05', // 4 consecutive days (Mon, Tue, Wed, Thu)
    session: 'full',
    balance: { allocated: 18, used: 2, pending: 0, remaining: 16 },
    existingLeaves: [],
    holidays: [],
    now: new Date('2026-11-02T08:00:00.000Z'),
  });
  assert.strictEqual(fourDaysPaid.valid, false, 'Paid leave of 4 consecutive days must be invalid');
  assert.strictEqual(fourDaysPaid.errorCode, 'MAX_CONSECUTIVE_DAYS_EXCEEDED');
  assert.strictEqual(
    fourDaysPaid.errorMessage?.includes('cannot exceed 3 consecutive calendar days'),
    true,
    'Returns clear error message directing to LWP'
  );
  console.log('✔ Test 2 passed: Paid Leave > 3 consecutive days rejected with MAX_CONSECUTIVE_DAYS_EXCEEDED\n');

  // -------------------------------------------------------------
  // UNIT TEST 3: Paid Leave <= 3 consecutive calendar days is accepted
  // -------------------------------------------------------------
  console.log('Test 3: Paid Leave <= 3 consecutive calendar days accepted when balance exists');
  const threeDaysPaid = validateLeaveRequest({
    companyId,
    employee: mockOfficeEmp,
    type: 'Casual Leave',
    startDate: '2026-11-02',
    endDate: '2026-11-04', // 3 consecutive days (Mon, Tue, Wed)
    session: 'full',
    balance: { allocated: 18, used: 2, pending: 0, remaining: 16 },
    existingLeaves: [],
    holidays: [],
    now: new Date('2026-11-02T08:00:00.000Z'),
  });
  assert.strictEqual(threeDaysPaid.valid, true, 'Paid leave of 3 consecutive days must be valid');
  assert.strictEqual(threeDaysPaid.computedDays, 3);
  console.log('✔ Test 3 passed: Paid Leave of 3 consecutive calendar days accepted\n');

  // -------------------------------------------------------------
  // UNIT TEST 4: Insufficient paid leave balance is rejected
  // -------------------------------------------------------------
  console.log('Test 4: Insufficient paid leave balance is rejected');
  const insufficientPaid = validateLeaveRequest({
    companyId,
    employee: mockOfficeEmp,
    type: 'Casual Leave',
    startDate: '2026-11-02',
    endDate: '2026-11-03', // 2 days
    session: 'full',
    balance: { allocated: 18, used: 17, pending: 0, remaining: 1 }, // Only 1 day remaining
    existingLeaves: [],
    holidays: [],
    now: new Date('2026-11-02T08:00:00.000Z'),
  });
  assert.strictEqual(insufficientPaid.valid, false, 'Insufficient balance must be rejected');
  assert.strictEqual(insufficientPaid.errorCode, 'INSUFFICIENT_LEAVE_BALANCE');
  console.log('✔ Test 4 passed: Insufficient paid leave balance rejected with INSUFFICIENT_LEAVE_BALANCE\n');

  // -------------------------------------------------------------
  // UNIT TEST 5: LWP of 4 or more consecutive days is accepted
  // -------------------------------------------------------------
  console.log('Test 5: LWP of 4 or more consecutive calendar days is accepted');
  const probationaryEmp = {
    id: 'emp-probation-test',
    confirmationStatus: 'probation',
    weeklyOff: 'Sunday',
    workingSite: 'Office',
  };

  const sevenDaysLwp = validateLeaveRequest({
    companyId,
    employee: probationaryEmp,
    type: 'Leave Without Pay',
    startDate: '2026-11-01',
    endDate: '2026-11-07', // 7 consecutive calendar days
    session: 'full',
    balance: null, // Zero / null balance
    existingLeaves: [],
    holidays: [],
    now: new Date('2026-11-01T08:00:00.000Z'),
  });
  assert.strictEqual(sevenDaysLwp.valid, true, 'LWP of 7 consecutive days must be valid even on probation');
  assert.strictEqual(sevenDaysLwp.isLwp, true);
  console.log('✔ Test 5 passed: 4+ consecutive days of LWP accepted with 0 balance and on probation\n');

  // -------------------------------------------------------------
  // UNIT TEST 6: Overlapping requests remain rejected
  // -------------------------------------------------------------
  console.log('Test 6: Overlapping leave requests remain rejected');
  const existingLeaves = [
    {
      id: 'existing-1',
      startDate: '2026-11-10',
      endDate: '2026-11-12',
      status: 'pending_manager',
      days: 3,
    },
  ];

  const overlappingReq = validateLeaveRequest({
    companyId,
    employee: mockOfficeEmp,
    type: 'Leave Without Pay',
    startDate: '2026-11-11',
    endDate: '2026-11-15',
    session: 'full',
    balance: null,
    existingLeaves,
    holidays: [],
    now: new Date('2026-11-11T08:00:00.000Z'),
  });
  assert.strictEqual(overlappingReq.valid, false, 'Overlapping leave request must be invalid');
  assert.strictEqual(overlappingReq.errorCode, 'OVERLAPPING_LEAVE');
  console.log('✔ Test 6 passed: Overlapping leave requests rejected with OVERLAPPING_LEAVE\n');

  // -------------------------------------------------------------
  // INTEGRATION TEST 7: LWP full lifecycle — Does NOT debit paid leave balance
  // -------------------------------------------------------------
  console.log('Test 7: Integration - LWP application & approval does NOT debit paid leave balance');
  const balBeforeLwp = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });
  assert.ok(balBeforeLwp);
  const remainingBeforeLwp = balBeforeLwp.remaining;
  const usedBeforeLwp = balBeforeLwp.used;
  const pendingBeforeLwp = balBeforeLwp.pending;

  // Apply for 5 consecutive days of LWP without substitute -> must reject with SUBSTITUTE_REQUIRED
  const lwpStartDate = '2026-12-21';
  const lwpEndDate = '2026-12-25';
  await assert.rejects(
    async () => {
      await LeaveService.applyLeave(companyId, employeeId, {
        type: 'Leave Without Pay',
        startDate: lwpStartDate,
        endDate: lwpEndDate,
        days: 5,
        reason: 'Family emergency requiring extended absence without pay',
      });
    },
    (err: any) => String(err?.message || '').includes('SUBSTITUTE_REQUIRED'),
    'LWP without substitute must be rejected with SUBSTITUTE_REQUIRED'
  );

  // Pick an eligible substitute colleague
  const candidates = await LeaveService.getCandidates(companyId, employeeId, {
    startDate: lwpStartDate,
    endDate: lwpEndDate,
  });
  const availableSub = candidates.find((c: any) => c.available && c.id !== employeeId);
  assert.ok(availableSub, 'Expected at least one available substitute colleague');

  // Apply for 5 consecutive days of LWP WITH substitute -> starts at pending_substitute
  const lwpRequest = await LeaveService.applyLeave(companyId, employeeId, {
    type: 'Leave Without Pay',
    startDate: lwpStartDate,
    endDate: lwpEndDate,
    days: 5,
    substituteEmployeeId: availableSub!.id,
    reason: 'Family emergency requiring extended absence without pay',
  });

  assert.ok(lwpRequest?.id, 'LWP request created successfully');
  assert.strictEqual(lwpRequest.status, 'pending_substitute', 'LWP with substitute must start at pending_substitute');

  // Verify pending balance was NOT incremented for LWP
  const balAfterApplyLwp = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });
  assert.strictEqual(
    balAfterApplyLwp!.pending,
    pendingBeforeLwp,
    'Leave balance pending MUST NOT be incremented for LWP'
  );
  assert.strictEqual(
    balAfterApplyLwp!.remaining,
    remainingBeforeLwp,
    'Leave balance remaining MUST NOT be changed on LWP apply'
  );

  // Approval step 1: Substitute approves -> pending_manager
  const subRecord = await prisma.employee.findUnique({
    where: { id: availableSub!.id },
    select: { userId: true },
  });
  const approvedBySub = await LeaveService.updateStatus(
    companyId,
    lwpRequest.id,
    'pending_manager',
    subRecord?.userId || availableSub!.id,
    'employee',
    undefined,
    'substitute_approve',
    'Covering duties'
  );
  assert.strictEqual(approvedBySub?.status, 'pending_manager');

  // Approval step 2: Manager approves -> pending_hr
  const approvedByManager = await LeaveService.updateStatus(
    companyId,
    lwpRequest.id,
    'pending_hr',
    'admin-tester-id',
    'super_admin',
    undefined,
    'manager_approve',
    'Forwarded to HR'
  );
  assert.strictEqual(approvedByManager?.status, 'pending_hr');

  // Approval step 3: HR approves -> approved
  const approvedByHr = await LeaveService.updateStatus(
    companyId,
    lwpRequest.id,
    'approved',
    'admin-tester-id',
    'super_admin',
    undefined,
    'hr_approve',
    'Approved extended LWP'
  );
  assert.strictEqual(approvedByHr?.status, 'approved');

  // Verify final leave balance after HR approval: ZERO deduction!
  const balAfterApprovalLwp = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });
  assert.strictEqual(
    balAfterApprovalLwp!.used,
    usedBeforeLwp,
    'Paid leave used MUST NOT be incremented after LWP approval'
  );
  assert.strictEqual(
    balAfterApprovalLwp!.remaining,
    remainingBeforeLwp,
    'Paid leave remaining MUST NOT be decremented after LWP approval'
  );

  // Verify attendance record for the LWP dates: status='on_leave', location contains LWP
  const lwpUtcDate = new Date(`${lwpStartDate}T00:00:00.000Z`);
  const attRecord = await prisma.attendance.findFirst({
    where: {
      companyId,
      employeeId,
      date: lwpUtcDate,
    },
  });
  assert.ok(attRecord, 'Attendance row created for LWP start date');
  assert.strictEqual(attRecord.status, 'on_leave');
  assert.strictEqual(attRecord.location, 'Approved Leave (LWP)');
  console.log('✔ Test 7 passed: LWP full lifecycle approved without debiting paid leave balance\n');

  // Clean up LWP test records
  const lwpDateObjects = [
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
    '2026-12-25',
  ].map((d) => new Date(`${d}T00:00:00.000Z`));

  await prisma.attendance.deleteMany({
    where: {
      companyId,
      employeeId,
      date: { in: lwpDateObjects },
      location: 'Approved Leave (LWP)',
    },
  });
  await prisma.leaveRequest.delete({ where: { id: lwpRequest.id } });

  // -------------------------------------------------------------
  // INTEGRATION TEST 8: Paid Leave exceeding 3 consecutive days is rejected by Service
  // -------------------------------------------------------------
  console.log('Test 8: Integration - Service rejects 4 consecutive days of Paid Leave');
  let rejected = false;
  try {
    await LeaveService.applyLeave(companyId, employeeId, {
      type: 'Casual Leave',
      startDate: '2026-12-28',
      endDate: '2026-12-31', // 4 consecutive days
      days: 4,
      substituteEmployeeId: availableSub!.id,
      reason: 'Long vacation',
    });
  } catch (err: any) {
    rejected = true;
    assert.strictEqual(
      err.message.includes('cannot exceed 3 consecutive calendar days'),
      true,
      'Service throws MAX_CONSECUTIVE_DAYS_EXCEEDED message'
    );
  }
  assert.strictEqual(rejected, true, 'LeaveService MUST reject paid leave exceeding 3 consecutive calendar days');
  console.log('✔ Test 8 passed: Service layer rejected 4 consecutive days of paid leave\n');

  // -------------------------------------------------------------
  // INTEGRATION TEST 9: Paid Leave <= 3 consecutive days succeeds & debits balance
  // -------------------------------------------------------------
  console.log('Test 9: Integration - Service accepts 2 days of Paid Leave and holds pending balance');
  const paidStartDate = '2026-12-21';
  const paidEndDate = '2026-12-22';
  const balBeforePaid = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });
  const pendingBeforePaid = balBeforePaid!.pending;
  const remainingBeforePaid = balBeforePaid!.remaining;

  const paidRequest = await LeaveService.applyLeave(companyId, employeeId, {
    type: 'Casual Leave',
    startDate: paidStartDate,
    endDate: paidEndDate,
    days: 2,
    substituteEmployeeId: availableSub!.id,
    reason: 'Personal urgent errand',
  });
  assert.ok(paidRequest?.id, 'Paid leave request created successfully');

  // Verify pending balance was incremented
  const balAfterApplyPaid = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });
  assert.strictEqual(
    balAfterApplyPaid!.pending,
    pendingBeforePaid + 2,
    'Leave balance pending MUST be incremented by 2 for paid leave'
  );
  assert.strictEqual(
    balAfterApplyPaid!.remaining,
    remainingBeforePaid - 2,
    'Leave balance remaining MUST be reserved by 2 for paid leave'
  );

  // Clean up Paid Leave test record & reset balance
  await prisma.leaveRequest.delete({ where: { id: paidRequest.id } });
  await prisma.leaveBalance.update({
    where: { id: balBeforePaid!.id },
    data: {
      pending: pendingBeforePaid,
      remaining: remainingBeforePaid,
    },
  });
  console.log('✔ Test 9 passed: Paid Leave <= 3 days reserved balance and cleaned up cleanly\n');

  // -------------------------------------------------------------
  // TEST 10: Weekly-Off Resolver Logic & Classification Rules
  // Plant -> Wednesday, Office -> Sunday
  // -------------------------------------------------------------
  console.log('Test 10: Weekly-Off Resolution helper rules');
  assert.strictEqual(getEmployeeWeeklyOffDay({ workingSite: 'Plant' }), 'Wednesday');
  assert.strictEqual(getEmployeeWeeklyOffDay({ workingSite: 'Office' }), 'Sunday');
  assert.strictEqual(getEmployeeWeeklyOffDay({ weeklyOff: 'Wednesday' }), 'Wednesday');
  assert.strictEqual(getEmployeeWeeklyOffDay({ weeklyOff: 'Sunday' }), 'Sunday');
  assert.strictEqual(getEmployeeWeeklyOffDay({ branchRel: { weeklyOff: 'Sunday' } }), 'Sunday');
  assert.strictEqual(getEmployeeWeeklyOffDay({ branchRel: { weeklyOff: 'Saturday' } }), 'Saturday');
  assert.strictEqual(getEmployeeWeeklyOffDay({ branchRel: { weeklyOff: 'Friday' }, weeklyOff: 'Wednesday' }), 'Friday');
  assert.strictEqual(getEmployeeWeeklyOffDay(null), 'Wednesday', 'Defaults to Wednesday for unclassified');

  // Wednesday date: 2026-10-28
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-28', { weeklyOff: 'Wednesday' }), true);
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-28', { weeklyOff: 'Sunday' }), false);
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-28', { branchRel: { weeklyOff: 'Wednesday' } }), true);

  // Sunday date: 2026-10-25
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-25', { weeklyOff: 'Sunday' }), true);
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-25', { weeklyOff: 'Wednesday' }), false);
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-25', { branchRel: { weeklyOff: 'Sunday' } }), true);

  // Saturday date: 2026-10-31
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-31', { branchRel: { weeklyOff: 'Saturday' } }), true);
  assert.strictEqual(isWeeklyOffForEmployee('2026-10-31', { branchRel: { weeklyOff: 'Sunday' } }), false);
  console.log('✔ Test 10 passed: Weekly-Off resolution rules verified\n');

  console.log('================================================================');
  console.log('🎉 ALL 10 LEAVE & WEEKLY-OFF POLICY TESTS PASSED WITH 100% SUCCESS!');
  console.log('================================================================\n');
}

runLeavePolicyTests()
  .catch((err) => {
    console.error('Test suite failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

