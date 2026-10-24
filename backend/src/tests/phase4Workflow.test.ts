import { prisma } from '../config/prisma.js';
import { LetterService } from '../services/letter.service.js';
import { RecruitmentService } from '../services/recruitment.service.js';
import { EmployeeService } from '../services/employee.service.js';
import { LeaveService } from '../services/leave.service.js';

async function runPhase4Tests() {
  console.log('🚀 Starting Phase 4 Workflow Automated Tests...');

  const company = await prisma.company.findFirst();
  if (!company) {
    throw new Error('No test company found in database. Please run db:seed first.');
  }
  const companyId = company.id;

  const hrUser = await prisma.user.findFirst({
    where: { companyId },
  });
  if (!hrUser) {
    throw new Error('No user found in company');
  }

  const testSuffix = Date.now().toString().slice(-6);

  // 1. Create a test JobOpening
  console.log('1️⃣ Creating test JobOpening...');
  const job = await prisma.jobOpening.create({
    data: {
      companyId,
      title: `Phase 4 QA Engineer ${testSuffix}`,
      department: 'PRODUCTION',
      location: 'Bengaluru Tech Park (HQ)',
      experience: '2-4 Years',
      vacancies: 1,
      salaryRange: '₹5,00,000 - ₹7,00,000 P.A.',
      status: 'active',
    },
  });

  // 2. Create a test Candidate
  console.log('2️⃣ Creating test Candidate...');
  const candidate = await prisma.candidate.create({
    data: {
      companyId,
      jobOpeningId: job.id,
      name: `Kavita Test Sharma ${testSuffix}`,
      role: 'QA Engineer',
      email: `kavita.test.${testSuffix}@example.com`,
      phone: `+91 98${testSuffix}12`,
      experience: '3 Years',
      currentLocation: 'Ahmedabad',
      status: 'recommended',
    },
  });

  // 3. Create JobApplication & advance to selected
  console.log('3️⃣ Creating JobApplication and advancing to "selected"...');
  const app = await prisma.jobApplication.create({
    data: {
      companyId,
      candidateId: candidate.id,
      jobOpeningId: job.id,
      stage: 'selected',
    },
  });

  // 4. Test Letter Prefill & Offer Letter Generation
  console.log('4️⃣ Testing Offer Letter generation...');
  const prefill = await LetterService.getPrefill(companyId, 'offer', app.id);
  if (prefill.fields.candidateName !== candidate.name) {
    throw new Error(`Prefill mismatch: expected ${candidate.name}, got ${prefill.fields.candidateName}`);
  }

  const offerLetter = await LetterService.generateLetter(
    companyId,
    {
      type: 'offer',
      applicationId: app.id,
      fields: {
        ...prefill.fields,
        candidateName: candidate.name,
        address: '101, Test Residency, Satellite, Ahmedabad',
        designation: 'Senior QA Engineer',
        department: 'PRODUCTION',
        commencementDate: '2026-11-01',
        acceptanceDeadline: '2026-10-30',
        workLocation: 'Bengaluru Tech Park (HQ)',
        annualCtc: 600000,
      },
    },
    hrUser.id
  );

  if (!offerLetter.refNo.startsWith('CMK/HR/Rjk/')) {
    throw new Error(`Invalid reference sequence generated: ${offerLetter.refNo}`);
  }
  console.log(`   ✅ Generated Offer Letter with RefNo: ${offerLetter.refNo}`);

  // Verify application stage transitioned to offer_sent
  const appAfterOffer = await prisma.jobApplication.findUnique({ where: { id: app.id } });
  if (appAfterOffer?.stage !== 'offer_sent') {
    throw new Error(`Expected stage 'offer_sent', got '${appAfterOffer?.stage}'`);
  }
  console.log('   ✅ Application automatically moved to "offer_sent"');

  // 5. Test Offer Decision (Accepted)
  console.log('5️⃣ Testing Offer Decision: offer_accepted...');
  const decisionResult = await RecruitmentService.recordOfferDecision(
    companyId,
    app.id,
    'offer_accepted',
    'Candidate accepted offer via email confirmation',
    hrUser.id
  );
  if (decisionResult.stage !== 'offer_accepted') {
    throw new Error(`Expected stage 'offer_accepted', got '${decisionResult.stage}'`);
  }
  console.log('   ✅ Candidate decision recorded as "offer_accepted"');

  // 6. Test Complete Hiring atomic transaction
  console.log('6️⃣ Testing Complete Hiring transaction...');
  const uniqueEmpCode = `P4-${testSuffix}`;
  const hireResult = await RecruitmentService.completeHiring(
    companyId,
    app.id,
    {
      employeeCode: uniqueEmpCode,
      joiningDate: '2026-11-01',
      probationMonths: 3,
      ctc: 600000,
      department: 'PRODUCTION',
      designation: 'Senior QA Engineer',
    },
    hrUser.id
  );

  const createdEmpId = hireResult.employee.id;
  console.log(`   ✅ Employee successfully created: ${uniqueEmpCode} (ID: ${createdEmpId})`);

  // Verify created records
  const empDb = await prisma.employee.findUnique({
    where: { id: createdEmpId },
    include: { salaryStructure: true, master: true, leaveBalances: true },
  });

  if (!empDb) throw new Error('Employee record not found in DB');
  if (empDb.confirmationStatus !== 'probation') throw new Error(`Expected status probation, got ${empDb.confirmationStatus}`);
  if (empDb.probationMonths !== 3) throw new Error(`Expected probationMonths 3, got ${empDb.probationMonths}`);
  if (!empDb.probationEndDate) throw new Error('probationEndDate not computed');
  if (!empDb.salaryStructure) throw new Error('salaryStructure not created');
  if (!empDb.master) throw new Error('employeeMaster not created');
  if (!empDb.leaveBalances.length) throw new Error('leaveBalance not created');
  if (empDb.leaveBalances[0].allocated !== 0) throw new Error(`Expected leave allocated 0, got ${empDb.leaveBalances[0].allocated}`);

  console.log(`   ✅ DB verified: Employee on probation until ${empDb.probationEndDate.toISOString().split('T')[0]}, Leave Balance Allocated = 0`);

  // Verify Candidate and Application state
  const candDb = await prisma.candidate.findUnique({ where: { id: candidate.id } });
  const appDb = await prisma.jobApplication.findUnique({ where: { id: app.id } });
  if (candDb?.employeeId !== createdEmpId || candDb?.status !== 'hired') {
    throw new Error('Candidate employeeId or status not updated');
  }
  if (appDb?.stage !== 'hired') {
    throw new Error(`JobApplication stage expected 'hired', got ${appDb?.stage}`);
  }
  console.log('   ✅ Candidate and JobApplication status set to "hired"');

  // 7. Test Leave Rules during Probation
  console.log('7️⃣ Testing Leave Rules during probation...');
  const probationBalances = await LeaveService.getBalances(companyId, createdEmpId);
  if (!probationBalances[0].isProbation || probationBalances[0].allocated !== 0 || probationBalances[0].remaining !== 0) {
    throw new Error('Leave balance during probation must have isProbation: true, allocated: 0, remaining: 0');
  }
  console.log('   ✅ Leave balance query correctly returns 0 leave for probation employee');

  // Attempting regular paid leave must be rejected with PROBATION_NO_LEAVE
  let rejectedAsExpected = false;
  try {
    await LeaveService.applyLeave(companyId, createdEmpId, {
      type: 'Monthly Leave (1.5 Days/Mo)',
      startDate: '2026-11-10',
      endDate: '2026-11-11',
      days: 2,
      reason: 'Personal emergency',
    });
  } catch (err: any) {
    if (err.message.includes('PROBATION_NO_LEAVE')) {
      rejectedAsExpected = true;
      console.log(`   ✅ Paid leave properly rejected with PROBATION_NO_LEAVE: "${err.message}"`);
    } else {
      throw err;
    }
  }
  if (!rejectedAsExpected) {
    throw new Error('Paid leave during probation was not blocked!');
  }

  // Outdoor Duty (OD) MUST be allowed during probation
  const odLeave = await LeaveService.applyLeave(companyId, createdEmpId, {
    type: 'Outdoor Duty (OD)',
    startDate: '2026-11-12',
    endDate: '2026-11-12',
    days: 1,
    reason: 'Client audit visit at factory',
  });
  if (!odLeave.id) {
    throw new Error('Outdoor Duty application failed');
  }
  console.log('   ✅ Outdoor Duty (OD) permitted during probation as expected');

  // 8. Test Probation Tracking & Extension
  console.log('8️⃣ Testing Probation tracking and extension...');
  const probationList = await EmployeeService.getProbationEmployees(companyId, { role: 'hr_manager' });
  const foundInList = probationList.find((e) => e.id === createdEmpId);
  if (!foundInList) {
    throw new Error('New hired employee not found in getProbationEmployees list');
  }
  console.log(`   ✅ Found employee in probation list with daysLeft: ${foundInList.daysLeft}`);

  // Extend probation by 1 month
  const extended = await EmployeeService.extendProbation(companyId, createdEmpId, {
    months: 1,
    reason: 'Additional technical evaluation required for complex machinery',
  }, hrUser.id);
  if (extended.probationMonths !== 4) {
    throw new Error(`Expected probationMonths 4, got ${extended.probationMonths}`);
  }
  console.log(`   ✅ Extended probation by 1 month to ${extended.probationEndDate?.toISOString().split('T')[0]}`);

  // 9. Test Confirmation
  console.log('9️⃣ Testing Employee Confirmation...');
  const confirmed = await EmployeeService.confirmEmployee(companyId, createdEmpId, {
    effectiveDate: '2026-10-24',
    remarks: 'Outstanding performance during evaluation. Fully recommended for permanent confirmation.',
  }, hrUser.id);

  if (confirmed.confirmationStatus !== 'confirmed') {
    throw new Error(`Expected confirmationStatus 'confirmed', got '${confirmed.confirmationStatus}'`);
  }
  console.log('   ✅ Employee confirmed successfully');

  // Verify post-confirmation Leave Balances
  const confirmedBalances = await LeaveService.getBalances(companyId, createdEmpId);
  if (confirmedBalances[0].isProbation || confirmedBalances[0].allocated !== 18 || confirmedBalances[0].remaining <= 0) {
    throw new Error(`Confirmed employee leave balance invalid: allocated=${confirmedBalances[0].allocated}, remaining=${confirmedBalances[0].remaining}`);
  }
  console.log(`   ✅ Confirmed employee receives 18-day quota and ${confirmedBalances[0].accruedYTD} days accrued YTD`);

  // Now regular paid leave should be allowed
  const regularLeave = await LeaveService.applyLeave(companyId, createdEmpId, {
    type: 'Monthly Leave (1.5 Days/Mo)',
    startDate: '2026-11-20',
    endDate: '2026-11-20',
    days: 1,
    reason: 'Family function',
  });
  if (!regularLeave.id) {
    throw new Error('Regular leave application after confirmation failed');
  }
  console.log('   ✅ Regular paid leave applied successfully after confirmation');

  // 10. Test Confirmation Letter Generation
  console.log('🔟 Testing Confirmation Letter generation...');
  const confPrefill = await LetterService.getPrefill(companyId, 'confirmation', undefined, createdEmpId);
  const confLetter = await LetterService.generateLetter(
    companyId,
    {
      type: 'confirmation',
      employeeId: createdEmpId,
      fields: {
        ...confPrefill.fields,
        effectiveConfirmationDate: '24-Oct-2026',
      },
    },
    hrUser.id
  );
  console.log(`   ✅ Confirmation Letter generated: ${confLetter.refNo}`);

  // Clean up test data
  console.log('🧹 Cleaning up test data...');
  await prisma.leaveRequest.deleteMany({ where: { employeeId: createdEmpId } });
  await prisma.leaveBalance.deleteMany({ where: { employeeId: createdEmpId } });
  await prisma.salaryStructure.deleteMany({ where: { employeeId: createdEmpId } });
  await prisma.employeeMaster.deleteMany({ where: { employeeId: createdEmpId } });
  await prisma.generatedLetter.deleteMany({ where: { employeeId: createdEmpId } });
  await prisma.employee.delete({ where: { id: createdEmpId } });
  await prisma.user.deleteMany({ where: { email: candidate.email.toLowerCase() } });
  await prisma.candidateActivity.deleteMany({ where: { candidateId: candidate.id } });
  await prisma.generatedLetter.deleteMany({ where: { applicationId: app.id } });
  await prisma.jobApplication.delete({ where: { id: app.id } });
  await prisma.candidate.delete({ where: { id: candidate.id } });
  await prisma.jobOpening.delete({ where: { id: job.id } });

  console.log('✨ ALL PHASE 4 WORKFLOW TESTS PASSED SUCCESSFULLY! ✨');
}

runPhase4Tests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Phase 4 Test Failed:', err);
    process.exit(1);
  });
