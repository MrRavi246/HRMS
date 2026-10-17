import assert from 'assert';
import {
  evaluateKioskToggleDecision,
  resolveEmployeeShift,
  parseAttendanceMetadata,
  formatWorkingDuration,
  parseTimeToMinutesTolerant,
  KioskAttendanceContext,
} from '../utils/facePunchRules.js';

console.log('🧪 Starting Tests for Kiosk Automatic In/Out Toggle Logic...\n');

const generalShift = resolveEmployeeShift(null, 'General Shift (09:30 AM - 06:30 PM)');

function makeISTDate(year = 2026, month = 9, day = 16, hours = 9, minutes = 30, seconds = 0): Date {
  const istOffsetMinutes = 5 * 60 + 30; // 330 min
  const utcHours = Math.floor((hours * 60 + minutes - istOffsetMinutes) / 60);
  const utcMins = ((hours * 60 + minutes - istOffsetMinutes) % 60 + 60) % 60;
  return new Date(Date.UTC(year, month, day, utcHours, utcMins, seconds));
}

// -------------------------------------------------------------
// Test 1: First punch of the day -> Automatically PUNCH IN
// -------------------------------------------------------------
{
  const now = makeISTDate(2026, 9, 16, 9, 25);
  const decision = evaluateKioskToggleDecision({
    currentAtt: null,
    existingLogs: [],
    now,
    shift: generalShift,
  });

  assert.strictEqual(decision.shouldRecord, true);
  assert.strictEqual(decision.action, 'PUNCH_IN');
  assert.strictEqual(decision.punchType, 'CHECK_IN');
  assert.strictEqual(decision.type, 'in');
  assert.strictEqual(decision.late, false);
  console.log('✅ Test 1 Passed: Fresh morning arrival automatically punches IN');
}

// -------------------------------------------------------------
// Test 2: Employee punched in via Mobile App -> Kiosk automatically PUNCHES OUT
// -------------------------------------------------------------
{
  // Mobile app created attendance with punchIn: '09:15 AM', punchOut: null
  const currentAtt = {
    id: 'att-mobile-1',
    punchIn: '09:15 AM',
    punchOut: null,
    regularizationReason: JSON.stringify({
      source: 'mobile',
      sessions: [{ in: '09:15 AM' }],
    }),
    createdAt: makeISTDate(2026, 9, 16, 9, 15),
    updatedAt: makeISTDate(2026, 9, 16, 9, 15),
  };

  // Employee scans at Face Kiosk at 01:15 PM to leave for lunch
  const now = makeISTDate(2026, 9, 16, 13, 15);
  const decision = evaluateKioskToggleDecision({
    currentAtt,
    existingLogs: [],
    now,
    shift: generalShift,
  });

  assert.strictEqual(decision.shouldRecord, true);
  assert.strictEqual(decision.action, 'PUNCH_OUT');
  assert.strictEqual(decision.punchType, 'CHECK_OUT');
  assert.strictEqual(decision.type, 'out');
  console.log('✅ Test 2 Passed: Punched in via Mobile App -> Kiosk automatically detects and punches OUT');
}

// -------------------------------------------------------------
// Test 3: Employee punched in via Web Portal -> Kiosk automatically PUNCHES OUT
// -------------------------------------------------------------
{
  const currentAtt = {
    id: 'att-web-1',
    punchIn: '09:30 AM',
    punchOut: null,
    regularizationReason: null, // Legacy / Web direct without sessions
    createdAt: makeISTDate(2026, 9, 16, 9, 30),
    updatedAt: makeISTDate(2026, 9, 16, 9, 30),
  };

  const now = makeISTDate(2026, 9, 16, 18, 30);
  const decision = evaluateKioskToggleDecision({
    currentAtt,
    existingLogs: [],
    now,
    shift: generalShift,
  });

  assert.strictEqual(decision.shouldRecord, true);
  assert.strictEqual(decision.action, 'PUNCH_OUT');
  assert.strictEqual(decision.punchType, 'CHECK_OUT');
  assert.strictEqual(decision.type, 'out');
  console.log('✅ Test 3 Passed: Punched in via Web Portal -> Kiosk automatically detects and punches OUT');
}

// -------------------------------------------------------------
// Test 4: Employee is punched out (Break/Lunch) -> Kiosk automatically PUNCHES IN (Resumes shift)
// -------------------------------------------------------------
{
  const currentAtt = {
    id: 'att-lunch-1',
    punchIn: '09:15 AM',
    punchOut: '01:00 PM',
    regularizationReason: JSON.stringify({
      sessions: [{ in: '09:15 AM', out: '01:00 PM' }],
    }),
    createdAt: makeISTDate(2026, 9, 16, 9, 15),
    updatedAt: makeISTDate(2026, 9, 16, 13, 0),
  };

  const existingLogs = [
    { punchDateTime: makeISTDate(2026, 9, 16, 9, 15), direction: 'In', punchType: 'CHECK_IN' },
    { punchDateTime: makeISTDate(2026, 9, 16, 13, 0), direction: 'Out', punchType: 'CHECK_OUT' },
  ];

  // Employee returns at 01:45 PM and scans at kiosk
  const now = makeISTDate(2026, 9, 16, 13, 45);
  const decision = evaluateKioskToggleDecision({
    currentAtt,
    existingLogs,
    now,
    shift: generalShift,
  });

  assert.strictEqual(decision.shouldRecord, true);
  assert.strictEqual(decision.action, 'PUNCH_IN');
  assert.strictEqual(decision.punchType, 'CHECK_IN');
  assert.strictEqual(decision.type, 'in');
  assert.strictEqual(decision.isResumingShift, true);
  console.log('✅ Test 4 Passed: Punched out for lunch -> Kiosk automatically detects and resumes shift / punches IN');
}

// -------------------------------------------------------------
// Test 5: End of Day Punch Out after multi-session lunch
// -------------------------------------------------------------
{
  // Employee has 2 sessions: Morning (09:15 - 13:00) and Afternoon (13:45 - active)
  const currentAtt = {
    id: 'att-multi-1',
    punchIn: '09:15 AM',
    punchOut: null,
    regularizationReason: JSON.stringify({
      breaks: [{ out: '01:00 PM', in: '01:45 PM', durationMinutes: 45, type: 'lunch' }],
      sessions: [
        { in: '09:15 AM', out: '01:00 PM' },
        { in: '01:45 PM' }, // Active session!
      ],
    }),
    createdAt: makeISTDate(2026, 9, 16, 9, 15),
    updatedAt: makeISTDate(2026, 9, 16, 13, 45),
  };

  const existingLogs = [
    { punchDateTime: makeISTDate(2026, 9, 16, 9, 15), direction: 'In', punchType: 'CHECK_IN' },
    { punchDateTime: makeISTDate(2026, 9, 16, 13, 0), direction: 'Out', punchType: 'CHECK_OUT' },
    { punchDateTime: makeISTDate(2026, 9, 16, 13, 45), direction: 'In', punchType: 'CHECK_IN' },
  ];

  // Employee scans at 06:45 PM to leave for the day
  const now = makeISTDate(2026, 9, 16, 18, 45);
  const decision = evaluateKioskToggleDecision({
    currentAtt,
    existingLogs,
    now,
    shift: generalShift,
  });

  assert.strictEqual(decision.shouldRecord, true);
  assert.strictEqual(decision.action, 'PUNCH_OUT');
  assert.strictEqual(decision.punchType, 'CHECK_OUT');
  assert.strictEqual(decision.type, 'out');
  console.log('✅ Test 5 Passed: Resumed afternoon session -> Kiosk automatically detects and punches OUT');
}

// -------------------------------------------------------------
// Test 6: Anti-Bounce Cooldown (Same person standing in front of kiosk)
// -------------------------------------------------------------
{
  const punchTime = makeISTDate(2026, 9, 16, 9, 30, 0);
  const existingLogs = [
    { punchDateTime: punchTime, direction: 'In', punchType: 'CHECK_IN' },
  ];

  // Frame #2 arrives 3 seconds later
  const nextFrameTime = makeISTDate(2026, 9, 16, 9, 30, 3);
  const decision = evaluateKioskToggleDecision({
    currentAtt: {
      punchIn: '09:30 AM',
      punchOut: null,
      updatedAt: punchTime,
    },
    existingLogs,
    now: nextFrameTime,
    shift: generalShift,
  });

  assert.strictEqual(decision.shouldRecord, false);
  assert.strictEqual(decision.isCooldown, true);
  assert.match(decision.message, /Already punched In at 09:30 AM/);
  console.log('✅ Test 6 Passed: Anti-bounce cooldown prevents rapid double-toggling within 3 seconds');
}

console.log('\n🎉 ALL 6 KIOSK TOGGLE UNIT TESTS PASSED SUCCESSFULLY!\n');
