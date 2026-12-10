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
  EARLY_GRACE_MINUTES,
  evaluatePunchStatus,
  isAlwaysPresentEmployee,
  isDirectorOrCeo,
  ALWAYS_PRESENT_EMPLOYEE_CODES,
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
    weeklyOff: opts.weeklyOff ?? 'Sunday',
    workingSite: opts.workingSite ?? 'Office',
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
// Grace period = 5 mins.
// At 08:35:
//   - 08:30 shift cutoff is 08:35 -> 08:35 <= 08:35 -> yetToStart
//   - 09:30 shift cutoff is 09:35 -> 08:35 <= 09:35 -> yetToStart
// At 08:50:
//   - 08:30 shift (cutoff 08:35) is now past shift start -> pastShiftStart
//   - 09:30 shift (cutoff 09:35) is still yetToStart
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
  console.log('✔ Test 2 passed: 08:35 vs 08:50 shift boundary evaluation (5-min grace)');
}

// =========================================================================
// TEST 3: Late vs Present boundaries (5-min grace period across shifts)
// 09:00 AM shift:
//   09:05 AM -> Present
//   09:06 AM -> Late
// 10:00 AM shift:
//   10:05 AM -> Present
//   10:06 AM -> Late
// 09:30 AM shift:
//   09:35 AM -> Present
//   09:36 AM -> Late
// =========================================================================
{
  const date = '2026-10-28';

  // 1. 09:00 AM Shift
  const emp9am = createMockEmployee('emp9am', { shift: 'Morning Shift (09:00 AM - 06:00 PM)' });
  const res905 = resolveDayStatus({
    employee: emp9am,
    date,
    realRow: { punchIn: '09:05 AM', punchOut: '06:00 PM', workingHours: '8h 55m' },
  });
  assert.strictEqual(res905.status, 'present', 'Test 3a: 09:00 shift at 09:05 AM is present (on time)');

  const res906 = resolveDayStatus({
    employee: emp9am,
    date,
    realRow: { punchIn: '09:06 AM', punchOut: '04:30 PM', workingHours: '7h 24m' },
  });
  assert.strictEqual(res906.status, 'half_day', 'Test 3b: 09:00 shift at 09:06 AM (<8h) is half_day');

  const res906Full = resolveDayStatus({
    employee: emp9am,
    date,
    realRow: { punchIn: '09:06 AM', punchOut: '06:00 PM', workingHours: '8h 54m' },
  });
  assert.strictEqual(res906Full.status, 'present', 'Test 3b2: 09:00 shift at 09:06 AM - 06:00 PM (>=8h full day) is present');

  // 2. 10:00 AM Shift
  const emp10am = createMockEmployee('emp10am', { shift: 'Office Shift (10:00 AM - 07:00 PM)' });
  const res1005 = resolveDayStatus({
    employee: emp10am,
    date,
    realRow: { punchIn: '10:05 AM', punchOut: '07:00 PM', workingHours: '8h 55m' },
  });
  assert.strictEqual(res1005.status, 'present', 'Test 3c: 10:00 shift at 10:05 AM is present (on time)');

  const res1006 = resolveDayStatus({
    employee: emp10am,
    date,
    realRow: { punchIn: '10:06 AM', punchOut: '05:30 PM', workingHours: '7h 24m' },
  });
  assert.strictEqual(res1006.status, 'half_day', 'Test 3d: 10:00 shift at 10:06 AM (<8h) is half_day');

  // 3. 09:30 AM Shift
  const emp930 = createMockEmployee('emp3', { shift: 'General Shift (09:30 AM - 06:30 PM)' });
  const res934 = resolveDayStatus({
    employee: emp930,
    date,
    realRow: { punchIn: '09:34 AM', punchOut: '06:30 PM', workingHours: '8h 56m' },
  });
  assert.strictEqual(res934.status, 'present', 'Test 3e: 09:34 AM punch must resolve to present');

  const res935 = resolveDayStatus({
    employee: emp930,
    date,
    realRow: { punchIn: '09:35 AM', punchOut: '06:30 PM', workingHours: '8h 55m' },
  });
  assert.strictEqual(res935.status, 'present', 'Test 3f: 09:35 AM punch must resolve to present');

  const res936 = resolveDayStatus({
    employee: emp930,
    date,
    realRow: { punchIn: '09:36 AM', punchOut: '05:00 PM', workingHours: '7h 24m' },
  });
  assert.strictEqual(res936.status, 'half_day', 'Test 3g: 09:36 AM punch (<8h) must resolve to half_day');
  console.log('✔ Test 3 passed: 5-minute grace period boundaries (9:00, 10:00, and 9:30 shifts)');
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
    punchOut: '06:30 PM',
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

// =========================================================================
// TEST 13: Plant (Wednesday) vs Office (Sunday) Weekly-Off Policy
// Plant employees have Wednesday off, Office staff have Sunday off.
// Weekly-off must NEVER mark employees as absent.
// =========================================================================
{
  const wednesdayDate = '2026-10-28'; // Wednesday
  const sundayDate = '2026-10-25';    // Sunday
  const wednesdayClock = new Date('2026-10-28T18:00:00+05:30');
  const sundayClock = new Date('2026-10-25T18:00:00+05:30');

  const plantEmp = createMockEmployee('empPlant', {
    workingSite: 'Plant',
    weeklyOff: 'Wednesday',
    department: 'PRODUCTION',
  });

  const officeEmp = createMockEmployee('empOffice', {
    workingSite: 'Office',
    weeklyOff: 'Sunday',
    department: 'ADMIN',
  });

  // On Wednesday: Plant employee is on weekly off; Office employee is working day
  const resPlantWed = resolveDayStatus({
    employee: plantEmp,
    date: wednesdayDate,
    now: wednesdayClock,
  });
  assert.strictEqual(resPlantWed.status, 'weekly_off', 'Test 13a: Plant employee status must be weekly_off on Wednesday');
  assert.strictEqual(resPlantWed.location, 'Weekly Off (Wednesday)', 'Test 13b: Location shows Wednesday weekly off');
  assert.notStrictEqual(resPlantWed.status, 'absent', 'Test 13c: Plant employee must NOT be marked absent on Wednesday');

  // Past Wednesday (e.g. 2026-10-21):
  // Plant employee was on weekly off -> status: weekly_off
  const resPlantPastWed = resolveDayStatus({
    employee: plantEmp,
    date: '2026-10-21',
    now: wednesdayClock,
  });
  assert.strictEqual(resPlantPastWed.status, 'weekly_off', 'Test 13d: Plant employee is weekly_off on past Wednesday');

  // Office employee on past Wednesday (unpunched) -> status: absent
  const resOfficePastWed = resolveDayStatus({
    employee: officeEmp,
    date: '2026-10-21',
    now: wednesdayClock,
  });
  assert.strictEqual(resOfficePastWed.status, 'absent', 'Test 13e: Office employee is absent on past unpunched Wednesday');

  // On Sunday (2026-10-25): Office employee is on weekly off; Plant employee is working day
  const resOfficeSun = resolveDayStatus({
    employee: officeEmp,
    date: sundayDate,
    now: sundayClock,
  });
  assert.strictEqual(resOfficeSun.status, 'weekly_off', 'Test 13f: Office employee status must be weekly_off on Sunday');
  assert.strictEqual(resOfficeSun.location, 'Weekly Off (Sunday)', 'Test 13g: Location shows Sunday weekly off');
  assert.notStrictEqual(resOfficeSun.status, 'absent', 'Test 13h: Office employee must NOT be marked absent on Sunday');

  // Past Sunday (e.g. 2026-10-18):
  // Office employee was on weekly off -> status: weekly_off
  const resOfficePastSun = resolveDayStatus({
    employee: officeEmp,
    date: '2026-10-18',
    now: wednesdayClock,
  });
  assert.strictEqual(resOfficePastSun.status, 'weekly_off', 'Test 13i: Office employee is weekly_off on past Sunday');

  // Plant employee on past Sunday (unpunched) -> status: absent
  const resPlantPastSun = resolveDayStatus({
    employee: plantEmp,
    date: '2026-10-18',
    now: wednesdayClock,
  });
  assert.strictEqual(resPlantPastSun.status, 'absent', 'Test 13j: Plant employee is absent on past unpunched Sunday');

  // Snapshot on Wednesday:
  const snapWed = computeAttendanceSnapshot({
    employees: [plantEmp, officeEmp],
    rowsForDate: [],
    nowIst: wednesdayClock,
  });
  assert.strictEqual(snapWed.weeklyOff, 1, 'Test 13k: Wednesday snapshot counts Plant employee as weeklyOff');
  assert.strictEqual(snapWed.notPunched.pastShiftStart, 1, 'Test 13l: Wednesday snapshot counts unpunched Office employee as pastShiftStart');

  // Snapshot on Sunday:
  const snapSun = computeAttendanceSnapshot({
    employees: [plantEmp, officeEmp],
    rowsForDate: [],
    nowIst: sundayClock,
  });
  assert.strictEqual(snapSun.weeklyOff, 1, 'Test 13m: Sunday snapshot counts Office employee as weeklyOff');
  assert.strictEqual(snapSun.notPunched.pastShiftStart, 1, 'Test 13n: Sunday snapshot counts unpunched Plant employee as pastShiftStart');

  console.log('✔ Test 13 passed: Plant (Wednesday) vs Office (Sunday) weekly-off resolution & no false absence');
}

// =========================================================================
// TEST 14: Whitelist of Always Present employees (1001, 1101, 10022, 112, 111)
// Expected:
//   - Employees with codes 1001, 1101, 10022, 112, 111 (and DIR-111, DIR-112)
//     always resolve to 'present', 09:30 AM to 06:30 PM, 9.0 hrs, even with no punch row.
//   - computeAttendanceSnapshot marks all 5 as present.
// =========================================================================
{
  const targetCodes = ['1001', '1101', '10022', '112', '111', 'DIR-111', 'DIR-112'];
  const testDate = '2026-10-28';
  const midDayClock = new Date('2026-10-28T14:00:00+05:30');

  for (const code of targetCodes) {
    const emp = {
      id: `emp-${code.toLowerCase()}`,
      employeeCode: code,
      status: 'active',
      department: 'ANY_DEPT',
      designation: 'ANY_ROLE',
      shift: 'General Shift (09:30 AM - 06:30 PM)',
    };

    assert.strictEqual(
      isAlwaysPresentEmployee(emp),
      true,
      `Test 14a: Code ${code} must be recognized as always present`
    );
    assert.strictEqual(
      isDirectorOrCeo(emp),
      true,
      `Test 14b: isDirectorOrCeo alias must return true for code ${code}`
    );

    const resolved = resolveDayStatus({
      employee: emp,
      date: testDate,
      realRow: null,
      now: midDayClock,
    });

    assert.strictEqual(resolved.status, 'present', `Test 14c: Code ${code} status must be present without punch`);
    assert.strictEqual(resolved.punchIn, '09:30 AM', `Test 14d: Code ${code} default punchIn must be 09:30 AM`);
    assert.strictEqual(resolved.punchOut, '06:30 PM', `Test 14e: Code ${code} default punchOut must be 06:30 PM`);
    assert.strictEqual(resolved.workingHours, '9.0 hrs', `Test 14f: Code ${code} default workingHours must be 9.0 hrs`);
  }

  // Snapshot with only these 5 employees: strictly excluded from dashboard attendance snapshots
  const targetEmps = ['1001', '1101', '10022', '112', '111'].map((code) =>
    createMockEmployee(`emp-${code}`, { employeeCode: code, shift: 'General Shift (09:30 AM - 06:30 PM)' })
  );

  const snapshot = computeAttendanceSnapshot({
    employees: targetEmps,
    rowsForDate: [],
    nowIst: midDayClock,
  });

  assert.strictEqual(snapshot.expected, 0, 'Test 14g: snapshot expected must be 0 (always-present employees excluded from dashboard snapshot)');
  assert.strictEqual(snapshot.present, 0, 'Test 14h: snapshot present must be 0 (always-present employees excluded from dashboard snapshot)');
  assert.strictEqual(snapshot.absentCount, 0, 'Test 14i: snapshot absent must be 0');
  assert.strictEqual(snapshot.notPunched.pastShiftStart, 0, 'Test 14j: snapshot pastShiftStart must be 0');
  assert.strictEqual(snapshot.notPunched.yetToStart, 0, 'Test 14k: snapshot yetToStart must be 0');
  console.log('✔ Test 14 passed: Strict employee codes 1001, 1101, 10022, 112, 111 always resolve to present and are excluded from dashboard snapshots');
}

// =========================================================================
// TEST 15: Removal of old broad designation/department/role checks
// Expected:
//   - An employee with designation 'Director' or 'CEO' but code NOT in 1001, 1101, 10022, 112, 111
//     must NOT be auto-marked present.
//   - An employee in department 'MANAGEMENT' but code NOT in the whitelist must NOT be auto-marked present.
//   - An employee with role 'super_admin' but code NOT in the whitelist must NOT be auto-marked present.
// =========================================================================
{
  const nonTargetEmps = [
    { id: 'emp-other-dir', employeeCode: '9999', designation: 'DIRECTOR', department: 'PRODUCTION' },
    { id: 'emp-other-ceo', employeeCode: '8888', designation: 'CEO', department: 'SALES' },
    { id: 'emp-other-mgmt', employeeCode: '7777', designation: 'Lead Officer', department: 'MANAGEMENT' },
    { id: 'emp-other-admin', employeeCode: '6666', designation: 'Executive', role: 'super_admin' },
  ];

  for (const emp of nonTargetEmps) {
    assert.strictEqual(
      isAlwaysPresentEmployee(emp),
      false,
      `Test 15a: Non-whitelisted employee ${emp.employeeCode} (${emp.designation || emp.department}) must NOT be always present`
    );
    assert.strictEqual(
      isDirectorOrCeo(emp),
      false,
      `Test 15b: isDirectorOrCeo alias must return false for non-whitelisted employee ${emp.employeeCode}`
    );
  }

  // When unpunched at 14:00 on a working Wednesday, non-whitelisted management employee must be not_punched / pastShiftStart
  const afternoonClock = new Date('2026-10-28T14:00:00+05:30');
  const otherMgmtEmp = createMockEmployee('otherMgmt', {
    employeeCode: '7777',
    department: 'MANAGEMENT',
    designation: 'Director of Growth',
    shift: 'General Shift (09:30 AM - 06:30 PM)',
  });

  const resolved = resolveDayStatus({
    employee: otherMgmtEmp,
    date: '2026-10-28',
    realRow: null,
    now: afternoonClock,
  });

  assert.notStrictEqual(
    resolved.status,
    'present',
    'Test 15c: Non-whitelisted management employee must NOT be auto-marked present'
  );

  console.log('✔ Test 15 passed: Old broad designation, department, and role checks successfully removed');
}

// =========================================================================
// TEST 16: Late In -> Half Day, Early Out -> Half Day, Approved 1-Hr Permission Grace
// =========================================================================
{
  const generalShift = resolveEmployeeShift(null, 'General Shift (09:30 AM - 06:30 PM)');
  const emp = createMockEmployee('emp16', { shift: 'General Shift (09:30 AM - 06:30 PM)' });
  const date = '2026-10-28';

  // 1. Early punch-out without permission (< 8h worked) -> half_day
  const earlyOutNoPerm = evaluatePunchStatus({
    punchIn: '09:30 AM',
    punchOut: '05:00 PM',
    shift: generalShift,
    approvedPermissions: [],
  });
  assert.strictEqual(earlyOutNoPerm.status, 'half_day', 'Test 16a: Early punch-out (<8h) without permission is half_day');
  assert.strictEqual(earlyOutNoPerm.isEarlyOut, true);

  // 2. Pending or rejected 1-hr permission must NOT grant grace (< 8h worked)
  const pendingPerm = [{ type: 'late_coming', durationMinutes: 60, status: 'pending_hr' }];
  const latePending = evaluatePunchStatus({
    punchIn: '10:45 AM',
    punchOut: '06:30 PM',
    shift: generalShift,
    approvedPermissions: pendingPerm,
  });
  assert.strictEqual(latePending.status, 'half_day', 'Test 16b: pending_hr 1-hr permission must NOT grant grace');

  const rejectedPerm = [{ type: 'early_going', durationMinutes: 60, status: 'rejected' }];
  const earlyRejected = evaluatePunchStatus({
    punchIn: '09:30 AM',
    punchOut: '05:15 PM',
    shift: generalShift,
    approvedPermissions: rejectedPerm,
  });
  assert.strictEqual(earlyRejected.status, 'half_day', 'Test 16c: rejected 1-hr permission must NOT grant grace');

  // 3. Approved 1-hr late_coming -> 09:30 + 5m + 60m = 10:35 AM max -> present within, half_day beyond
  const approvedLatePerm = [{ type: 'late_coming', durationMinutes: 60, status: 'approved' }];
  const lateApprovedWithin = evaluatePunchStatus({
    punchIn: '10:35 AM',
    punchOut: '06:30 PM',
    shift: generalShift,
    approvedPermissions: approvedLatePerm,
  });
  assert.strictEqual(lateApprovedWithin.status, 'present', 'Test 16d: Approved 1-hr late_coming up to 10:35 AM is present');

  const lateApprovedExceeded = evaluatePunchStatus({
    punchIn: '10:36 AM',
    punchOut: '06:30 PM',
    shift: generalShift,
    approvedPermissions: approvedLatePerm,
  });
  assert.strictEqual(lateApprovedExceeded.status, 'half_day', 'Test 16e: Even with approved 1-hr late_coming, 10:36 AM is half_day');

  // 4. Approved 1-hr early_going -> 06:30 PM - 60m = 05:30 PM min -> present at 05:30 PM, half_day at 05:29 PM
  const approvedEarlyPerm = [{ type: 'early_going', durationMinutes: 60, status: 'approved' }];
  const earlyApprovedWithin = evaluatePunchStatus({
    punchIn: '09:30 AM',
    punchOut: '05:30 PM',
    shift: generalShift,
    approvedPermissions: approvedEarlyPerm,
  });
  assert.strictEqual(earlyApprovedWithin.status, 'present', 'Test 16f: Approved 1-hr early_going at 05:30 PM is present');

  const earlyApprovedExceeded = evaluatePunchStatus({
    punchIn: '09:30 AM',
    punchOut: '05:29 PM',
    shift: generalShift,
    approvedPermissions: approvedEarlyPerm,
  });
  assert.strictEqual(earlyApprovedExceeded.status, 'half_day', 'Test 16g: Even with approved 1-hr early_going, 05:29 PM is half_day');

  // 5. resolveDayStatus honors approvedPermissions on past rows too (overriding stale DB 'late' / 'half_day' when !isManualOverride)
  const resolvedPastLateWithoutPerm = resolveDayStatus({
    employee: emp,
    date,
    realRow: { punchIn: '11:00 AM', punchOut: '06:30 PM', status: 'late', isManualOverride: false },
  });
  assert.strictEqual(resolvedPastLateWithoutPerm.status, 'half_day', 'Test 16h: Historical late row (<8h) resolves to half_day');

  const resolvedPastLateWithApprovedPerm = resolveDayStatus({
    employee: emp,
    date,
    realRow: { punchIn: '10:00 AM', punchOut: '06:30 PM', status: 'half_day', isManualOverride: false },
    approvedPermissions: approvedLatePerm,
  });
  assert.strictEqual(resolvedPastLateWithApprovedPerm.status, 'present', 'Test 16i: Historical row with approved 1-hr permission resolves to present');

  console.log('✔ Test 16 passed: Late-in/early-out half-day + approved 1-hr permission grace rules');
}

console.log('\n🎉 ALL 16 ATTENDANCE RESOLVER & SNAPSHOT SUITE TESTS PASSED WITH 100% SUCCESS!');
