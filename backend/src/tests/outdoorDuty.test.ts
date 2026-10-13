import { prisma } from '../config/prisma.js';
import { LeaveService } from '../services/leave.service.js';
import { AttendanceService } from '../services/attendance.service.js';

async function runTests() {
  console.log('--- Starting Outdoor Duty (OD) Automated Test Suite ---');

  // Find a test employee and company
  const employee = await prisma.employee.findFirst({
    where: { status: 'active' },
    include: { company: true },
  });

  if (!employee) {
    console.error('No active employee found for testing.');
    process.exit(1);
  }

  const companyId = employee.companyId;
  const employeeId = employee.id;

  console.log(`Testing with Employee: ${employee.employeeCode || employee.id} (Company: ${companyId})`);

  // Ensure an initial leave balance exists
  let initialBalance = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });

  if (!initialBalance) {
    initialBalance = await prisma.leaveBalance.create({
      data: {
        companyId,
        employeeId,
        type: 'LEAVE',
        name: 'Monthly Leave',
        allocated: 18,
        used: 2,
        pending: 0,
        remaining: 16,
      },
    });
  }

  const usedBefore = initialBalance.used;
  const pendingBefore = initialBalance.pending;
  const remainingBefore = initialBalance.remaining;

  const testOdDate = '2026-11-12';

  // 1. Apply for Outdoor Duty
  console.log('\n[TEST 1] Applying for Outdoor Duty (OD)...');
  const odRequest = await LeaveService.applyLeave(companyId, employeeId, {
    type: 'Outdoor Duty',
    startDate: testOdDate,
    endDate: testOdDate,
    days: 1,
    reason: 'Client site deployment and on-site integration test',
  });

  if (!odRequest || odRequest.type !== 'Outdoor Duty') {
    throw new Error('Failed to create Outdoor Duty leave request');
  }

  // Verify that pending balance was NOT incremented
  const balanceAfterApply = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });

  if (balanceAfterApply!.pending !== pendingBefore) {
    throw new Error(`FAIL: Leave balance pending was incremented for OD! Before: ${pendingBefore}, After: ${balanceAfterApply!.pending}`);
  }
  console.log('✔ PASS: Leave balance pending was NOT incremented on OD application.');

  // 2. Department Manager Approval (Step 1: Forward to HR)
  console.log('\n[TEST 2] Department Manager Approves OD -> Forward to HR...');
  const stage1 = await LeaveService.updateStatus(
    companyId,
    odRequest.id,
    'pending_hr',
    'mgr-test',
    'department_manager'
  );

  if (stage1.status !== 'pending_hr' || stage1.managerApprovalStatus !== 'approved') {
    throw new Error(`FAIL: Expected status pending_hr and managerApprovalStatus approved, got: ${stage1.status}`);
  }
  console.log('✔ PASS: Department Manager approved and forwarded to HR.');

  // 3. HR Approval (Step 2: Final Authorization)
  console.log('\n[TEST 3] HR Grants Final Approval...');
  const stage2 = await LeaveService.updateStatus(
    companyId,
    odRequest.id,
    'approved',
    'hr-test',
    'hr_manager'
  );

  if (stage2.status !== 'approved' || stage2.hrApprovalStatus !== 'approved') {
    throw new Error(`FAIL: Expected status approved and hrApprovalStatus approved, got: ${stage2.status}`);
  }

  // 4. Verify Leave Balance: used and remaining must NOT be deducted
  console.log('\n[TEST 4] Verifying Leave Balance after HR Approval...');
  const balanceAfterApproval = await prisma.leaveBalance.findFirst({
    where: { companyId, employeeId },
  });

  if (balanceAfterApproval!.used !== usedBefore || balanceAfterApproval!.remaining !== remainingBefore) {
    throw new Error(`FAIL: Leave balance was deducted for OD! Used: ${balanceAfterApproval!.used} (expected ${usedBefore}), Remaining: ${balanceAfterApproval!.remaining} (expected ${remainingBefore})`);
  }
  console.log(`✔ PASS: Zero leave deducted! used = ${balanceAfterApproval!.used}, remaining = ${balanceAfterApproval!.remaining}`);

  // 5. Verify Attendance Table Synchronization: Must be Present (Gone for Outdoor Duty)
  console.log('\n[TEST 5] Verifying Attendance Record for the OD date...');
  const targetDateObj = new Date(`${testOdDate}T00:00:00.000Z`);
  const attRecord = await prisma.attendance.findFirst({
    where: {
      employeeId,
      date: targetDateObj,
    },
  });

  if (!attRecord) {
    throw new Error('FAIL: No attendance record generated for OD date');
  }

  if (attRecord.status !== 'present') {
    throw new Error(`FAIL: Attendance status should be 'present', got '${attRecord.status}'`);
  }

  if (!attRecord.location?.toLowerCase().includes('outdoor')) {
    throw new Error(`FAIL: Attendance location should indicate Outdoor Duty, got '${attRecord.location}'`);
  }

  console.log(`✔ PASS: Attendance marked as status='${attRecord.status}', location='${attRecord.location}', workingHours='${attRecord.workingHours}'.`);

  // Clean up test data
  console.log('\nCleaning up test records...');
  await prisma.attendance.deleteMany({
    where: { id: attRecord.id },
  }).catch(() => {});
  await prisma.leaveRequest.deleteMany({
    where: { id: odRequest.id },
  }).catch(() => {});

  console.log('\n======================================================');
  console.log('All 5 Outdoor Duty (OD) Automated Tests Passed 100%!');
  console.log('======================================================\n');
}

runTests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
