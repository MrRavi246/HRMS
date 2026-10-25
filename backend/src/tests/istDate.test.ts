import { getISTDateString, getISTTimeString, getMillisecondsUntilISTMidnight } from '../../../src/utils/istDate';

function runISTDateTests() {
  console.log('--- IST DATE & TIMEZONE UTILITY TESTS ---');

  // Test 1: 05:00 AM IST on Oct 25, 2026 (UTC is 23:30 on Oct 24, 2026)
  const d5amIST = new Date('2026-10-24T23:30:00.000Z');
  const utcDateStr = d5amIST.toISOString().split('T')[0];
  const istDateStr = getISTDateString(d5amIST);
  const istTimeStr = getISTTimeString(d5amIST);

  console.log('Test 1: 05:00 AM IST');
  console.log(`  UTC ISO Date (Old buggy way): ${utcDateStr} (Oct 24)`);
  console.log(`  IST Date (New correct way):  ${istDateStr} (Oct 25)`);
  console.log(`  IST Time:                    ${istTimeStr}`);
  
  if (istDateStr !== '2026-10-25') {
    throw new Error(`Expected '2026-10-25', got '${istDateStr}'`);
  }
  if (!istTimeStr.includes('05:00')) {
    throw new Error(`Expected '05:00 AM', got '${istTimeStr}'`);
  }
  console.log('  PASSED: Correctly resolved today in IST even when UTC is on previous day!\n');

  // Test 2: Midnight rollover
  // 23:59:59 IST on Oct 24, 2026 -> UTC is 18:29:59 on Oct 24, 2026
  const beforeMidnight = new Date('2026-10-24T18:29:59.000Z');
  // 00:00:01 IST on Oct 25, 2026 -> UTC is 18:30:01 on Oct 24, 2026
  const afterMidnight = new Date('2026-10-24T18:30:01.000Z');

  const dateBefore = getISTDateString(beforeMidnight);
  const dateAfter = getISTDateString(afterMidnight);

  console.log('Test 2: Midnight Rollover');
  console.log(`  1 sec before midnight IST: ${dateBefore}`);
  console.log(`  1 sec after midnight IST:  ${dateAfter}`);

  if (dateBefore !== '2026-10-24') {
    throw new Error(`Expected '2026-10-24', got '${dateBefore}'`);
  }
  if (dateAfter !== '2026-10-25') {
    throw new Error(`Expected '2026-10-25', got '${dateAfter}'`);
  }
  console.log('  PASSED: Date successfully transitioned to next day across midnight!\n');

  // Test 3: getMillisecondsUntilISTMidnight calculation
  const msUntilMidnight = getMillisecondsUntilISTMidnight(beforeMidnight);
  console.log(`Test 3: Milliseconds until IST midnight at 23:59:59: ${msUntilMidnight} ms`);
  // Should be ~1000ms plus a buffer
  if (msUntilMidnight <= 0 || msUntilMidnight > 2000) {
    throw new Error(`Expected between 1 and 2000 ms, got ${msUntilMidnight}`);
  }
  console.log('  PASSED: Milliseconds until midnight calculated accurately!\n');

  console.log('>>> ALL IST DATE TESTS PASSED WITH 100% SUCCESS! <<<');
}

runISTDateTests();
