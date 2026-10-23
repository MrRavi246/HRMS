import assert from 'node:assert';
import {
  getExitDate,
  resolveEmployeeExitInfo,
  isEmployedOn,
  isEmployedInMonth,
  getEmploymentWindowForMonth,
  normalizeToISTMidnight,
} from '../utils/employmentWindow.js';

console.log('--- STARTING EMPLOYMENT WINDOW UNIT TESTS ---');

// 1. Active employee
const activeEmp = {
  id: 'emp-1',
  employeeCode: 'EMP-001',
  status: 'active',
  updatedAt: new Date('2026-10-01T00:00:00Z'),
};
assert.strictEqual(getExitDate(activeEmp), null, 'Active employee exit date must be null');
assert.strictEqual(isEmployedOn(activeEmp, '2026-10-15'), true, 'Active employee employed on any date');
assert.strictEqual(isEmployedInMonth(activeEmp, 'October', 2026), true, 'Active employee employed in month');
assert.strictEqual(isEmployedInMonth(activeEmp, 'December', 2027), true, 'Active employee employed in future month');
console.log('✔ Active employee test passed');

// 2. Terminated mid-month (e.g. Oct 15, 2026)
// Rule: shown up to and including termination month (Oct 31). Next month (Nov 1) onward hidden.
const termEmp = {
  id: 'emp-term',
  employeeCode: 'TERM-001',
  status: 'terminated',
  updatedAt: new Date('2026-10-15T12:00:00Z'),
  lifecycleEvents: [
    {
      eventType: 'termination',
      effectiveDate: new Date('2026-10-15T00:00:00Z'),
      newValue: { exitType: 'termination', lastWorkingDate: '2026-10-15' },
    },
  ],
};
assert.deepStrictEqual(getExitDate(termEmp), new Date(Date.UTC(2026, 9, 15)), 'Terminated raw exit date is Oct 15');
assert.strictEqual(isEmployedOn(termEmp, '2026-10-15'), true, 'Terminated employee shown on termination date');
assert.strictEqual(isEmployedOn(termEmp, '2026-10-31'), true, 'Terminated employee shown on last day of termination month');
assert.strictEqual(isEmployedOn(termEmp, '2026-11-01'), false, 'Terminated employee HIDDEN on 1st of next month');
assert.strictEqual(isEmployedInMonth(termEmp, 'September', 2026), true, 'Employed in month prior to termination');
assert.strictEqual(isEmployedInMonth(termEmp, 'October', 2026), true, 'Employed in termination month');
assert.strictEqual(isEmployedInMonth(termEmp, 'November', 2026), false, 'NOT employed in month after termination');
assert.strictEqual(isEmployedInMonth(termEmp, 'January', 2027), false, 'NOT employed in next year');
console.log('✔ Terminated mid-month test passed');

// 3. Resigned with lastWorkingDate (e.g. Oct 20, 2026)
// Rule: lastWorkingDate is the last day shown (inclusive). Exit month is still generated in payroll.
const resignWithLWD = {
  id: 'emp-res-lwd',
  employeeCode: 'RES-001',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-10-20T00:00:00Z'),
      newValue: { exitType: 'resignation', lastWorkingDate: '2026-10-20' },
    },
  ],
};
assert.strictEqual(isEmployedOn(resignWithLWD, '2026-10-20'), true, 'Resigned with LWD is shown ON last working date (inclusive)');
assert.strictEqual(isEmployedOn(resignWithLWD, '2026-10-21'), false, 'Resigned with LWD is HIDDEN on day after last working date');
assert.strictEqual(isEmployedInMonth(resignWithLWD, 'October', 2026), true, 'Exit month payroll is generated');
assert.strictEqual(isEmployedInMonth(resignWithLWD, 'November', 2026), false, 'Post-exit month is excluded from payroll');
console.log('✔ Resigned with lastWorkingDate test passed');

// 4. Resigned with only eventDate (e.g. Oct 20, 2026)
// Rule: resign date itself is NOT shown (hide from that date onward). Exit month still generated in payroll.
const resignOnlyEventDate = {
  id: 'emp-res-event',
  employeeCode: 'RES-002',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-10-20T00:00:00Z'),
      newValue: { exitType: 'resignation' }, // no lastWorkingDate
    },
  ],
};
assert.strictEqual(isEmployedOn(resignOnlyEventDate, '2026-10-19'), true, 'Shown day before resignation date');
assert.strictEqual(isEmployedOn(resignOnlyEventDate, '2026-10-20'), false, 'Resign date itself is NOT shown');
assert.strictEqual(isEmployedOn(resignOnlyEventDate, '2026-10-21'), false, 'Days after resign date are not shown');
assert.strictEqual(isEmployedInMonth(resignOnlyEventDate, 'October', 2026), true, 'Exit month generated in payroll');
assert.strictEqual(isEmployedInMonth(resignOnlyEventDate, 'November', 2026), false, 'Next month excluded from payroll');
console.log('✔ Resigned with only eventDate test passed');

// 5. Legacy non-active row with no event (e.g. SEC-A-99 with updatedAt Oct 10, 2026)
const legacyEmp = {
  id: 'emp-sec-test-a-inact',
  employeeCode: 'SEC-A-99',
  status: 'terminated',
  updatedAt: new Date('2026-10-10T09:40:01.988Z'),
  lifecycleEvents: [],
};
assert.deepStrictEqual(getExitDate(legacyEmp), new Date(Date.UTC(2026, 9, 10)), 'Legacy row falls back to updatedAt IST date');
assert.strictEqual(isEmployedOn(legacyEmp, '2026-10-31'), true, 'Legacy terminated employee shown in exit month');
assert.strictEqual(isEmployedOn(legacyEmp, '2026-11-01'), false, 'Legacy terminated employee hidden in next month');
assert.strictEqual(isEmployedInMonth(legacyEmp, 'October', 2026), true, 'Legacy terminated employee in exit month');
assert.strictEqual(isEmployedInMonth(legacyEmp, 'November', 2026), false, 'Legacy terminated employee excluded in next month');
console.log('✔ Legacy non-active row test passed');

// 6. Exit on the 1st of a month (e.g. Nov 1, 2026)
const exitOnFirstResign = {
  id: 'emp-first-res',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-11-01T00:00:00Z'),
      newValue: { exitType: 'resignation' },
    },
  ],
};
assert.strictEqual(isEmployedOn(exitOnFirstResign, '2026-10-31'), true, 'Shown in October');
assert.strictEqual(isEmployedOn(exitOnFirstResign, '2026-11-01'), false, 'Event date Nov 1 is hidden');
assert.strictEqual(isEmployedInMonth(exitOnFirstResign, 'November', 2026), true, 'November exit month included in payroll');
assert.strictEqual(isEmployedInMonth(exitOnFirstResign, 'December', 2026), false, 'December excluded from payroll');

const exitOnFirstTerm = {
  id: 'emp-first-term',
  status: 'terminated',
  lifecycleEvents: [
    {
      eventType: 'termination',
      effectiveDate: new Date('2026-11-01T00:00:00Z'),
    },
  ],
};
assert.strictEqual(isEmployedOn(exitOnFirstTerm, '2026-11-30'), true, 'Terminated on Nov 1 shown through Nov 30');
assert.strictEqual(isEmployedOn(exitOnFirstTerm, '2026-12-01'), false, 'Terminated on Nov 1 hidden from Dec 1');
assert.strictEqual(isEmployedInMonth(exitOnFirstTerm, 'November', 2026), true, 'Employed in November');
assert.strictEqual(isEmployedInMonth(exitOnFirstTerm, 'December', 2026), false, 'Excluded in December');
console.log('✔ Exit on 1st of month test passed');

// 7. Exit on the last day of a month (e.g. Oct 31, 2026)
const exitOnLastResign = {
  id: 'emp-last-res',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-10-31T00:00:00Z'),
      newValue: { lastWorkingDate: '2026-10-31' },
    },
  ],
};
assert.strictEqual(isEmployedOn(exitOnLastResign, '2026-10-31'), true, 'Resigned with LWD Oct 31 shown on Oct 31');
assert.strictEqual(isEmployedOn(exitOnLastResign, '2026-11-01'), false, 'Resigned with LWD Oct 31 hidden on Nov 1');
assert.strictEqual(isEmployedInMonth(exitOnLastResign, 'October', 2026), true, 'Included in October');
assert.strictEqual(isEmployedInMonth(exitOnLastResign, 'November', 2026), false, 'Excluded in November');
console.log('✔ Exit on last day of month test passed');

// 8. December to January rollover (e.g. exit in Dec 2025)
const decExit = {
  id: 'emp-dec',
  status: 'terminated',
  lifecycleEvents: [
    {
      eventType: 'termination',
      effectiveDate: new Date('2025-12-15T00:00:00Z'),
    },
  ],
};
assert.strictEqual(isEmployedInMonth(decExit, 'December', 2025), true, 'Employed in Dec 2025');
assert.strictEqual(isEmployedInMonth(decExit, 'January', 2026), false, 'Hidden in Jan 2026');
assert.strictEqual(isEmployedOn(decExit, '2025-12-31'), true, 'Shown on 2025-12-31');
assert.strictEqual(isEmployedOn(decExit, '2026-01-01'), false, 'Hidden on 2026-01-01');
console.log('✔ December to January rollover test passed');

// --- TESTS FOR getEmploymentWindowForMonth ---
console.log('\n--- TESTING getEmploymentWindowForMonth SCENARIOS ---');

// 9. Exit mid-month (e.g. exited on Oct 12, 2026, 31-day month)
const empMidExit = {
  id: 'emp-mid-exit',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-10-12T00:00:00Z'),
      newValue: { lastWorkingDate: '2026-10-12' },
    },
  ],
};
const winMidExit = getEmploymentWindowForMonth(empMidExit, 'October', 2026);
assert.strictEqual(winMidExit.isEmployedInMonth, true, 'Mid-exit employee is employed in October');
assert.strictEqual(winMidExit.isExitMonth, true, 'October is the exit month');
assert.strictEqual(winMidExit.firstPaidDay, 1, 'First paid day is 1');
assert.strictEqual(winMidExit.lastPaidDay, 12, 'Last paid day is 12 (inclusive)');
assert.strictEqual(winMidExit.employedDays, 12, 'Employed days should be 12');
assert.strictEqual(winMidExit.totalDaysInMonth, 31, 'October has 31 days');
assert.strictEqual(winMidExit.unworkedDays, 19, 'Unworked post-exit days should be 19');

const winMidExitNov = getEmploymentWindowForMonth(empMidExit, 'November', 2026);
assert.strictEqual(winMidExitNov.isEmployedInMonth, false, 'Mid-exit employee is NOT employed in November');
assert.strictEqual(winMidExitNov.employedDays, 0, 'Employed days in November is 0');
console.log('✔ getEmploymentWindowForMonth: Exit mid-month test passed');

// 10. Exit on Day 1 of month (e.g. Oct 1, 2026)
const empDay1Exit = {
  id: 'emp-day1-exit',
  status: 'terminated',
  lifecycleEvents: [
    {
      eventType: 'termination',
      effectiveDate: new Date('2026-10-01T00:00:00Z'),
      newValue: { lastWorkingDate: '2026-10-01' },
    },
  ],
};
const winDay1 = getEmploymentWindowForMonth(empDay1Exit, 9, 2026); // 9 = October
assert.strictEqual(winDay1.isEmployedInMonth, true, 'Employed on day 1');
assert.strictEqual(winDay1.firstPaidDay, 1, 'First paid day is 1');
assert.strictEqual(winDay1.lastPaidDay, 1, 'Last paid day is 1');
assert.strictEqual(winDay1.employedDays, 1, 'Employed days is 1');
assert.strictEqual(winDay1.unworkedDays, 30, 'Unworked days is 30');
const winDay1Nov = getEmploymentWindowForMonth(empDay1Exit, 10, 2026);
assert.strictEqual(winDay1Nov.isEmployedInMonth, false, 'Hidden in November');
console.log('✔ getEmploymentWindowForMonth: Exit on day 1 test passed');

// 11. Exit on the last day of month (e.g. Oct 31, 2026)
const empLastDayExit = {
  id: 'emp-lastday-exit',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-10-31T00:00:00Z'),
      newValue: { lastWorkingDate: '2026-10-31' },
    },
  ],
};
const winLastDay = getEmploymentWindowForMonth(empLastDayExit, 'October', 2026);
assert.strictEqual(winLastDay.isEmployedInMonth, true, 'Employed in October');
assert.strictEqual(winLastDay.firstPaidDay, 1, 'First paid day is 1');
assert.strictEqual(winLastDay.lastPaidDay, 31, 'Last paid day is 31 (full month paid)');
assert.strictEqual(winLastDay.employedDays, 31, 'Employed days is 31');
assert.strictEqual(winLastDay.unworkedDays, 0, 'Unworked days is 0');
const winLastDayNov = getEmploymentWindowForMonth(empLastDayExit, 'November', 2026);
assert.strictEqual(winLastDayNov.isEmployedInMonth, false, 'Hidden in November');
console.log('✔ getEmploymentWindowForMonth: Exit on last day of month test passed');

// 12. Joined and exited in the same month (e.g. joined Oct 5, exited Oct 20, 2026)
const empJoinAndExit = {
  id: 'emp-join-exit',
  status: 'resigned',
  joiningDate: new Date('2026-10-05T00:00:00Z'),
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2026-10-20T00:00:00Z'),
      newValue: { lastWorkingDate: '2026-10-20' },
    },
  ],
};
const winJoinExit = getEmploymentWindowForMonth(empJoinAndExit, 'October', 2026);
assert.strictEqual(winJoinExit.isEmployedInMonth, true, 'Employed in October');
assert.strictEqual(winJoinExit.isJoinMonth, true, 'October is join month');
assert.strictEqual(winJoinExit.isExitMonth, true, 'October is exit month');
assert.strictEqual(winJoinExit.firstPaidDay, 5, 'First paid day is 5');
assert.strictEqual(winJoinExit.lastPaidDay, 20, 'Last paid day is 20');
assert.strictEqual(winJoinExit.employedDays, 16, 'Employed days is 16 (20 - 5 + 1)');
assert.strictEqual(winJoinExit.unworkedDays, 15, 'Unworked days is 15 (4 pre-joining + 11 post-exit)');
console.log('✔ getEmploymentWindowForMonth: Joined and exited in same month test passed');

// 13. December to January rollover (exited Dec 15, 2025)
const empDecExit = {
  id: 'emp-dec-exit',
  status: 'terminated',
  lifecycleEvents: [
    {
      eventType: 'termination',
      effectiveDate: new Date('2025-12-15T00:00:00Z'),
    },
  ],
};
const winDec = getEmploymentWindowForMonth(empDecExit, 'December', 2025);
assert.strictEqual(winDec.isEmployedInMonth, true, 'Employed in Dec 2025');
assert.strictEqual(winDec.firstPaidDay, 1, 'First paid day is 1');
assert.strictEqual(winDec.lastPaidDay, 15, 'Last paid day is 15');
assert.strictEqual(winDec.employedDays, 15, 'Employed days is 15');
assert.strictEqual(winDec.unworkedDays, 16, 'Unworked days is 16');
const winJan = getEmploymentWindowForMonth(empDecExit, 'January', 2026);
assert.strictEqual(winJan.isEmployedInMonth, false, 'Hidden in Jan 2026');
console.log('✔ getEmploymentWindowForMonth: December to January rollover test passed');

// 14. Leap-year February (February 2024, 29 days, exited Feb 20, 2024)
const empLeapFeb = {
  id: 'emp-leap-feb',
  status: 'resigned',
  lifecycleEvents: [
    {
      eventType: 'resignation',
      effectiveDate: new Date('2024-02-20T00:00:00Z'),
      newValue: { lastWorkingDate: '2024-02-20' },
    },
  ],
};
const winLeapFeb = getEmploymentWindowForMonth(empLeapFeb, 'February', 2024);
assert.strictEqual(winLeapFeb.isEmployedInMonth, true, 'Employed in Feb 2024');
assert.strictEqual(winLeapFeb.totalDaysInMonth, 29, 'Feb 2024 has 29 days (leap year)');
assert.strictEqual(winLeapFeb.firstPaidDay, 1, 'First paid day is 1');
assert.strictEqual(winLeapFeb.lastPaidDay, 20, 'Last paid day is 20');
assert.strictEqual(winLeapFeb.employedDays, 20, 'Employed days is 20');
assert.strictEqual(winLeapFeb.unworkedDays, 9, 'Unworked days is 9 (29 - 20)');
const winMar = getEmploymentWindowForMonth(empLeapFeb, 'March', 2024);
assert.strictEqual(winMar.isEmployedInMonth, false, 'Hidden in March 2024');
console.log('✔ getEmploymentWindowForMonth: Leap-year February test passed');

// 15. Legacy non-active employee with no event (falling back to updatedAt Oct 10, 2026)
const legacyWinEmp = {
  id: 'emp-legacy-win',
  employeeCode: 'LEGACY-001',
  status: 'terminated',
  updatedAt: new Date('2026-10-10T15:30:00Z'),
  lifecycleEvents: [],
};
const winLegacy = getEmploymentWindowForMonth(legacyWinEmp, 'October', 2026);
assert.strictEqual(winLegacy.isEmployedInMonth, true, 'Legacy employee employed in October');
assert.strictEqual(winLegacy.firstPaidDay, 1, 'First paid day is 1');
assert.strictEqual(winLegacy.lastPaidDay, 10, 'Last paid day is 10 (from updatedAt)');
assert.strictEqual(winLegacy.employedDays, 10, 'Employed days is 10');
assert.strictEqual(winLegacy.unworkedDays, 21, 'Unworked days is 21 (31 - 10)');
const winLegacyNov = getEmploymentWindowForMonth(legacyWinEmp, 'November', 2026);
assert.strictEqual(winLegacyNov.isEmployedInMonth, false, 'Legacy employee hidden in November');
console.log('✔ getEmploymentWindowForMonth: Legacy employee with no event test passed');

console.log('\nALL 15 UNIT TESTS PASSED PERFECTLY!\n');
