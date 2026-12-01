import assert from 'assert';
import {
  determinePunchType,
  resolveEmployeeShift,
  resolveAttendanceDate,
  parseTimeToMinutesTolerant,
  formatMinutesTo12Hour,
  formatWorkingDuration,
  RecordedPunch,
  ShiftInfo,
  PunchRulesConfig,
} from '../utils/facePunchRules.js';

console.log('🧪 Starting Unit Tests for determinePunchType and Shift Utilities...\n');

const defaultConfig: PunchRulesConfig = {
  LUNCH_WINDOW_START: '12:00',
  LUNCH_WINDOW_END: '14:00',
  FACE_PUNCH_COOLDOWN_SECONDS: 60,
  LATE_GRACE_MINUTES: 5,
  MIN_GAP_AFTER_LUNCH_IN_MINUTES: 5,
  SHIFT_END_EARLY_TOLERANCE_MINUTES: 30,
};

// Standard General Shift: 09:30 AM to 06:30 PM (9 hours)
const generalShift = resolveEmployeeShift(null, 'General Shift (09:30 AM - 06:30 PM)');

// Helper to create an IST Date on 2026-10-08 at HH:MM:SS
function makeISTDate(hours: number, minutes: number, seconds = 0): Date {
  // IST is UTC+05:30.
  // To construct a Date whose Asia/Kolkata local time is hours:minutes:seconds on 2026-10-08:
  const istOffsetMinutes = 5 * 60 + 30; // 330 min
  const utcHours = Math.floor((hours * 60 + minutes - istOffsetMinutes) / 60);
  const utcMins = ((hours * 60 + minutes - istOffsetMinutes) % 60 + 60) % 60;
  return new Date(Date.UTC(2026, 9, 8, utcHours, utcMins, seconds));
}

// -------------------------------------------------------------
// Test 1: Tolerant Time Parser
// -------------------------------------------------------------
console.log('Test 1: parseTimeToMinutesTolerant handles various formats');
assert.strictEqual(parseTimeToMinutesTolerant('09:30'), 570);
assert.strictEqual(parseTimeToMinutesTolerant('9:30 AM'), 570);
assert.strictEqual(parseTimeToMinutesTolerant('09:30 AM'), 570);
assert.strictEqual(parseTimeToMinutesTolerant('18:30'), 1110);
assert.strictEqual(parseTimeToMinutesTolerant('06:30 PM'), 1110);
assert.strictEqual(parseTimeToMinutesTolerant('6:30 PM'), 1110);
assert.strictEqual(parseTimeToMinutesTolerant('12:00 PM'), 720);
assert.strictEqual(parseTimeToMinutesTolerant('12:00 AM'), 0);
assert.strictEqual(parseTimeToMinutesTolerant('invalid'), null);
console.log('✅ Test 1 passed');

// -------------------------------------------------------------
// Test 2: First punch of the day inside lunch window -> CHECK_IN (not LUNCH_OUT)
// -------------------------------------------------------------
console.log('Test 2: First punch inside lunch window -> CHECK_IN');
const time1230 = makeISTDate(12, 30); // 12:30 PM (inside lunch window 12:00-14:00)
const res2 = determinePunchType([], time1230, generalShift, defaultConfig);
assert.strictEqual(res2.shouldRecord, true);
assert.strictEqual(res2.punchType, 'CHECK_IN');
assert.strictEqual(res2.punchNumber, 1);
assert.strictEqual(res2.late, true); // Arrived at 12:30 PM for a 09:30 AM shift
assert.strictEqual(res2.message, 'Punching In');
console.log('✅ Test 2 passed');

// -------------------------------------------------------------
// Test 3: Standard 4-punch flow: CHECK_IN -> LUNCH_OUT -> LUNCH_IN -> CHECK_OUT
// -------------------------------------------------------------
console.log('Test 3: Standard 4-punch flow (In -> Lunch Out -> Lunch In -> Out)');
// 3a. Morning Punch In at 09:25 AM (on time)
const punch1Time = makeISTDate(9, 25);
const res3a = determinePunchType([], punch1Time, generalShift, defaultConfig);
assert.strictEqual(res3a.punchType, 'CHECK_IN');
assert.strictEqual(res3a.punchNumber, 1);
assert.strictEqual(res3a.late, false);

const punches3: RecordedPunch[] = [
  { type: 'CHECK_IN', time: '09:25 AM', timestamp: punch1Time, punchNumber: 1 },
];

// 3b. Lunch Out at 01:15 PM (inside lunch window 12:00-14:00, before shift end 18:30 - 30m = 18:00)
const punch2Time = makeISTDate(13, 15);
const res3b = determinePunchType(punches3, punch2Time, generalShift, defaultConfig);
assert.strictEqual(res3b.punchType, 'LUNCH_OUT');
assert.strictEqual(res3b.punchNumber, 2);
assert.strictEqual(res3b.message, 'Lunch Out');

punches3.push({ type: 'LUNCH_OUT', time: '01:15 PM', timestamp: punch2Time, punchNumber: 2 });

// 3c. Lunch In at 02:00 PM
const punch3Time = makeISTDate(14, 0);
const res3c = determinePunchType(punches3, punch3Time, generalShift, defaultConfig);
assert.strictEqual(res3c.punchType, 'LUNCH_IN');
assert.strictEqual(res3c.punchNumber, 3);
assert.strictEqual(res3c.message, 'Welcome back from lunch');

punches3.push({ type: 'LUNCH_IN', time: '02:00 PM', timestamp: punch3Time, punchNumber: 3 });

// 3d. Check Out at 06:35 PM (after 5 min from lunch in, evening departure)
const punch4Time = makeISTDate(18, 35);
const res3d = determinePunchType(punches3, punch4Time, generalShift, defaultConfig);
assert.strictEqual(res3d.punchType, 'CHECK_OUT');
assert.strictEqual(res3d.punchNumber, 4);
assert.strictEqual(res3d.earlyLeave, false);
assert.strictEqual(res3d.message, 'Punching Out, day complete');
console.log('✅ Test 3 passed');

// -------------------------------------------------------------
// Test 4: Direct morning-to-evening (CHECK_IN -> CHECK_OUT with NO lunch)
// -------------------------------------------------------------
console.log('Test 4: Direct morning-to-evening check-out without lunch');
const directPunches: RecordedPunch[] = [
  { type: 'CHECK_IN', time: '09:20 AM', timestamp: makeISTDate(9, 20), punchNumber: 1 },
];
// Evening scan at 18:30 (outside lunch window, and after 18:00 threshold)
const res4 = determinePunchType(directPunches, makeISTDate(18, 30), generalShift, defaultConfig);
assert.strictEqual(res4.shouldRecord, true);
assert.strictEqual(res4.punchType, 'CHECK_OUT');
assert.strictEqual(res4.punchNumber, 2);
assert.strictEqual(res4.earlyLeave, false);
assert.strictEqual(res4.message, 'Punching Out, day complete');
console.log('✅ Test 4 passed');

// -------------------------------------------------------------
// Test 5: Shift ending at 1 PM (overlap between lunch window and shift end tolerance)
// -------------------------------------------------------------
console.log('Test 5: Shift ending at 1:00 PM (13:00) with shift end tolerance');
// Half-day morning shift: 08:30 AM to 01:00 PM
const morningHalfShift = resolveEmployeeShift(
  { inTime: '08:30 AM', outTime: '01:00 PM', workingHours: '4h 30m' },
  null
);
// Shift end tolerance: 13:00 (780m) - 30m = 12:30 (750m).
// Employee punched in at 08:30 AM.
// At 12:45 PM (which is inside lunch window 12:00-14:00, BUT past 12:30 shift end tolerance threshold):
// Server must decide CHECK_OUT, NOT LUNCH_OUT!
const morningPunches: RecordedPunch[] = [
  { type: 'CHECK_IN', time: '08:30 AM', timestamp: makeISTDate(8, 30), punchNumber: 1 },
];
const res5 = determinePunchType(morningPunches, makeISTDate(12, 45), morningHalfShift, defaultConfig);
assert.strictEqual(res5.punchType, 'CHECK_OUT');
assert.strictEqual(res5.message, 'Punching Out, day complete');
console.log('✅ Test 5 passed');

// -------------------------------------------------------------
// Test 6: Night shift handling (e.g. 20:00 to 05:00)
// -------------------------------------------------------------
console.log('Test 6: Night shift resolution and punch determination');
const nightShift = resolveEmployeeShift(
  { name: 'Night Shift', inTime: '20:00', outTime: '05:00', workingHours: '9h 00m' },
  null
);
assert.strictEqual(nightShift.isNightShift, true);
assert.strictEqual(nightShift.workingMinutes, 540); // 9 hours

// A punch at 03:00 AM on Oct 9 belongs to the shift starting Oct 8
const earlyMorningOct9 = makeISTDate(3, 0);
const dateRes = resolveAttendanceDate(earlyMorningOct9, nightShift);
assert.strictEqual(dateRes.dateString, '2026-10-07'); // Since mock makeISTDate uses 2026-10-08, yesterday is 2026-10-07
console.log('✅ Test 6 passed');

// -------------------------------------------------------------
// Test 7: Duplicate scan within FACE_PUNCH_COOLDOWN_SECONDS
// -------------------------------------------------------------
console.log('Test 7: Cooldown protection within 60 seconds');
const baseTime = makeISTDate(9, 30, 0);
const recentPunches: RecordedPunch[] = [
  { type: 'CHECK_IN', time: '09:30 AM', timestamp: baseTime, punchNumber: 1 },
];
// Scanned 20 seconds later
const scan20sLater = new Date(baseTime.getTime() + 20 * 1000);
const res7 = determinePunchType(recentPunches, scan20sLater, generalShift, defaultConfig);
assert.strictEqual(res7.shouldRecord, false);
assert.strictEqual(res7.isCooldown, true);
assert.strictEqual(res7.message, 'Already punched at 09:30 AM');
console.log('✅ Test 7 passed');

// -------------------------------------------------------------
// Test 8: Punch after CHECK_OUT already recorded
// -------------------------------------------------------------
console.log('Test 8: Punch attempt after CHECK_OUT -> alreadyCompleted');
const completedPunches: RecordedPunch[] = [
  { type: 'CHECK_IN', time: '09:30 AM', timestamp: makeISTDate(9, 30), punchNumber: 1 },
  { type: 'CHECK_OUT', time: '06:30 PM', timestamp: makeISTDate(18, 30), punchNumber: 2 },
];
const res8 = determinePunchType(completedPunches, makeISTDate(18, 45), generalShift, defaultConfig);
assert.strictEqual(res8.shouldRecord, false);
assert.strictEqual(res8.alreadyCompleted, true);
assert.strictEqual(res8.message, 'Attendance already completed for today');
console.log('✅ Test 8 passed');

// -------------------------------------------------------------
// Test 9: Punch right after LUNCH_IN (< MIN_GAP_AFTER_LUNCH_IN_MINUTES)
// -------------------------------------------------------------
console.log('Test 9: Punch 2 minutes after LUNCH_IN -> gap violation rejection');
const lunchInTime = makeISTDate(14, 0, 0);
const threePunches: RecordedPunch[] = [
  { type: 'CHECK_IN', time: '09:30 AM', timestamp: makeISTDate(9, 30), punchNumber: 1 },
  { type: 'LUNCH_OUT', time: '01:15 PM', timestamp: makeISTDate(13, 15), punchNumber: 2 },
  { type: 'LUNCH_IN', time: '02:00 PM', timestamp: lunchInTime, punchNumber: 3 },
];
// Scanned at 14:02 (2 minutes after lunch in, min gap is 5 minutes)
const scan2MinLater = new Date(lunchInTime.getTime() + 2 * 60 * 1000);
const res9 = determinePunchType(threePunches, scan2MinLater, generalShift, defaultConfig);
assert.strictEqual(res9.shouldRecord, false);
assert.strictEqual(res9.isGapViolation, true);
assert.strictEqual(res9.message.includes('Please wait 3 more minutes'), true);
console.log('✅ Test 9 passed');

// -------------------------------------------------------------
// Test 10: Late check-in detection past 5-minute LATE_GRACE_MINUTES
// -------------------------------------------------------------
console.log('Test 10: Late arrival check with 5-minute grace period');
// General Shift (09:30 AM start):
// Scan at 09:35 -> On time
const res10a = determinePunchType([], makeISTDate(9, 35), generalShift, defaultConfig);
assert.strictEqual(res10a.late, false);
assert.strictEqual(res10a.status, 'present');

// Scan at 09:36 -> Late arrival (auto half_day)
const res10b = determinePunchType([], makeISTDate(9, 36), generalShift, defaultConfig);
assert.strictEqual(res10b.late, true);
assert.strictEqual(res10b.status, 'half_day');

// 9:00 AM shift:
const shift9am = resolveEmployeeShift(null, 'Morning Shift (09:00 AM - 06:00 PM)');
// 09:05 -> On time
const res905 = determinePunchType([], makeISTDate(9, 5), shift9am, defaultConfig);
assert.strictEqual(res905.late, false);
assert.strictEqual(res905.status, 'present');
// 09:06 -> Late arrival (auto half_day)
const res906 = determinePunchType([], makeISTDate(9, 6), shift9am, defaultConfig);
assert.strictEqual(res906.late, true);
assert.strictEqual(res906.status, 'half_day');

// 10:00 AM shift:
const shift10am = resolveEmployeeShift(null, 'Office Shift (10:00 AM - 07:00 PM)');
// 10:05 -> On time
const res1005 = determinePunchType([], makeISTDate(10, 5), shift10am, defaultConfig);
assert.strictEqual(res1005.late, false);
assert.strictEqual(res1005.status, 'present');
// 10:06 -> Late arrival (auto half_day)
const res1006 = determinePunchType([], makeISTDate(10, 6), shift10am, defaultConfig);
assert.strictEqual(res1006.late, true);
assert.strictEqual(res1006.status, 'half_day');
console.log('✅ Test 10 passed');

// -------------------------------------------------------------
// Test 11: Missing shift fallback
// -------------------------------------------------------------
console.log('Test 11: Missing shift fallback to 09:30 - 18:30');
const fallbackShift = resolveEmployeeShift(null, null);
assert.strictEqual(fallbackShift.inMinutes, 570); // 09:30
assert.strictEqual(fallbackShift.outMinutes, 1110); // 18:30
assert.strictEqual(fallbackShift.workingMinutes, 540); // 9h
console.log('✅ Test 11 passed');

console.log('\n🎉 ALL 11 UNIT TESTS PASSED SUCCESSFULLY!\n');
