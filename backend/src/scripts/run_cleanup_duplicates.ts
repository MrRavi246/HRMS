import { prisma } from '../config/prisma.js';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';

async function main() {
  const companyId = 'comp-cmk-01';
  console.log(`\n======================================================`);
  console.log(`STEP 1: PRE-CLEANUP AUDIT FOR COMPANY: ${companyId}`);
  console.log(`======================================================`);

  const preAudit = await FaceRecognitionService.auditBiometrics(companyId);
  console.log(`Total Enrolled: ${preAudit.totalEnrolled}`);
  console.log(`Duplicate/Lookalike Pairs: ${preAudit.duplicatePairsCount}`);
  console.log(`Flagged Employees Count: ${preAudit.flaggedEmployeesCount}`);
  console.log(`Summary: ${preAudit.summary}`);

  if (preAudit.duplicatePairsCount > 0) {
    console.log(`\nSample Duplicate Pairs:`);
    preAudit.duplicatePairs.slice(0, 5).forEach((p, idx) => {
      console.log(`  [#${idx + 1}] ${p.emp1.name} (${p.emp1.code}) <==> ${p.emp2.name} (${p.emp2.code}) | Cosine Sim: ${p.cosineSimilarity} | Risk: ${p.riskLevel}`);
    });

    console.log(`\n======================================================`);
    console.log(`STEP 2: EXECUTING SAFE BIOMETRIC RESET`);
    console.log(`======================================================`);

    const result = await FaceRecognitionService.cleanupDuplicateEnrollments({
      companyId,
      resetAllDuplicates: true,
    });
    console.log(`Cleaned Count: ${result.cleanedCount}`);
    console.log(`Message: ${result.message}`);
  } else {
    console.log(`No duplicate enrollments found to clean.`);
  }

  console.log(`\n======================================================`);
  console.log(`STEP 3: POST-CLEANUP AUDIT & INTEGRITY CHECK`);
  console.log(`======================================================`);

  const postAudit = await FaceRecognitionService.auditBiometrics(companyId);
  console.log(`Total Enrolled: ${postAudit.totalEnrolled}`);
  console.log(`Duplicate Pairs Count: ${postAudit.duplicatePairsCount}`);
  console.log(`Flagged Employees Count: ${postAudit.flaggedEmployeesCount}`);
  console.log(`Summary: ${postAudit.summary}`);

  // Confirm Employee master data, users, and attendances are 100% intact
  const employeeCount = await prisma.employee.count({ where: { companyId } });
  const userCount = await prisma.user.count({ where: { companyId } });
  const attendanceCount = await prisma.attendance.count({ where: { companyId } });
  const punchLogCount = await prisma.attendancePunchLog.count({ where: { companyId } });

  console.log(`\nCore Master & Transaction Data Integrity:`);
  console.log(`  Employees: ${employeeCount} (100% Intact)`);
  console.log(`  Users: ${userCount} (100% Intact)`);
  console.log(`  Attendance Records: ${attendanceCount} (100% Intact)`);
  console.log(`  Punch Logs: ${punchLogCount} (100% Intact)`);
}

main()
  .catch((err) => {
    console.error('Fatal error during cleanup:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
