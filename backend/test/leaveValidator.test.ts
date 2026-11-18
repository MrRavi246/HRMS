import assert from 'node:assert/strict';
import { validateLeaveRequest } from '../src/utils/leaveValidator.js';

console.log('--- RUNNING LEAVE VALIDATOR UNIT TESTS ---');

const dummyEmployee = {
  id: 'emp-001',
  employeeCode: '100',
  confirmationStatus: 'confirmed',
  branchId: 'branch-surat',
  branch: 'Surat HQ',
  weeklyOff: 'Sunday',
  workingSite: 'Office',
};

const dummyProbationEmp = {
  id: 'emp-prob',
  employeeCode: '101',
  confirmationStatus: 'probation',
  probationEndDate: new Date('2026-12-31'),
};

const dummyBalance = {
  allocated: 18,
  used: 0,
  pending: 0,
  remaining: 18,
};

const mockNow = new Date('2026-10-26T08:00:00.000Z');

// Test 1: Standard single day working day (Monday)
{
  // 2026-10-26 is Monday
  const res = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '2026-10-26',
    endDate: '2026-10-26',
    session: 'full',
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(res.valid, true);
  assert.equal(res.computedDays, 1.0);
  assert.deepEqual(res.workingDates, ['2026-10-26']);
  console.log('✓ Test 1 Passed: Standard single working day calculates 1.0 day');
}

// Test 2: Half-day leave session
{
  const res = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '2026-10-26',
    endDate: '2026-10-26',
    session: 'first_half',
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(res.valid, true);
  assert.equal(res.computedDays, 0.5);
  console.log('✓ Test 2 Passed: Half-day session calculates 0.5 day');
}

// Test 3: Weekly off (Sunday) exclusion
{
  // 2026-10-25 is Sunday
  const res = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '2026-10-25',
    endDate: '2026-10-25',
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(res.valid, false);
  assert.equal(res.errorCode, 'NO_WORKING_DAYS_IN_RANGE');
  console.log('✓ Test 3 Passed: Applying only on Sunday rejects with NO_WORKING_DAYS_IN_RANGE');
}

// Test 4: Branch-aware holiday exclusion
{
  // 2026-10-27 Tuesday is a holiday for Surat HQ, but not for Mumbai
  const holidays = [
    {
      date: '2026-10-27',
      name: 'Surat Local Festival',
      branchId: 'branch-surat',
      branchName: 'Surat HQ',
    },
  ];

  // Employee in Surat
  const resSurat = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-26',
    endDate: '2026-10-27',
    holidays,
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resSurat.valid, true);
  assert.equal(resSurat.computedDays, 1.0); // 26th is working, 27th is holiday
  assert.equal(resSurat.offDates.length, 1);
  assert.equal(resSurat.offDates[0].name, 'Surat Local Festival');

  // Employee in Mumbai
  const resMumbai = validateLeaveRequest({
    companyId: 'comp-1',
    employee: { ...dummyEmployee, branchId: 'branch-mumbai', branch: 'Mumbai Office' },
    type: 'Monthly Leave',
    startDate: '2026-10-26',
    endDate: '2026-10-27',
    holidays,
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resMumbai.valid, true);
  assert.equal(resMumbai.computedDays, 2.0); // 27th is working day in Mumbai!
  console.log('✓ Test 4 Passed: Branch-aware holidays accurately apply or exclude per branch');
}

// Test 5: Probation employee restriction (paid leave rejected, OD allowed)
{
  const resPaid = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyProbationEmp,
    type: 'Monthly Leave',
    startDate: '2026-10-26',
    endDate: '2026-10-26',
    balance: { allocated: 0, used: 0, pending: 0, remaining: 0 },
    now: mockNow,
  });
  assert.equal(resPaid.valid, false);
  assert.equal(resPaid.errorCode, 'PROBATION_NO_LEAVE');

  const resOd = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyProbationEmp,
    type: 'Outdoor Duty',
    startDate: '2026-10-26',
    endDate: '2026-10-26',
    now: mockNow,
  });
  assert.equal(resOd.valid, true);
  assert.equal(resOd.isOutdoorDuty, true);
  console.log('✓ Test 5 Passed: Probation employees blocked from paid leave, Outdoor Duty permitted');
}

// Test 6: Monthly 3-Day Cap in Calendar Month
{
  // Existing approved leave of 2 days in October (2026-10-05, 2026-10-06)
  const existingLeaves = [
    {
      id: 'existing-1',
      startDate: '2026-10-05',
      endDate: '2026-10-06',
      days: 2.0,
      status: 'approved',
      type: 'Monthly Leave',
    },
  ];

  // Requesting 1 day in October: Total = 2 + 1 = 3 (Allowed)
  const resAllow = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-20',
    endDate: '2026-10-20',
    existingLeaves,
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resAllow.valid, true);
  assert.equal(resAllow.computedDays, 1.0);

  // Requesting 2 days in October: Total = 2 + 2 = 4 (Exceeds 3.0 limit!)
  const resReject = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-20',
    endDate: '2026-10-21',
    existingLeaves,
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resReject.valid, false);
  assert.equal(resReject.errorCode, 'MONTHLY_LEAVE_LIMIT_EXCEEDED');
  assert.ok(resReject.errorMessage?.includes('2026-10'));
  console.log('✓ Test 6 Passed: Calendar month 3-day cap enforced correctly');
}

// Test 7: Multi-Month Cross-Boundary Request
{
  const resCross = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Leave Without Pay (LWP)',
    startDate: '2026-10-30',
    endDate: '2026-11-03',
    sandwichPolicy: 'count_off_days',
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resCross.valid, true);
  assert.equal(resCross.computedDays, 4.0); // 4 working days (LWP is exempt from sandwich day counting)
  console.log('✓ Test 7 Passed: Cross-month leaves split per month correctly');
}

// Test 8: Sandwich Leave Detection & Policy Enforcement
{
  // 2026-10-24 is Saturday (working day)
  // 2026-10-25 is Sunday (weekly off)
  // 2026-10-26 is Monday (working day)

  // Subtest 8a: Within single request, sandwichPolicy = 'block'
  const resSandwichBlock = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-24',
    endDate: '2026-10-26',
    sandwichPolicy: 'block',
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resSandwichBlock.valid, false);
  assert.equal(resSandwichBlock.errorCode, 'SANDWICH_LEAVE_NOT_ALLOWED');
  assert.deepEqual(resSandwichBlock.sandwichedOffDays, ['2026-10-25']);

  // Subtest 8b: Within single request, sandwichPolicy = 'count_off_days'
  const resSandwichCount = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-24',
    endDate: '2026-10-26',
    sandwichPolicy: 'count_off_days',
    balance: dummyBalance,
    now: mockNow,
  });
  // Working days = 2 (Sat, Mon) + 1 Sunday = 3 days (Within monthly limit!)
  assert.equal(resSandwichCount.valid, true);
  assert.equal(resSandwichCount.computedDays, 3.0);
  assert.equal(resSandwichCount.sandwichedOffDaysCount, 1);

  // Subtest 8c: External sandwich across existing leave
  const existingSatLeave = [
    {
      id: 'sat-leave',
      startDate: '2026-10-24',
      endDate: '2026-10-24',
      days: 1.0,
      status: 'approved',
      type: 'Monthly Leave',
    },
  ];
  const resExtSandwich = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-26',
    endDate: '2026-10-26',
    existingLeaves: existingSatLeave,
    sandwichPolicy: 'block',
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resExtSandwich.valid, false);
  assert.equal(resExtSandwich.errorCode, 'SANDWICH_LEAVE_NOT_ALLOWED');
  console.log('✓ Test 8 Passed: Sandwich leaves detected internally and across existing leaves');
}

// Test 9: Balance Sufficiency Check
{
  const lowBalance = {
    allocated: 1.5,
    used: 1.0,
    pending: 0,
    remaining: 0.5,
  };
  const resInsuff = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-26',
    endDate: '2026-10-26',
    session: 'full', // 1.0 day requested > 0.5 remaining
    balance: lowBalance,
    now: mockNow,
  });
  assert.equal(resInsuff.valid, false);
  assert.equal(resInsuff.errorCode, 'INSUFFICIENT_LEAVE_BALANCE');
  console.log('✓ Test 9 Passed: Insufficient balance rejected with INSUFFICIENT_LEAVE_BALANCE');
}

// Test 10: Overlapping Request Check
{
  const existingLeave = [
    {
      id: 'existing-overlap',
      startDate: '2026-10-28',
      endDate: '2026-10-29',
      days: 2.0,
      status: 'pending_manager',
      type: 'Monthly Leave',
    },
  ];
  const resOverlap = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-10-29',
    endDate: '2026-10-30',
    existingLeaves: existingLeave,
    balance: dummyBalance,
    now: mockNow,
  });
  assert.equal(resOverlap.valid, false);
  assert.equal(resOverlap.errorCode, 'OVERLAPPING_LEAVE');
  console.log('✓ Test 10 Passed: Overlapping request detected and rejected');
}

// Test 11: Advance Leave for Next Month (Projected Accrual Allowance)
{
  // Current date is October 26, 2026. Employee has exhausted current month balance: remaining = 0.
  const zeroBalanceToday = {
    allocated: 15,
    used: 15,
    pending: 0,
    remaining: 0,
    monthlyAccrual: 1.5,
  };

  // Employee applies in advance for next month: November 10, 2026 (1 month ahead).
  // 1 month ahead projects +1.5 days of accrual => effectiveRemaining = 1.5 days.
  const resAdvanceAllowed = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-11-10',
    endDate: '2026-11-10',
    session: 'full', // 1.0 day requested <= 1.5 effectiveRemaining
    balance: zeroBalanceToday,
    now: mockNow, // October 2026
  });
  assert.equal(resAdvanceAllowed.valid, true, 'Advance leave for next month should be permitted');
  assert.equal(resAdvanceAllowed.isAdvanceLeave, true);
  assert.equal(resAdvanceAllowed.monthsAhead, 1);
  assert.equal(resAdvanceAllowed.projectedAccrual, 1.5);
  assert.equal(resAdvanceAllowed.effectiveRemaining, 1.5);
  console.log('✓ Test 11a Passed: Advance leave for next month with 0 balance today succeeds via future accrual');

  // Employee requests 2.0 days in advance when only 1.5 days will accrue => should reject
  const resAdvanceExceeded = validateLeaveRequest({
    companyId: 'comp-1',
    employee: dummyEmployee,
    type: 'Monthly Leave',
    startDate: '2026-11-10',
    endDate: '2026-11-11', // 2.0 days requested > 1.5 effectiveRemaining
    session: 'full',
    balance: zeroBalanceToday,
    now: mockNow,
  });
  assert.equal(resAdvanceExceeded.valid, false);
  assert.equal(resAdvanceExceeded.errorCode, 'INSUFFICIENT_LEAVE_BALANCE');
  console.log('✓ Test 11b Passed: Advance leave exceeding projected accrual is correctly rejected');
}

console.log('\nALL 11 LEAVE VALIDATOR UNIT TESTS PASSED SUCCESSFULLY! 🎉\n');
