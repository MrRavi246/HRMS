import assert from 'assert';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { BulkAttendanceUploadService } from '../services/bulkAttendanceUpload.service.js';

async function runTestSuite() {
  console.log('=== STARTING BULK ATTENDANCE MANAGEMENT & CONFLICT TEST SUITE ===\n');

  // Find or create test company and employees
  const company = await prisma.company.findFirst();
  if (!company) {
    throw new Error('No test company found');
  }

  let adminUser = await prisma.user.findFirst({
    where: {
      companyId: company.id,
      role: { name: { in: ['super_admin', 'hr_manager', 'admin'] } },
    },
  });
  if (!adminUser) {
    adminUser = await prisma.user.findFirst({ where: { companyId: company.id } });
  }
  if (!adminUser) {
    adminUser = await prisma.user.findFirst();
  }
  if (!adminUser) {
    throw new Error('No user found for testing');
  }

  const employees = await prisma.employee.findMany({
    where: { companyId: company.id, status: 'active' },
    include: { user: true },
    take: 3,
  });

  if (employees.length < 2) {
    throw new Error('At least 2 active employees required for testing');
  }

  const emp1 = employees[0];
  const emp2 = employees[1];

  const testDate1 = '2026-10-05';
  const testDate2 = '2026-10-06';
  const testDate3 = '2026-10-07';

  // Clean up any test attendance records for these dates
  await prisma.attendance.deleteMany({
    where: {
      companyId: company.id,
      employeeId: { in: [emp1.id, emp2.id] },
      date: { in: [new Date(testDate1), new Date(testDate2), new Date(testDate3)] },
    },
  });

  // Setup initial test conditions:
  // emp1 on testDate1: Existing Automatic record (Present)
  await prisma.attendance.create({
    data: {
      companyId: company.id,
      employeeId: emp1.id,
      date: new Date(testDate1),
      status: 'present',
      punchIn: '09:00',
      punchOut: '18:00',
      workingHours: '9 hrs',
      source: 'biometric',
      isManualOverride: false,
    },
  });

  // emp1 on testDate2: Existing Manually Modified record (Present, with manual remarks)
  await prisma.attendance.create({
    data: {
      companyId: company.id,
      employeeId: emp1.id,
      date: new Date(testDate2),
      status: 'present',
      punchIn: '09:30',
      punchOut: '18:30',
      workingHours: '9 hrs',
      source: 'manual',
      isManualOverride: true,
      manualRemarks: 'Client site deployment approved by HR',
      regularizationStatus: 'approved',
      regularizationReason: 'Client site deployment approved by HR',
      approvedById: adminUser.id,
      location: 'Manual Override (HR/Admin)',
    },
  });

  // emp2 on testDate1: Existing Manually Modified record (Absent, with manual remarks)
  await prisma.attendance.create({
    data: {
      companyId: company.id,
      employeeId: emp2.id,
      date: new Date(testDate1),
      status: 'absent',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      source: 'manual',
      isManualOverride: true,
      manualRemarks: 'Marked absent by HR head due to no-show',
      regularizationStatus: 'approved',
      regularizationReason: 'Marked absent by HR head due to no-show',
      approvedById: adminUser.id,
    },
  });

  // Helper to create an in-memory XLSX workbook buffer
  function createTestWorkbook(rows: any[][]): Buffer {
    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.aoa_to_sheet(rows);
    xlsx.utils.book_append_sheet(wb, ws, 'Attendance Upload');
    return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }

  // -------------------------------------------------------------
  // TEST 1: Template generation
  // -------------------------------------------------------------
  console.log('Test 1: Template generation with instructions and sample rows');
  const templateBuf = await BulkAttendanceUploadService.generateTemplate(company.id);
  assert.ok(templateBuf && templateBuf.length > 0, 'Template buffer should be non-empty');
  const readWb = xlsx.read(templateBuf, { type: 'buffer' });
  assert.ok(readWb.SheetNames.includes('Attendance Data'), 'Template must include Attendance Data sheet');
  assert.ok(readWb.SheetNames.includes('Instructions & Rules'), 'Template must include Instructions & Rules sheet');
  console.log('✔ Test 1 passed: Template generated with required sheets and guidelines\n');

  // -------------------------------------------------------------
  // TEST 2: Multi-employee & multi-date scanning & conflict classification
  // -------------------------------------------------------------
  console.log('Test 2: Multi-employee & multi-date scanning with conflict detection');
  const testSpreadsheetData = [
    ['Employee Code*', 'Attendance Date*', 'Status*', 'Employee Name', 'Check In', 'Check Out', 'Remarks'],
    // Row 1: emp1 on testDate1 (Automatic record is Present, upload says Late -> Eligible Update)
    [emp1.employeeCode, testDate1, 'Late', emp1.user.name, '09:45', '18:45', 'Traffic delay'],
    // Row 2: emp1 on testDate2 (Manual record is Present, upload says Absent -> MANUAL CONFLICT!)
    [emp1.employeeCode, testDate2, 'Absent', emp1.user.name, '', '', 'Spreadsheet says absent'],
    // Row 3: emp2 on testDate1 (Manual record is Absent, upload says Present -> MANUAL CONFLICT!)
    [emp2.employeeCode, testDate1, 'Present', emp2.user.name, '09:00', '18:00', 'Spreadsheet says present'],
    // Row 4: emp1 on testDate3 (No existing record -> New Record)
    [emp1.employeeCode, testDate3, 'Present', emp1.user.name, '09:00', '18:00', 'Normal shift'],
    // Row 5: emp2 on testDate2 (No existing record -> New Record)
    [emp2.employeeCode, testDate2, 'Half Day', emp2.user.name, '09:00', '13:00', 'Doctor appointment'],
    // Row 6: Non-existent employee (Code: 999999 -> Not in system)
    ['999999', testDate1, 'Present', 'Ghost Employee', '09:00', '18:00', 'Fake code'],
    // Row 7: Invalid status
    [emp1.employeeCode, '2026-10-08', 'InvalidState', emp1.user.name, '09:00', '18:00', 'Bad status'],
    // Row 8: Duplicate entry for emp2 on testDate2 (Row 5 & Row 8 duplicate)
    [emp2.employeeCode, testDate2, 'Present', emp2.user.name, '09:00', '18:00', 'Duplicate attempt'],
  ];

  const buffer = createTestWorkbook(testSpreadsheetData);
  const scanResult = await BulkAttendanceUploadService.scanFile(
    company.id,
    buffer,
    'attendance_oct_test.xlsx',
    'protect_manual',
    adminUser.id
  );

  assert.ok(scanResult.token, 'Scan result must return a valid token');
  assert.strictEqual(scanResult.summary.rowsInFile, 8, 'Should parse 8 data rows');

  // Check manual conflicts
  const manualConflicts = scanResult.manualConflicts;
  assert.strictEqual(manualConflicts.length, 2, 'Should identify exactly 2 manual conflicts');

  // Verify Conflict 1: emp1 on testDate2 (Present vs Absent)
  const c1 = manualConflicts.find((c) => c.code === emp1.employeeCode && c.date === testDate2);
  assert.ok(c1, 'emp1 on testDate2 must be flagged as manual conflict');
  assert.strictEqual(c1.existingStatus, 'present');
  assert.strictEqual(c1.uploadedStatus, 'absent');
  assert.strictEqual(c1.proposedStatus, 'present', 'Default proposed status must preserve manual Present');
  assert.strictEqual(c1.decision, 'keep_manual', 'Default decision must be keep_manual');
  assert.ok(c1.isManuallyProtected, 'Must be marked as manually protected');

  // Verify Conflict 2: emp2 on testDate1 (Absent vs Present)
  const c2 = manualConflicts.find((c) => c.code === emp2.employeeCode && c.date === testDate1);
  assert.ok(c2, 'emp2 on testDate1 must be flagged as manual conflict');
  assert.strictEqual(c2.existingStatus, 'absent');
  assert.strictEqual(c2.uploadedStatus, 'present');
  assert.strictEqual(c2.proposedStatus, 'absent', 'Default proposed status must preserve manual Absent');

  // Check eligible update
  const eligibleUpdates = scanResult.rows.filter((r) => r.classification === 'eligible_update');
  assert.strictEqual(eligibleUpdates.length, 1, 'Should find 1 eligible non-manual update');
  assert.strictEqual(eligibleUpdates[0].code, emp1.employeeCode);
  assert.strictEqual(eligibleUpdates[0].date, testDate1);
  assert.strictEqual(eligibleUpdates[0].existingStatus, 'present');
  assert.strictEqual(eligibleUpdates[0].uploadedStatus, 'late');

  // Check new record
  const newRecs = scanResult.newRecords;
  assert.strictEqual(newRecs.length, 1, 'Should find 1 new record (emp1 on testDate3)');
  assert.strictEqual(newRecs[0].code, emp1.employeeCode);
  assert.strictEqual(newRecs[0].date, testDate3);

  // Check not in system
  const notInSys = scanResult.notInSystem;
  assert.strictEqual(notInSys.length, 1, 'Code 999999 must be classified as notInSystem');

  // Check duplicates and errors
  const errors = scanResult.rows.filter((r) => r.classification === 'error_blocked');
  assert.ok(errors.length >= 2, 'Duplicates and invalid statuses must be classified as error_blocked');
  console.log('✔ Test 2 passed: All rows correctly parsed, validated, and classified\n');

  // -------------------------------------------------------------
  // TEST 3: Upload alone does NOT modify database
  // -------------------------------------------------------------
  console.log('Test 3: Upload alone must NOT change attendance database');
  const checkEmp1Date1 = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: emp1.id, date: new Date(testDate1) } },
  });
  assert.strictEqual(checkEmp1Date1?.status, 'present', 'Database record must remain Present before confirmation');
  console.log('✔ Test 3 passed: Database remains untouched during upload & scan\n');

  // -------------------------------------------------------------
  // TEST 4: Confirm & Apply with Default Decision (Keep Manual Records)
  // -------------------------------------------------------------
  console.log('Test 4: Confirm & Apply preserves manual records by default');
  // Pass empty decisions or explicit 'keep_manual'
  const applyResult1 = await BulkAttendanceUploadService.applyBulkUpload(
    company.id,
    scanResult.token,
    {}, // Default decisions
    adminUser.id,
    'Test batch application 1'
  );

  assert.strictEqual(applyResult1.newCount, 1, '1 new record should be created');
  assert.strictEqual(applyResult1.updateCount, 1, '1 automatic record should be updated');
  assert.strictEqual(applyResult1.manualPreservedCount, 2, '2 manual records must be preserved');
  assert.strictEqual(applyResult1.manualOverriddenCount, 0, '0 manual records overridden');

  // Verify in database:
  // 1. emp1 on testDate1 was updated from present to late
  const updatedEmp1Date1 = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: emp1.id, date: new Date(testDate1) } },
  });
  assert.strictEqual(updatedEmp1Date1?.status, 'late', 'Eligible record was updated to Late');

  // 2. emp1 on testDate2 PRESERVED manual Present (did NOT overwrite to Absent!)
  const preservedEmp1Date2 = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: emp1.id, date: new Date(testDate2) } },
  });
  assert.strictEqual(preservedEmp1Date2?.status, 'present', 'Manual Present was preserved!');
  assert.strictEqual(preservedEmp1Date2?.isManualOverride, true);

  // 3. emp2 on testDate1 PRESERVED manual Absent (did NOT overwrite to Present!)
  const preservedEmp2Date1 = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: emp2.id, date: new Date(testDate1) } },
  });
  assert.strictEqual(preservedEmp2Date1?.status, 'absent', 'Manual Absent was preserved!');

  // 4. emp1 on testDate3 CREATED as Present
  const createdEmp1Date3 = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: emp1.id, date: new Date(testDate3) } },
  });
  assert.strictEqual(createdEmp1Date3?.status, 'present', 'New record created as Present');
  console.log('✔ Test 4 passed: Confirmation safely executed eligible changes while preserving manual records\n');

  // -------------------------------------------------------------
  // TEST 5: Explicitly Authorized Manual Override
  // -------------------------------------------------------------
  console.log('Test 5: Explicitly authorized manual override applies and audits change');
  // Re-scan with a new file targeting emp1 on testDate2
  const overrideSpreadsheet = [
    ['Employee Code*', 'Attendance Date*', 'Status*', 'Employee Name', 'Check In', 'Check Out', 'Remarks'],
    [emp1.employeeCode, testDate2, 'Half Day', emp1.user.name, '09:00', '13:00', 'Explicit override test'],
  ];
  const overrideBuffer = createTestWorkbook(overrideSpreadsheet);
  const scanResult2 = await BulkAttendanceUploadService.scanFile(
    company.id,
    overrideBuffer,
    'override_test.xlsx',
    'review_manual',
    adminUser.id
  );

  assert.strictEqual(scanResult2.manualConflicts.length, 1);
  const conflictRow = scanResult2.manualConflicts[0];

  // Administrator explicitly selects 'apply_uploaded'
  const applyResult2 = await BulkAttendanceUploadService.applyBulkUpload(
    company.id,
    scanResult2.token,
    { [conflictRow.id]: 'apply_uploaded' },
    adminUser.id,
    'Administrator confirmed override'
  );

  assert.strictEqual(applyResult2.manualOverriddenCount, 1, 'Should record 1 manual override');

  const overriddenRecord = await prisma.attendance.findUnique({
    where: { employeeId_date: { employeeId: emp1.id, date: new Date(testDate2) } },
  });
  assert.strictEqual(overriddenRecord?.status, 'half_day', 'Record was updated to Half Day after explicit admin override');

  // Verify Audit Log
  const auditLog = await prisma.auditLog.findFirst({
    where: {
      companyId: company.id,
      event: 'ATTENDANCE_BULK_OVERRIDE',
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(auditLog, 'Audit log entry must be created for manual override');
  console.log('✔ Test 5 passed: Explicit manual override applied with full audit trail\n');

  // -------------------------------------------------------------
  // TEST 6: Report generation
  // -------------------------------------------------------------
  console.log('Test 6: Execution report generation');
  const reportBuf = await BulkAttendanceUploadService.generateReport(company.id, scanResult2.token, 'xlsx');
  assert.ok(reportBuf && reportBuf.length > 0, 'Report buffer should be generated');
  const reportWb = xlsx.read(reportBuf, { type: 'buffer' });
  assert.ok(reportWb.SheetNames.includes('Import Execution Report'), 'Report must contain Import Execution Report sheet');
  console.log('✔ Test 6 passed: Detailed report generated successfully\n');

  // Cleanup test records
  await prisma.attendance.deleteMany({
    where: {
      companyId: company.id,
      employeeId: { in: [emp1.id, emp2.id] },
      date: { in: [new Date(testDate1), new Date(testDate2), new Date(testDate3)] },
    },
  });

  console.log('================================================================');
  console.log('🎉 ALL BULK ATTENDANCE & CONFLICT TESTS PASSED WITH 100% SUCCESS!');
  console.log('================================================================');
}

runTestSuite().catch((err) => {
  console.error('❌ Test failed with error:', err);
  process.exit(1);
}).finally(() => {
  prisma.$disconnect();
});
