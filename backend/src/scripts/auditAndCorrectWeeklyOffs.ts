import { prisma } from '../config/prisma.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from '../utils/weeklyOff.js';

interface AuditCorrectionReport {
  totalScanned: number;
  candidatesFound: number;
  correctedCount: number;
  skippedManuallyRegularized: number;
  skippedWithPunches: number;
  skippedOnApprovedLeave: number;
  details: Array<{
    attendanceId: string;
    employeeId: string;
    employeeCode: string;
    name: string;
    date: string;
    dayOfWeek: string;
    expectedWeeklyOff: string;
    previousStatus: string;
    newStatus: string;
    action: 'CORRECTED' | 'DRY_RUN' | 'SKIPPED';
    reason: string;
  }>;
}

/**
 * Safe, auditable correction tool for historical attendance records
 * that were mistakenly recorded as 'absent' on an employee's weekly-off day.
 *
 * Safeguards:
 * 1. ONLY modifies records with status === 'absent'
 * 2. NEVER touches records with punchIn or punchOut
 * 3. NEVER touches records with regularizationStatus !== 'none'
 * 4. NEVER touches records with approved leaves
 * 5. Dry-run by default unless execute = true
 */
export async function auditAndCorrectWeeklyOffs(execute = false): Promise<AuditCorrectionReport> {
  const employees = await prisma.employee.findMany({
    select: {
      id: true,
      employeeCode: true,
      workingSite: true,
      department: true,
      weeklyOff: true,
      user: { select: { name: true } },
    },
  });

  const empMap = new Map(employees.map((e) => [e.id, e]));

  // Find all attendance records marked absent
  const absentRecords = await prisma.attendance.findMany({
    where: {
      status: 'absent',
    },
    select: {
      id: true,
      companyId: true,
      employeeId: true,
      date: true,
      punchIn: true,
      punchOut: true,
      status: true,
      regularizationStatus: true,
      regularizationReason: true,
    },
  });

  const report: AuditCorrectionReport = {
    totalScanned: absentRecords.length,
    candidatesFound: 0,
    correctedCount: 0,
    skippedManuallyRegularized: 0,
    skippedWithPunches: 0,
    skippedOnApprovedLeave: 0,
    details: [],
  };

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  for (const record of absentRecords) {
    const emp = empMap.get(record.employeeId);
    if (!emp) continue;

    const dateObj = new Date(record.date);
    const dayOfWeek = dayNames[dateObj.getUTCDay()];
    const expectedWeeklyOff = getEmployeeWeeklyOffDay(emp);

    // Check if this date was the employee's weekly off
    const isOff = isWeeklyOffForEmployee(dateObj, emp);
    if (!isOff) continue;

    // It was a weekly off! Check safeguards:
    if (record.punchIn || record.punchOut) {
      report.skippedWithPunches++;
      report.details.push({
        attendanceId: record.id,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.user?.name || emp.employeeCode,
        date: dateObj.toISOString().split('T')[0],
        dayOfWeek,
        expectedWeeklyOff,
        previousStatus: record.status,
        newStatus: record.status,
        action: 'SKIPPED',
        reason: 'Punches exist on record; preserving genuine attendance record',
      });
      continue;
    }

    if (record.regularizationStatus && record.regularizationStatus !== 'none') {
      report.skippedManuallyRegularized++;
      report.details.push({
        attendanceId: record.id,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.user?.name || emp.employeeCode,
        date: dateObj.toISOString().split('T')[0],
        dayOfWeek,
        expectedWeeklyOff,
        previousStatus: record.status,
        newStatus: record.status,
        action: 'SKIPPED',
        reason: `Manual regularization exists (${record.regularizationStatus}); preserving HR review`,
      });
      continue;
    }

    // Check for approved leaves on this day
    const approvedLeave = await prisma.leaveRequest.findFirst({
      where: {
        employeeId: emp.id,
        status: 'approved',
        startDate: { lte: dateObj },
        endDate: { gte: dateObj },
      },
    });

    if (approvedLeave) {
      report.skippedOnApprovedLeave++;
      report.details.push({
        attendanceId: record.id,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.user?.name || emp.employeeCode,
        date: dateObj.toISOString().split('T')[0],
        dayOfWeek,
        expectedWeeklyOff,
        previousStatus: record.status,
        newStatus: record.status,
        action: 'SKIPPED',
        reason: `Approved leave exists (${approvedLeave.type}); preserving approved leave`,
      });
      continue;
    }

    // Candidate for correction!
    report.candidatesFound++;

    if (execute) {
      await prisma.attendance.update({
        where: { id: record.id },
        data: {
          status: 'weekly_off',
          location: `Weekly Off (${expectedWeeklyOff})`,
          regularizationReason: 'Corrected via auditable weekly-off recalculation (was unpunched on scheduled weekly off)',
        },
      });
      report.correctedCount++;
      report.details.push({
        attendanceId: record.id,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.user?.name || emp.employeeCode,
        date: dateObj.toISOString().split('T')[0],
        dayOfWeek,
        expectedWeeklyOff,
        previousStatus: 'absent',
        newStatus: 'weekly_off',
        action: 'CORRECTED',
        reason: `Safely corrected unpunched absence on scheduled weekly off (${dayOfWeek})`,
      });
    } else {
      report.details.push({
        attendanceId: record.id,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.user?.name || emp.employeeCode,
        date: dateObj.toISOString().split('T')[0],
        dayOfWeek,
        expectedWeeklyOff,
        previousStatus: 'absent',
        newStatus: 'weekly_off',
        action: 'DRY_RUN',
        reason: `Eligible for correction from absent to weekly_off (${dayOfWeek})`,
      });
    }
  }

  return report;
}

// Standalone runner
if (process.argv[1]?.endsWith('auditAndCorrectWeeklyOffs.ts') || process.argv[1]?.endsWith('auditAndCorrectWeeklyOffs.js')) {
  const shouldApply = process.argv.includes('--apply');
  console.log(`Starting Weekly-Off Audit & Correction Tool (Mode: ${shouldApply ? 'APPLY / EXECUTE' : 'DRY RUN'})...\n`);
  auditAndCorrectWeeklyOffs(shouldApply)
    .then((report) => {
      console.log('--- AUDIT REPORT SUMMARY ---');
      console.log(`Total Absent Records Scanned:     ${report.totalScanned}`);
      console.log(`Weekly-Off Candidates Found:      ${report.candidatesFound}`);
      console.log(`Records Corrected:                ${report.correctedCount}`);
      console.log(`Skipped (Manual Regularization):  ${report.skippedManuallyRegularized}`);
      console.log(`Skipped (Punches Present):        ${report.skippedWithPunches}`);
      console.log(`Skipped (Approved Leaves):        ${report.skippedOnApprovedLeave}`);
      console.log('----------------------------\n');

      if (report.details.length > 0) {
        console.log(`Sample details (first 10 of ${report.details.length}):`);
        console.table(report.details.slice(0, 10));
      }

      if (!shouldApply && report.candidatesFound > 0) {
        console.log('\nTo execute corrections, run with --apply:');
        console.log('npx tsx backend/src/scripts/auditAndCorrectWeeklyOffs.ts --apply\n');
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('Audit failed:', err);
      process.exit(1);
    });
}

