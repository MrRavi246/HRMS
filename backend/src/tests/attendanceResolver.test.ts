import assert from 'node:assert';
import {
  resolveDayStatus,
  computeAttendanceSnapshot,
  resolveEmployeeShift,
  isHolidayForEmployee,
  getISTDateString,
  getISTTimeString,
  parseTimeToMinutes,
  LATE_GRACE_MINUTES,
} from '../utils/attendanceResolver.js';

console.log('=== RUNNING ATTENDANCE RESOLVER & SNAPSHOT SUITE ===');

// --- Helper mock generators ---
function createMockEmployee(id: string, opts: Partial<any> = {}) {
  return {
    id,
    employeeCode: `EMP-${id.toUpperCase()}`,
    status: opts.status || 'active',
    branch: opts.branch || 'Head Office',
    branchId: opts.branchId || 'branch-ho',
    shift: opts.shift ?? 'General Shift (09:30 AM - 06:30 PM)',
    shiftRel: opts.shiftRel ?? null,
    salaryStructure: opts.salaryStructure || { grossSalary: 60000 },
    lifecycleEvents: opts.lifecycleEvents || [],
    ...opts,
  };
}

// =========================================================================
// TEST 1: 05:00 IST on a working day
// Expected: Everyone not punched, present=0, late=0, yetToStart=all active
// =========================================================================
{
  const clock5am = new Date('2026-10-28T05:00:00+05:30'); // Wednesday
  const emp1 = createMockEmployee('emp1', { shift: 'General Shift (09:30 AM - 06:30 PM)' });
  const emp2 = createMockEmployee('emp2', { shift: 'Shift A (08:30 AM - 07:00 PM)' });

  const snapshot = computeAttendanceSnapshot({
    employees: [emp1, emp2],
    rowsForDate: [],
    nowIst: clock5am,
  });

  assert.strictEqual(snapshot.expected, 2, 'Test 1: expected active count should be 2');
  assert.strictEqual(snapshot.present, 0, 'Test 1: present must be 0 at 5:00 AM');
  assert.strictEqual(snapshot.late, 0, 'Test 1: late must be 0 at 5:00 AM');
  assert.strictEqual(snapshot.halfDay, 0, 'Test 1: halfDay must be 0 at 5:00 AM');
  assert.strictEqual(snapshot.notPunched.yetToStart, 2, 'Test 1: yetToStart must be 2 at 5:00 AM');
  assert.strictEqual(snapshot.notPunched.pastShiftStart, 0, 'Test 1: pastShiftStart must be 0 at 5:00 AM');
  assert.strictEqual(snapshot.asOf, '05:00 AM', 'Test 1: asOf formatted time check');
  console.log('✔ Test 1 passed: 05:00 AM working day (present=0, late=0, yetToStart=all)');
}

// =========================================================================
// TEST 2: 08:35 IST with an 08:30 and an 09:30 shift
// Grace period = 15 mins.
// At 08:35:
//   - 08:30 shift cutoff is 08:45 -> 08:35 <= 08:45 -> yetToStart
//   - 09:30 shift cutoff is 09:45 -> 08:35 <= 09:45 -> yetToStart
// At 08:50:
//   - 08:30 shift (cutoff 08:45) is now past shift start -> pastShiftStart
//   - 09:30 shift (cutoff 09:45) is still yetToStart
// =========================================================================
{
  const clock835 = new Date('2026-10-28T08:35:00+05:30');
  const clock850 = new Date('2026-10-28T08:50:00+05:30');

  const empEarly = createMockEmployee('empEarly', { shift: 'Shift A (08:30 AM - 07:00 PM)' });
  const empGeneral = createMockEmployee('empGen', { shift: 'General Shift (09:30 AM - 06:30 PM)' });

  const snap835 = computeAttendanceSnapshot({
    employees: [empEarly, empGeneral],
    rowsForDate: [],
    nowIst: clock835,
  });
  assert.strictEqual(snap835.notPunched.yetToStart, 2, 'Test 2a: at 08:35 both shifts are yetToStart');
  assert.strictEqual(snap835.notPunched.pastShiftStart, 0, 'Test 2a: at 08:35 pastShiftStart must be 0');

  const snap850 = computeAttendanceSnapshot({
    employees: [empEarly, empGeneral],
    rowsForDate: [],
    nowIst: clock850,
  });
  assert.strictEqual(snap850.notPunched.yetToStart, 1, 'Test 2b: at 08:50 only general shift is yetToStart');
  assert.strictEqual(snap850.notPunched.pastShiftStart, 1, 'Test 2b: at 08:50 08:30 shift is pastShiftStart');
  console.log('✔ Test 2 passed: 08:35 vs 08:50 shift boundary evaluation');
}

// =========================================================================
// TEST 3: Late vs Present boundaries (09:30 AM shift with 15-min grace)
// Cutoff: 09:45 AM (585 min).
// 09:44 AM -> Present
// 09:45 AM -> Present
// 09:46 AM -> Late
// =========================================================================
{
  const emp = createMockEmployee('emp3', { shift: 'General Shift (09:30 AM - 06:30 PM)' });
  const date = '2026-10-28';

  const resOnTime = resolveDayStatus({
    employee: emp,
    date,
    realRow: { punchIn: '09:44 AM', punchOut: '06:30 PM', workingHours: '8h 46m' },
  });
  assert.strictEqual(resOnTime.status, 'present', 'Test 3: 09:44 AM punch must resolve to present');

  const resCutoff = resolveDayStatus({
    employee: emp,
    date,
    realRow: { punchIn: '09:45 AM', punchOut: '06:30 PM', workingHours: '8h 45m' },
  });
  assert.strictEqual(resCutoff.status, 'present', 'Test 3: 09:45 AM punch must resolve to present');

  const resLate = resolveDayStatus({
    employee: emp,
    date,
    realRow: { punchIn: '09:46 AM', punchOut: '06:30 PM', workingHours: '8h 44m' },
  });
  assert.strictEqual(resLate.status, 'late', 'Test 3: 09:46 AM punch must resolve to late');
  console.log('✔ Test 3 passed: Late vs present exact boundaries');
}

// =========================================================================
// TEST 4: A Sunday (Weekly Off)
// Expected: weeklyOff = expected, present = 0, late = 0, absent = 0
// =========================================================================
{
  const sundayClock = new Date('2026-10-25T11:00:00+05:30'); // 2026-10-25 is Sunday
  const emp1 = createMockEmployee('emp1');
  const emp2 = createMockEmployee('emp2');

  const snapSunday = computeAttendanceSnapshot({
    employees: [emp1, emp2],
    rowsForDate: [],
    nowIst: sundayClock,
  });

  assert.strictEqual(snapSunday.expected, 2, 'Test 4: expected count on Sunday is 2');
  assert.strictEqual(snapSunday.weeklyOff, 2, 'Test 4: weeklyOff count must be 2');
  assert.strictEqual(snapSunday.present, 0, 'Test 4: present must be 0 on Sunday');
  assert.strictEqual(snapSunday.late, 0, 'Test 4: late must be 0 on Sunday');
  assert.strictEqual(snapSunday.absentCount, 0, 'Test 4: absent must be 0 on Sunday');
  assert.strictEqual(snapSunday.notPunched.yetToStart, 0, 'Test 4: notPunched.yetToStart must be 0 on Sunday');
  assert.strictEqual(snapSunday.notPunched.pastShiftStart, 0, 'Test 4: notPunched.pastShiftStart must be 0 on Sunday');
  console.log('✔ Test 4 passed: Sunday weekly off (present=0, late=0, absent=0, weeklyOff=expected)');
}

// =========================================================================
// TEST 5: A holiday for all branches
// Expected: holiday = expected, present = 0, late = 0, absent = 0
// =========================================================================
{
  const holidayClock = new Date('2026-10-20T10:00:00+05:30'); // Dussehra (Tuesday)
  const emp1 = createMockEmployee('emp1', { branch: 'Rajkot Head Office' });
  const emp2 = createMockEmployee('emp2', { branch: 'Pune Facility' });

  const holidayAllBranches = {
    id: 'hol-1',
    name: 'Dussehra (Vijayadashami)',
    date: '2026-10-20',
    branchId: null,
    branchName: 'All Branches',
  };

  const snapHoliday = computeAttendanceSnapshot({
    employees: [emp1, emp2],
    rowsForDate: [],
    holidays: [holidayAllBranches],
    nowIst: holidayClock,
  });

  assert.strictEqual(snapHoliday.holiday, 2, 'Test 5: holiday count must be 2 for all-branch holiday');
  assert.strictEqual(snapHoliday.present, 0, 'Test 5: present must be 0 on holiday');
  assert.strictEqual(snapHoliday.late, 0, 'Test 5: late must be 0 on holiday');
  assert.strictEqual(snapHoliday.absentCount, 0, 'Test 5: absent must be 0 on holiday');
  console.log('✔ Test 5 passed: All-branch holiday (holiday=expected, present=0, absent=0)');
}

// =========================================================================
// TEST 6: A holiday for one branch
// Expected: Branch employees get holiday, other branch employees get normal day
// =========================================================================
{
  const clock = new Date('2026-10-28T10:00:00+05:30'); // Wednesday 10:00 AM
  const empPune = createMockEmployee('empPune', { branch: 'Pune Facility', branchId: 'b-pune' });
  const empRajkot = createMockEmployee('empRajkot', { branch: 'Head Office (Rajkot)', branchId: 'b-rajkot' });

  const puneHoliday = {
    id: 'hol-pune',
    name: 'Pune Regional Holiday',
    date: '2026-10-28',
    branchId: 'b-pune',
    branchName: 'Pune Facility',
  };

  const snap = computeAttendanceSnapshot({
    employees: [empPune, empRajkot],
    rowsForDate: [],
    holidays: [puneHoliday],
    nowIst: clock,
  });

  assert.strictEqual(snap.holiday, 1, 'Test 6: Pune employee is on holiday');
  assert.strictEqual(snap.notPunched.pastShiftStart, 1, 'Test 6: Rajkot employee at 10:00 AM is pastShiftStart');
  console.log('✔ Test 6 passed: Branch-specific holiday isolation');
}

// =========================================================================
// TEST 7: Approved leave
// Expected: onLeave increments, present = 0
// =========================================================================
{
  const clock = new Date('2026-10-28T10:00:00+05:30');
  const empOnLeave = createMockEmployee('empLeave');
  const empNormal = createMockEmployee('empNormal');

  const leave = {
    id: 'leave-1',
    employeeId: 'empLeave',
    type: 'Sick Leave',
    reason: 'Fever',
    status: 'approved',
  };

  const snap = computeAttendanceSnapshot({
    employees: [empOnLeave, empNormal],
    rowsForDate: [],
    leaves: [leave],
    nowIst: clock,
  });

  assert.strictEqual(snap.onLeave, 1, 'Test 7: onLeave must be 1');
  assert.strictEqual(snap.present, 0, 'Test 7: present must be 0');
  console.log('✔ Test 7 passed: Approved leave');
}

// =========================================================================
// TEST 8: Outdoor Duty (OD)
// Expected: outdoorDuty count increments
// =========================================================================
{
  const clock = new Date('2026-10-28T10:00:00+05:30');
  const empOD = createMockEmployee('empOD');

  const od = {
    id: 'od-1',
    employeeId: 'empOD',
    type: 'Outdoor Duty',
    reason: 'Client meeting at factory',
  };

  const snap = computeAttendanceSnapshot({
    employees: [empOD],
    rowsForDate: [],
    outdoorDuty: [od],
    nowIst: clock,
  });

  assert.strictEqual(snap.outdoorDuty, 1, 'Test 8: outdoorDuty must be 1');
  console.log('✔ Test 8 passed: Outdoor Duty tracking');
}

// =========================================================================
// TEST 9: A row without punchIn
// Expected: Never counted as present
// =========================================================================
{
  const clock = new Date('2026-10-28T10:00:00+05:30');
  const emp = createMockEmployee('emp9');

  const placeholderRow1 = { employeeId: 'emp9', punchIn: null, status: 'absent' };
  const res1 = resolveDayStatus({
    employee: emp,
    date: '2026-10-28',
    realRow: placeholderRow1,
    now: clock,
  });
  assert.notStrictEqual(res1.status, 'present', 'Test 9: null punchIn must never be present');

  const placeholderRow2 = { employeeId: 'emp9', punchIn: '--:--', status: 'present' };
  const res2 = resolveDayStatus({
    employee: emp,
    date: '2026-10-28',
    realRow: placeholderRow2,
    now: clock,
  });
  assert.notStrictEqual(res2.status, 'present', 'Test 9: "--:--" punchIn must never be present');
  console.log('✔ Test 9 passed: Row without valid punchIn never counts as present');
}

// =========================================================================
// TEST 10: Exited employee
// Expected: Excluded from snapshot and daily status marked not_employed
// =========================================================================
{
  const clock = new Date('2026-10-28T10:00:00+05:30');
  const exitedEmp = createMockEmployee('empExited', {
    status: 'terminated',
    lifecycleEvents: [
      {
        eventType: 'termination',
        eventDate: new Date('2026-08-31T00:00:00Z'),
        newValue: JSON.stringify({ lastWorkingDate: '2026-08-31' }),
      },
    ],
  });

  const snap = computeAttendanceSnapshot({
    employees: [exitedEmp],
    rowsForDate: [],
    nowIst: clock,
  });
  assert.strictEqual(snap.expected, 0, 'Test 10: exited employee must be excluded from expected count');

  const res = resolveDayStatus({
    employee: exitedEmp,
    date: '2026-10-28',
    now: clock,
  });
  assert.strictEqual(res.status, 'not_employed', 'Test 10: status must be not_employed');
  console.log('✔ Test 10 passed: Exited employee excluded after separation');
}

// =========================================================================
// TEST 11: Employee with ONLY a shift string and no shiftId
// Expected: Parsed times, noShiftAssigned = 0
// =========================================================================
{
  const shiftParsed = resolveEmployeeShift(null, 'General Shift (09:30 AM - 06:30 PM)');
  assert.strictEqual(shiftParsed.isResolved, true, 'Test 11: Shift string must be resolved');
  assert.strictEqual(shiftParsed.inMinutes, 570, 'Test 11: inMinutes must be 570 (09:30 AM)');
  assert.strictEqual(shiftParsed.outMinutes, 1110, 'Test 11: outMinutes must be 1110 (06:30 PM)');

  const emp = createMockEmployee('emp11', { shiftRel: null, shift: 'General Shift (09:30 AM - 06:30 PM)' });
  const snap = computeAttendanceSnapshot({
    employees: [emp],
    rowsForDate: [],
    nowIst: new Date('2026-10-28T05:00:00+05:30'),
  });
  assert.strictEqual(snap.noShiftAssigned, 0, 'Test 11: noShiftAssigned must be 0 for legacy shift string');
  console.log('✔ Test 11 passed: Legacy shift string parsing (100% resolved, 0 unassigned)');
}

// =========================================================================
// TEST 12: Employee who punches on a Sunday (Worked on Off Day)
// Expected: Counts as present, flagged worked on off day, remaining are weekly_off
// =========================================================================
{
  const sundayClock = new Date('2026-10-25T11:00:00+05:30'); // Sunday
  const empSundayWorker = createMockEmployee('empSunWork');
  const empSundayOff = createMockEmployee('empSunOff');

  const sundayPunchRow = {
    employeeId: 'empSunWork',
    punchIn: '09:15 AM',
    punchOut: '06:00 PM',
    status: 'present',
    location: 'Head Office Biometric Gate #1',
  };

  const snap = computeAttendanceSnapshot({
    employees: [empSundayWorker, empSundayOff],
    rowsForDate: [sundayPunchRow],
    nowIst: sundayClock,
  });

  assert.strictEqual(snap.expected, 2, 'Test 12: expected = 2');
  assert.strictEqual(snap.present, 1, 'Test 12: worker counted as present on Sunday');
  assert.strictEqual(snap.weeklyOff, 1, 'Test 12: unpunched employee remains weeklyOff');

  const resWorker = resolveDayStatus({
    employee: empSundayWorker,
    date: '2026-10-25',
    realRow: sundayPunchRow,
    isWeeklyOff: true,
    now: sundayClock,
  });
  assert.strictEqual(resWorker.status, 'present', 'Test 12: resolved status is present');
  assert.strictEqual(resWorker.workedOnOffDay, true, 'Test 12: workedOnOffDay must be true');
  console.log('✔ Test 12 passed: Punch on Sunday (counts as present, workedOnOffDay=true)');
}

console.log('\n🎉 ALL 12 ATTENDANCE RESOLVER & SNAPSHOT SUITE TESTS PASSED WITH 100% SUCCESS!');
