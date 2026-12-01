import {
  getNextOccurrence,
  yearsCompleted,
  isLeapYear,
  getIstToday,
  parseMonthDay,
  getTodayCelebrations,
  buildCelebrationNotificationCopy,
} from '../utils/celebrationDates.js';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`TEST FAILED: ${message}`);
  }
  console.log(`✓ ${message}`);
}

function runDateTests() {
  console.log('--- Running Pure Date Helper Tests ---');

  // Test 1: Today is the birthday
  // Example: today is 2026-10-24, birthday on Oct 24
  const todayIst = { year: 2026, month: 10, day: 24 };
  const resToday = getNextOccurrence(10, 24, todayIst);
  assert(resToday.daysAway === 0, 'Today is birthday: daysAway === 0');
  assert(resToday.nextDate === '2026-10-24', 'Today is birthday: nextDate === "2026-10-24"');

  // Test 2: Birthday tomorrow
  // Today 2026-10-24, birthday on Oct 25
  const resTomorrow = getNextOccurrence(10, 25, todayIst);
  assert(resTomorrow.daysAway === 1, 'Birthday tomorrow: daysAway === 1');
  assert(resTomorrow.nextDate === '2026-10-25', 'Birthday tomorrow: nextDate === "2026-10-25"');

  // Test 3: Dec 28 with a Jan 3 birthday (Year rollover)
  const dec28Ist = { year: 2026, month: 12, day: 28 };
  const resJan3 = getNextOccurrence(1, 3, dec28Ist);
  assert(resJan3.daysAway === 6, 'Dec 28 with Jan 3 birthday: daysAway === 6');
  assert(resJan3.nextDate === '2027-01-03', 'Dec 28 with Jan 3 birthday: nextDate === "2027-01-03" (rollover to 2027)');
  assert(resJan3.targetYear === 2027, 'Dec 28 with Jan 3 birthday: targetYear === 2027');

  // Test 4: Feb 29 in leap year (2024 or 2028)
  assert(isLeapYear(2024) === true, '2024 is a leap year');
  assert(isLeapYear(2028) === true, '2028 is a leap year');
  assert(isLeapYear(2026) === false, '2026 is NOT a leap year');
  assert(isLeapYear(1900) === false, '1900 is NOT a leap year (divisible by 100 but not 400)');
  assert(isLeapYear(2000) === true, '2000 is a leap year (divisible by 400)');

  const jan1Leap = { year: 2028, month: 1, day: 1 };
  const resFeb29Leap = getNextOccurrence(2, 29, jan1Leap);
  assert(resFeb29Leap.nextDate === '2028-02-29', 'Feb 29 in leap year: nextDate === "2028-02-29"');
  assert(resFeb29Leap.celebrationDay === 29, 'Feb 29 in leap year: celebrated on Feb 29');

  // Test 5: Feb 29 in non-leap year (celebrated on Feb 28 in non-leap years)
  const jan1NonLeap = { year: 2026, month: 1, day: 1 };
  const resFeb29NonLeap = getNextOccurrence(2, 29, jan1NonLeap);
  assert(resFeb29NonLeap.nextDate === '2026-02-28', 'Feb 29 in non-leap year 2026: nextDate === "2026-02-28"');
  assert(resFeb29NonLeap.celebrationDay === 28, 'Feb 29 in non-leap year 2026: celebrated on Feb 28');

  // Test 6: Anniversary in exactly 30 days (window edge)
  // Today 2026-10-24, next date in 30 days: 2026-11-23 (October has 31 days: 7 days in Oct + 23 days in Nov = 30 days)
  const res30Days = getNextOccurrence(11, 23, todayIst);
  assert(res30Days.daysAway === 30, 'Anniversary in exactly 30 days: daysAway === 30');
  assert(res30Days.nextDate === '2026-11-23', 'Anniversary in exactly 30 days: nextDate === "2026-11-23"');

  // Test 7: Joining date this year (0 years completed -> must be excluded)
  const joinedThisYear = '2026-11-15';
  const occThisYear = getNextOccurrence(11, 15, todayIst);
  const yearsThisYear = yearsCompleted(joinedThisYear, occThisYear);
  assert(yearsThisYear === 0, 'Joining date this year: yearsCompleted === 0 (correctly excluded from anniversaries)');

  // Test 8: Joining date 3 years ago (completing 3 years)
  const joined3YearsAgo = '2023-11-15';
  const years3Ago = yearsCompleted(joined3YearsAgo, occThisYear);
  assert(years3Ago === 3, 'Joining date 3 years ago: yearsCompleted === 3');

  // Test 9: Date that already passed earlier this year (e.g. March 15 in Oct 2026)
  const resPassed = getNextOccurrence(3, 15, todayIst);
  assert(resPassed.nextDate === '2027-03-15', 'Passed occurrence: advances to next year "2027-03-15"');
  assert(resPassed.targetYear === 2027, 'Passed occurrence: targetYear === 2027');

  // Test 10: Today celebration detection for birthday, work anniversary, and marriage anniversary
  const mockIstDay = { year: 2026, month: 11, day: 30, dateStr: '2026-11-30' };
  const sampleEmployees = [
    {
      id: 'emp-bday',
      userId: 'usr-bday',
      employeeCode: '101',
      department: 'ENGINEERING',
      designation: 'Engineer',
      branch: 'Head Office',
      joiningDate: '2025-05-01',
      user: { id: 'usr-bday', name: 'Aarav Patel', status: 'active' },
      master: {
        dateOfBirth: '1997-11-30',
        maritalStatus: 'UnMarried',
        marriageDate: null,
      },
    },
    {
      id: 'emp-work',
      userId: 'usr-work',
      employeeCode: '102',
      department: 'ACCOUNT',
      designation: 'Accountant',
      branch: 'Head Office',
      joiningDate: '2023-11-30',
      user: { id: 'usr-work', name: 'Meera Shah', status: 'active' },
      master: {
        dateOfBirth: '1992-01-10',
        maritalStatus: 'married',
        marriageDate: '2021-11-30',
      },
    },
    {
      id: 'emp-join0',
      userId: 'usr-join0',
      employeeCode: '103',
      department: 'HR',
      designation: 'Recruiter',
      branch: 'Head Office',
      joiningDate: '2026-11-30', // Joined today (0 years) - should be excluded from work anniversary
      user: { id: 'usr-join0', name: 'Karan Mehta', status: 'active' },
      master: null,
    },
  ];

  const todayEvents = getTodayCelebrations(sampleEmployees, mockIstDay);
  assert(todayEvents.length === 3, 'Detects birthday, work anniversary (1+ yrs), and marriage anniversary while excluding 0-year joining');
  const bdayEvt = todayEvents.find((e) => e.kind === 'birthday');
  const workEvt = todayEvents.find((e) => e.kind === 'work_anniversary');
  const marrEvt = todayEvents.find((e) => e.kind === 'marriage_anniversary');
  assert(Boolean(bdayEvt && bdayEvt.entityId === 'bday-emp-bday-2026-11-30'), 'Birthday entityId matches IST date');
  assert(Boolean(workEvt && workEvt.years === 3), 'Work anniversary computes 3 years completed');
  assert(Boolean(marrEvt && marrEvt.years === 5), 'Marriage anniversary detects case-insensitive married status and 5 years');

  const bdayColleagueCopy = buildCelebrationNotificationCopy(bdayEvt!, false);
  const bdaySelfCopy = buildCelebrationNotificationCopy(bdayEvt!, true);
  assert(!bdayColleagueCopy.body.includes('1997') && !bdaySelfCopy.body.includes('1997'), 'Birthday copy never exposes birth year');

  console.log('--- All Date Helper Tests Passed Successfully! ---');
}

runDateTests();
