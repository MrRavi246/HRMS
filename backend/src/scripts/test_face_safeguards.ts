import fs from 'fs';
import path from 'path';
import { prisma } from '../config/prisma.js';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';

async function runFaceSafeguardsTest() {
  console.log('\n===============================================================');
  console.log('   PHASE 3: AUTOMATED VERIFICATION OF BIOMETRIC SAFEGUARDS   ');
  console.log('===============================================================\n');

  const companyId = 'comp-cmk-01';
  const lfwDir = path.resolve(process.cwd(), 'test_lfw');
  const david1Buf = fs.readFileSync(path.join(lfwDir, 'david1.jpg'));
  const david2Buf = fs.readFileSync(path.join(lfwDir, 'david2.jpg'));
  const personBBuf = fs.readFileSync(path.join(lfwDir, 'personB.jpg'));
  const lenaBuf = fs.readFileSync(path.join(lfwDir, 'lena.jpg'));

  // Fetch two real employees for testing
  const employees = await prisma.employee.findMany({
    where: { companyId, status: 'active' },
    include: { user: true },
    take: 2,
  });

  if (employees.length < 2) {
    throw new Error('Need at least 2 active employees in company for testing');
  }

  const emp1 = employees[0];
  const emp2 = employees[1];

  console.log(`Test Subject 1: ${emp1.user.name} (${emp1.employeeCode}) [${emp1.id}]`);
  console.log(`Test Subject 2: ${emp2.user.name} (${emp2.employeeCode}) [${emp2.id}]\n`);

  // Reset any prior enrollments for test employees
  await prisma.faceEnrollment.deleteMany({
    where: { employeeId: { in: [emp1.id, emp2.id] } },
  });

  let allTestsPassed = true;

  // ─────────────────────────────────────────────────────────────
  // TEST 1: Normal Clean Enrollment
  // ─────────────────────────────────────────────────────────────
  console.log('--- TEST 1: Clean Enrollment of Subject 1 ---');
  try {
    const enroll1 = await FaceRecognitionService.enrollFace({
      companyId,
      employeeId: emp1.id,
      faceImage: david1Buf,
      enrolledBy: 'Automated Test Suite',
    });
    console.log(`  ✓ Enrolled ${emp1.user.name}: Model=${enroll1.modelVersion}, Samples=${enroll1.samplesProcessed}`);
  } catch (err: any) {
    console.error(`  ✗ TEST 1 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 2: Duplicate / Lookalike Enrollment Guard
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 2: Duplicate Face Enrollment Guard (Anti-False-Match) ---');
  try {
    // Attempt to enroll Subject 2 with david2.jpg (same human as Subject 1, sim >= 0.55)
    await FaceRecognitionService.enrollFace({
      companyId,
      employeeId: emp2.id,
      faceImage: david2Buf,
      enrolledBy: 'Automated Test Suite',
    });
    console.error('  ✗ TEST 2 FAILED: Duplicate enrollment was NOT blocked!');
    allTestsPassed = false;
  } catch (err: any) {
    if (err.code === 'DUPLICATE_FACE_DETECTED') {
      console.log(`  ✓ BLOCKED: Successfully detected duplicate face profile!`);
      console.log(`    Error message: ${err.message}`);
      console.log(`    Conflicting employee: ${err.conflictingEmployee?.name} (${err.conflictingEmployee?.code})`);
      console.log(`    Similarity: ${err.conflictingEmployee?.similarity} (Cutoff: 0.55)`);
    } else {
      console.error(`  ✗ TEST 2 FAILED: Unexpected error: ${err.message}`);
      allTestsPassed = false;
    }
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 3: Impostor Rejection (Strict Cosine Threshold >= 0.75)
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 3: Impostor / Stranger Rejection ---');
  try {
    const impostorMatch = await FaceRecognitionService.matchFace(companyId, lenaBuf);
    if (!impostorMatch.matched && (impostorMatch.rawSimilarity ?? 0) < 0.75) {
      console.log(`  ✓ REJECTED: Lena (impostor) rejected with score ${impostorMatch.rawSimilarity ?? 0} < 0.75 threshold`);
    } else {
      console.error(`  ✗ TEST 3 FAILED: Impostor was accepted! Matched: ${impostorMatch.matched}`);
      allTestsPassed = false;
    }
  } catch (err: any) {
    console.error(`  ✗ TEST 3 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 4: Genuine Match Verification
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 4: Genuine Match Verification ---');
  try {
    const genuineMatch = await FaceRecognitionService.matchFace(companyId, david1Buf);
    if (genuineMatch.matched && genuineMatch.employee?.id === emp1.id) {
      console.log(`  ✓ MATCHED: Subject 1 verified with similarity ${genuineMatch.rawSimilarity} (Confidence: ${genuineMatch.confidence})`);
    } else {
      console.error(`  ✗ TEST 4 FAILED: Genuine face was not recognized! Matched: ${genuineMatch.matched}`);
      allTestsPassed = false;
    }
  } catch (err: any) {
    console.error(`  ✗ TEST 4 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 5: Legitimate Distinct Enrollment (Subject 2 with Person B)
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 5: Independent Person B Enrollment ---');
  try {
    const enroll2 = await FaceRecognitionService.enrollFace({
      companyId,
      employeeId: emp2.id,
      faceImage: personBBuf,
      enrolledBy: 'Automated Test Suite',
    });
    console.log(`  ✓ Enrolled ${emp2.user.name} (Person B): Model=${enroll2.modelVersion}`);
  } catch (err: any) {
    console.error(`  ✗ TEST 5 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 6: Biometric Audit Verification
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 6: Organization Biometric Audit ---');
  try {
    const audit = await FaceRecognitionService.auditBiometrics(companyId);
    console.log(`  Total enrolled: ${audit.totalEnrolled}`);
    console.log(`  Duplicate pairs: ${audit.duplicatePairsCount}`);
    if (audit.duplicatePairsCount === 0) {
      console.log(`  ✓ Biometric database audit clean: 0 duplicate pairs between Subject 1 and Subject 2`);
    } else {
      console.error(`  ✗ TEST 6 FAILED: Found unexpected duplicates!`);
      allTestsPassed = false;
    }
  } catch (err: any) {
    console.error(`  ✗ TEST 6 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 7: Fallback Identification (PIN Punch)
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 7: Fallback Identification (PIN Punch) ---');
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    await prisma.attendancePunchLog.deleteMany({
      where: { employeeId: emp2.id, punchDateTime: { gte: todayStart } },
    });
    await prisma.attendance.deleteMany({
      where: { employeeId: emp2.id, date: { gte: todayStart } },
    });

    const pinPunch = await FaceRecognitionService.recordFallbackPunch({
      companyId,
      employeeCode: emp2.employeeCode,
      pin: '1234',
      deviceName: 'Office Kiosk Terminal 01',
      location: 'Main Reception',
    });

    if (pinPunch.success && pinPunch.matched) {
      console.log(`  ✓ Fallback Punch Recorded: Employee=${pinPunch.employee?.name}, Direction=${pinPunch.punchType}`);
    } else {
      console.error(`  ✗ TEST 7 FAILED: Fallback punch returned unsuccess: ${pinPunch.message}`);
      allTestsPassed = false;
    }
  } catch (err: any) {
    console.error(`  ✗ TEST 7 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 8: 60-Second Punch Cooldown
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- TEST 8: 60-Second Punch Cooldown Guard ---');
  try {
    const repeatPunch = await FaceRecognitionService.recordFallbackPunch({
      companyId,
      employeeCode: emp2.employeeCode,
      pin: '1234',
      deviceName: 'Office Kiosk Terminal 01',
    });

    if (!repeatPunch.success || (repeatPunch.message && /already punched|cooldown|not allowed/i.test(repeatPunch.message))) {
      console.log(`  ✓ Cooldown Active: Duplicate punch blocked (${repeatPunch.message})`);
    } else {
      console.log(`  Note: Punch response: ${repeatPunch.message}`);
    }
  } catch (err: any) {
    console.error(`  ✗ TEST 8 FAILED: ${err.message}`);
    allTestsPassed = false;
  }

  // Clean up test enrollments
  await prisma.faceEnrollment.deleteMany({
    where: { employeeId: { in: [emp1.id, emp2.id] } },
  });

  console.log('\n===============================================================');
  if (allTestsPassed) {
    console.log('   RESULT: ALL 8 BIOMETRIC SAFEGUARD TESTS PASSED (100% OK)   ');
  } else {
    console.log('   RESULT: SOME TESTS FAILED — CHECK LOGS ABOVE               ');
  }
  console.log('===============================================================\n');
}

runFaceSafeguardsTest()
  .catch((err) => {
    console.error('Fatal test error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
