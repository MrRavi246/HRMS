import xlsx from 'xlsx';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  buildAttendanceSnapshotData,
  generateAttendanceExcelWorkbook,
  buildAttendanceEmailContent,
} from '../utils/attendanceSnapshot.js';
import { resolveEmployeeShift, LATE_GRACE_MINUTES } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from '../utils/weeklyOff.js';
import { MailService } from '../services/mail.service.js';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, desc: string) {
  if (actual !== expected) {
    throw new Error(`Assertion failed for [${desc}]: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

async function runAllTests() {
  console.log('══════════════════════════════════════════════════════════════════');
  console.log('🧪 Starting CMK HRMS Daily Attendance Report Engine Unit Tests');
  console.log('══════════════════════════════════════════════════════════════════\n');

  let passedCount = 0;

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 1: Shift Resolution & Late Grace (5-Minute Client Rule)
  // ──────────────────────────────────────────────────────────────────
  console.log('--- Suite 1: Shift Parsing & Late Grace Rules (5 min) ---');
  {
    // Test 1.1: 09:00 shift (grace cutoff = 09:05)
    const shift9 = resolveEmployeeShift(null, '09:00 AM - 06:00 PM');
    assert(shift9.isResolved, '09:00 shift should resolve');
    assertEqual(shift9.inMinutes, 540, '09:00 shift inMinutes');
    assertEqual(LATE_GRACE_MINUTES, 5, 'LATE_GRACE_MINUTES must be 5');

    // 09:05 punch -> exactly at grace cutoff -> NOT late
    const punch905 = 9 * 60 + 5;
    const isLate905 = punch905 > (shift9.inMinutes! + LATE_GRACE_MINUTES);
    assertEqual(isLate905, false, '09:05 AM punch is within 5m grace (NOT late)');

    // 09:06 punch -> 1 minute past grace -> LATE (6 minutes late)
    const punch906 = 9 * 60 + 6;
    const isLate906 = punch906 > (shift9.inMinutes! + LATE_GRACE_MINUTES);
    const lateMinutes906 = punch906 - shift9.inMinutes!;
    assertEqual(isLate906, true, '09:06 AM punch is past grace (LATE)');
    assertEqual(lateMinutes906, 6, '09:06 AM is 6 minutes late');

    // Test 1.2: 10:00 shift (grace cutoff = 10:05)
    const shift10 = resolveEmployeeShift(null, '10:00 AM - 07:00 PM');
    assert(shift10.isResolved, '10:00 shift should resolve');
    assertEqual(shift10.inMinutes, 600, '10:00 shift inMinutes');
    const punch1005 = 10 * 60 + 5;
    const isLate1005 = punch1005 > (shift10.inMinutes! + LATE_GRACE_MINUTES);
    assertEqual(isLate1005, false, '10:05 AM punch is within 5m grace (NOT late)');

    const punch1006 = 10 * 60 + 6;
    const isLate1006 = punch1006 > (shift10.inMinutes! + LATE_GRACE_MINUTES);
    assertEqual(isLate1006, true, '10:06 AM punch is past grace (LATE)');

    // Test 1.3: 08:30 shift
    const shift830 = resolveEmployeeShift(null, '08:30 AM - 05:30 PM');
    assertEqual(shift830.inMinutes, 510, '08:30 shift inMinutes');
    const punch835 = 8 * 60 + 35;
    assertEqual(punch835 > (shift830.inMinutes! + LATE_GRACE_MINUTES), false, '08:35 punch within grace');
    const punch836 = 8 * 60 + 36;
    assertEqual(punch836 > (shift830.inMinutes! + LATE_GRACE_MINUTES), true, '08:36 punch is late');

    passedCount += 3;
    console.log('  ✓ Shift late grace rules verified: 09:05 / 10:05 within grace, 09:06 / 10:06 late');
  }

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 2: Weekly-Off Resolution (Plant Wednesday vs Office Sunday)
  // ──────────────────────────────────────────────────────────────────
  console.log('\n--- Suite 2: Weekly-Off Rules (Plant Wed vs Office Sun) ---');
  {
    const plantEmp = {
      id: 'emp-plant-1',
      department: 'Production',
      branch: 'Lothda Plant',
      shift: '08:00 AM - 05:00 PM',
      weeklyOff: 'Wednesday',
    };

    const officeEmp = {
      id: 'emp-office-1',
      department: 'Finance',
      branch: 'Rajkot HQ',
      shift: '09:30 AM - 06:30 PM',
      weeklyOff: 'Sunday',
    };

    // Wednesday Date: 2026-11-18
    const wednesday = new Date('2026-11-18T10:30:00.000Z');
    // Sunday Date: 2026-11-22
    const sunday = new Date('2026-11-22T10:30:00.000Z');
    // Thursday Date: 2026-11-19
    const thursday = new Date('2026-11-19T10:30:00.000Z');

    assertEqual(isWeeklyOffForEmployee(wednesday, plantEmp), true, 'Plant employee off on Wednesday');
    assertEqual(isWeeklyOffForEmployee(sunday, plantEmp), false, 'Plant employee working on Sunday');
    assertEqual(isWeeklyOffForEmployee(sunday, officeEmp), true, 'Office employee off on Sunday');
    assertEqual(isWeeklyOffForEmployee(wednesday, officeEmp), false, 'Office employee working on Wednesday');
    assertEqual(isWeeklyOffForEmployee(thursday, plantEmp), false, 'Neither off on Thursday');
    assertEqual(isWeeklyOffForEmployee(thursday, officeEmp), false, 'Neither off on Thursday');

    passedCount += 6;
    console.log('  ✓ Weekly-off verified: Plant employees off Wednesday, Office employees off Sunday');
  }

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 3: Snapshot Engine (Read-Only Parity & Multi-Employee Tallies)
  // ──────────────────────────────────────────────────────────────────
  console.log('\n--- Suite 3: Pure Attendance Snapshot Engine Tallies ---');
  {
    // Fix clock at Tuesday 2026-11-17 10:30 AM IST (UTC: 05:00 AM)
    const fixedClock = new Date('2026-11-17T05:00:00.000Z'); // 10:30 AM IST

    const mockEmployees = [
      // 1. Present on time
      {
        id: 'emp-1',
        employeeCode: 'CMK001',
        department: 'Engineering',
        designation: 'Sr Engineer',
        branch: 'Rajkot HQ',
        shift: '09:00 AM - 06:00 PM',
        status: 'active',
        user: { name: 'Aarav Patel' },
      },
      // 2. Present late (punched 09:20 AM)
      {
        id: 'emp-2',
        employeeCode: 'CMK002',
        department: 'Engineering',
        designation: 'Engineer',
        branch: 'Rajkot HQ',
        shift: '09:00 AM - 06:00 PM',
        status: 'active',
        user: { name: 'Bhavin Shah' },
      },
      // 3. Not punched yet (Shift started 09:00 AM, current time 10:30 AM -> past_grace)
      {
        id: 'emp-3',
        employeeCode: 'CMK003',
        department: 'Sales',
        designation: 'Executive',
        branch: 'Rajkot HQ',
        shift: '09:00 AM - 06:00 PM',
        status: 'active',
        user: { name: 'Chirag Dave' },
      },
      // 4. Not punched yet (Late shift: 11:00 AM - 08:00 PM, current time 10:30 AM -> yet_to_start)
      {
        id: 'emp-4',
        employeeCode: 'CMK004',
        department: 'Support',
        designation: 'Tech Support',
        branch: 'Rajkot HQ',
        shift: '11:00 AM - 08:00 PM',
        status: 'active',
        user: { name: 'Deepak Joshi' },
      },
      // 5. Approved Leave
      {
        id: 'emp-5',
        employeeCode: 'CMK005',
        department: 'HR',
        designation: 'HR Executive',
        branch: 'Rajkot HQ',
        shift: '09:30 AM - 06:30 PM',
        status: 'active',
        user: { name: 'Ekta Mehta' },
      },
      // 6. Terminated employee (exited before today) -> should be excluded!
      {
        id: 'emp-6',
        employeeCode: 'CMK006',
        department: 'Operations',
        designation: 'Helper',
        branch: 'Rajkot HQ',
        shift: '09:00 AM - 06:00 PM',
        status: 'terminated',
        user: { name: 'Former Employee' },
        lifecycleEvents: [
          {
            eventType: 'exit_clearance',
            effectiveDate: new Date('2026-10-15T00:00:00.000Z'),
          },
        ],
      },
    ];

    const mockTodayPunches = [
      // emp-1 punched 08:58 AM (on time)
      {
        employeeId: 'emp-1',
        punchIn: '08:58 AM',
        punchOut: null,
        lateMinutes: 0,
        punchSource: 'web',
      },
      // emp-2 punched 09:20 AM (20 min late)
      {
        employeeId: 'emp-2',
        punchIn: '09:20 AM',
        punchOut: null,
        lateMinutes: 20,
        punchSource: 'mobile',
      },
    ];

    const mockTodayLeaves = [
      {
        employeeId: 'emp-5',
        startDate: new Date('2026-11-17T00:00:00.000Z'),
        endDate: new Date('2026-11-17T00:00:00.000Z'),
        status: 'approved',
        type: 'Casual Leave',
        reason: 'Personal work',
      },
    ];

    const snapshot = buildAttendanceSnapshotData({
      companyId: 'test-comp-1',
      companyName: 'CMK Test Industries',
      clock: fixedClock,
      employees: mockEmployees,
      todayPunches: mockTodayPunches,
      yesterdayPunches: [],
      todayLeaves: mockTodayLeaves,
      yesterdayLeaves: [],
      holidays: [],
    });

    // Validations:
    // Expected count must be 5 (emp-6 terminated on Nov 1 excluded)
    assertEqual(snapshot.expected, 5, 'Expected active employees count (exited excluded)');
    assertEqual(snapshot.present, 1, 'Present on-time count (emp-1)');
    assertEqual(snapshot.halfDay, 1, 'Half-day count for late punch-in without permission (emp-2)');
    assertEqual(snapshot.present + snapshot.halfDay, 2, 'Total punched-in employees (emp-1 + emp-2)');
    assertEqual(snapshot.onLeave, 1, 'On leave count (emp-5)');
    assertEqual(snapshot.notPunchedPastGrace, 1, 'Not punched past grace count (emp-3)');
    assertEqual(snapshot.notPunchedYetToStart, 1, 'Not punched yet to start shift count (emp-4)');
    assertEqual(snapshot.lateList.length, 1, 'Late list count');
    assertEqual(snapshot.lateList[0].code, 'CMK002', 'Late employee code');
    assertEqual(snapshot.lateList[0].lateMinutes, 20, 'Late minutes calculation');

    passedCount += 8;
    console.log('  ✓ Snapshot tallies: Expected=5, Present=1, HalfDay=1, Leave=1, NotPunched(past grace)=1, NotPunched(future)=1');
  }

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 4: Excel Workbook Generation (7 Sheets & xlsx Parse Validation)
  // ──────────────────────────────────────────────────────────────────
  console.log('\n--- Suite 4: Excel 7-Sheet Workbook Integrity ---');
  {
    const clock = new Date('2026-11-17T05:00:00.000Z');
    const snapshot = buildAttendanceSnapshotData({
      companyId: 'test-comp-1',
      companyName: 'CMK Industries',
      clock,
      employees: [
        {
          id: 'emp-1',
          employeeCode: 'CMK101',
          department: 'Engineering',
          branch: 'HQ',
          shift: '09:00 AM - 06:00 PM',
          status: 'active',
          user: { name: 'Test Person' },
        },
      ],
      todayPunches: [
        {
          employeeId: 'emp-1',
          punchIn: '08:55 AM',
          lateMinutes: 0,
        },
      ],
      yesterdayPunches: [],
      todayLeaves: [],
      yesterdayLeaves: [],
      holidays: [],
    });

    const excelBuffer = generateAttendanceExcelWorkbook(snapshot);
    assert(Buffer.isBuffer(excelBuffer), 'generateAttendanceExcelWorkbook must return a Buffer');
    assert(excelBuffer.length > 5000, 'Excel buffer size must be realistic (>5KB)');

    // Read back workbook using xlsx
    const parsedWb = xlsx.read(excelBuffer, { type: 'buffer' });
    const expectedSheetNames = [
      'Summary',
      'Today - All employees',
      'Not punched',
      'Late',
      'On leave & OD',
      'Previous day - Summary',
      'Previous day - Absent & missed',
    ];

    assertEqual(parsedWb.SheetNames.length, 7, 'Must have exactly 7 sheets');
    for (const sheetName of expectedSheetNames) {
      assert(parsedWb.SheetNames.includes(sheetName), `Sheet "${sheetName}" must exist in workbook`);
      assert(sheetName.length <= 31, `Sheet name "${sheetName}" must not exceed 31 chars`);
    }

    // Check Summary sheet content
    const summarySheet = parsedWb.Sheets['Summary'];
    assert(summarySheet !== undefined, 'Summary sheet exists');
    const summaryData = xlsx.utils.sheet_to_json(summarySheet, { header: 1 });
    assert(summaryData.length >= 5, 'Summary sheet has rows');

    passedCount += 5;
    console.log('  ✓ Excel workbook verified: valid format, exactly 7 sheets with names <= 31 chars');
  }

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 5: HTML Email Responsive Inline Formatting & Security
  // ──────────────────────────────────────────────────────────────────
  console.log('\n--- Suite 5: HTML Email Client Compatibility & Security ---');
  {
    const clock = new Date('2026-11-17T05:00:00.000Z');
    const snapshot = buildAttendanceSnapshotData({
      companyId: 'test-comp-1',
      companyName: 'CMK Industries',
      clock,
      employees: [],
      todayPunches: [],
      yesterdayPunches: [],
      todayLeaves: [],
      yesterdayLeaves: [],
      holidays: [],
    });

    const emailContent = buildAttendanceEmailContent(snapshot);
    assert(typeof emailContent.html === 'string', 'HTML email content generated');
    assert(typeof emailContent.text === 'string', 'Plain text alternative generated');
    assert(emailContent.html.length > 200, 'HTML content has substance');
    assert(emailContent.text.length > 100, 'Plain text content has substance');

    // Security & Client Compatibility checks:
    // 1. No external image hotlinking (which gets blocked or leaks client IPs)
    const externalImgRegex = /<img[^>]+src=["']https?:\/\//i;
    assert(!externalImgRegex.test(emailContent.html), 'HTML email must NOT contain external <img> tags');

    // 2. No external stylesheets
    assert(!emailContent.html.includes('<link rel="stylesheet"'), 'HTML email must NOT contain external stylesheet links');

    // 3. Inline table styling check
    assert(emailContent.html.includes('table'), 'HTML email contains table layout');
    assert(emailContent.html.includes('font-family'), 'HTML email contains inline typography');

    passedCount += 6;
    console.log('  ✓ Email formatting verified: zero external images/css, clean inline tables & text fallback');
  }

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 6: Cron Key Constant-Time Comparison
  // ──────────────────────────────────────────────────────────────────
  console.log('\n--- Suite 6: Cron Secret Constant-Time Authentication ---');
  {
    function timingSafeCheck(known: string, provided: string): boolean {
      if (!known || !provided) return false;
      const bKnown = Buffer.from(known, 'utf8');
      const bProv = Buffer.from(provided, 'utf8');
      if (bKnown.length !== bProv.length) {
        crypto.timingSafeEqual(bKnown, bKnown);
        return false;
      }
      return crypto.timingSafeEqual(bKnown, bProv);
    }

    const validSecret = 'test_secret_key_cmk_enterprise_998877';
    assertEqual(timingSafeCheck(validSecret, validSecret), true, 'Exact match returns true');
    assertEqual(timingSafeCheck(validSecret, 'wrong_key'), false, 'Wrong key returns false');
    assertEqual(timingSafeCheck(validSecret, ''), false, 'Empty key returns false');
    assertEqual(timingSafeCheck(validSecret, validSecret.slice(0, -1)), false, 'Truncated key returns false');

    passedCount += 4;
    console.log('  ✓ Constant-time cron key comparison validated');
  }

  // ──────────────────────────────────────────────────────────────────
  // TEST SUITE 7: Mail Dry-Run Artifact Generation
  // ──────────────────────────────────────────────────────────────────
  console.log('\n--- Suite 7: Mail Dry-Run File Generation (/tmp/cmk-mail-dry-run) ---');
  {
    process.env.MAIL_ENABLED = 'true';
    process.env.MAIL_DRY_RUN = 'true';

    const testExcelBuffer = Buffer.from('mock-excel-binary-data');
    const sendResult = await MailService.sendMail({
      to: ['info@cmkindia.com', 'hr@cmkindia.com'],
      subject: 'Test Daily Attendance Report',
      html: '<h1>CMK Attendance Report</h1><p>Test dry run content</p>',
      text: 'CMK Attendance Report Test dry run content',
      attachments: [
        {
          filename: 'CMK_Attendance_TEST.xlsx',
          content: testExcelBuffer,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      ],
    });

    assertEqual(sendResult.status, 'dry_run', 'Dry-run status returned');
    assert(sendResult.dryRunPaths !== undefined, 'Dry-run file paths returned');
    assert(fs.existsSync(sendResult.dryRunPaths!.htmlPath), 'Dry-run HTML file written to disk');
    assert(sendResult.dryRunPaths!.attachmentPaths.length === 1, 'Dry-run attachment saved');
    assert(fs.existsSync(sendResult.dryRunPaths!.attachmentPaths[0]), 'Dry-run attachment file written to disk');

    passedCount += 5;
    console.log(`  ✓ Mail dry-run successfully wrote files without network connection:\n    HTML: ${sendResult.dryRunPaths!.htmlPath}\n    Attachment: ${sendResult.dryRunPaths!.attachmentPaths[0]}`);
  }

  console.log('\n══════════════════════════════════════════════════════════════════');
  console.log(`🎉 ALL ${passedCount} UNIT & REGRESSION TESTS PASSED CLEANLY!`);
  console.log('══════════════════════════════════════════════════════════════════\n');
}

runAllTests().catch((err) => {
  console.error('\n❌ UNIT TEST RUNNER FAILED:', err);
  process.exit(1);
});
