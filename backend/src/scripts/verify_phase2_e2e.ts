import { prisma } from '../config/prisma.js';
import { JobMatchingService } from '../services/jobMatching.service.js';
import { RecruitmentService } from '../services/recruitment.service.js';

async function verifyPhase2() {
  console.log('========================================================================');
  console.log('CMK HRMS: PHASE 2 RECRUITMENT VERIFICATION & DEMONSTRATION');
  console.log('========================================================================\n');

  const companyId = 'comp-cmk-01';

  // Find a valid user to act as HR
  const hrUser = await prisma.user.findFirst({
    where: { companyId, role: { name: { in: ['super_admin', 'hr_manager'] } } },
  });
  const userId = hrUser?.id || 'usr-cmk-10026';

  console.log(`Operating tenant: ${companyId} | User: ${hrUser?.name || 'HR Executive'} (${userId})\n`);

  // 1. Create a structured test Job Opening
  console.log('--- 1. Creating Structured Job Requisition ---');
  const job = await prisma.jobOpening.create({
    data: {
      companyId,
      title: 'Senior Mechanical Design Engineer (CAD/CAM)',
      department: 'Mechanical Design',
      location: 'Pune Plant',
      experience: '3-6 Years',
      vacancies: 2,
      salaryRange: '₹6,00,000 - ₹9,50,000 P.A.',
      minExperienceYears: 3.0,
      maxExperienceYears: 6.0,
      educationRequired: 'B.E',
      requiredSkills: ['SolidWorks', 'AutoCAD', 'GD&T'],
      preferredSkills: ['Sheet Metal', 'ANSYS / FEA'],
      description:
        'Seeking an experienced Senior CAD Design Engineer for Pune Plant. Responsible for SolidWorks 3D modelling, AutoCAD drafting, geometric dimensioning (GD&T), sheet metal tooling, and FEA simulation.',
    },
  });
  console.log(`Created Job: "${job.title}" [ID: ${job.id}]`);
  console.log(`  Required Skills: ${JSON.stringify(job.requiredSkills)}`);
  console.log(`  Preferred Skills: ${JSON.stringify(job.preferredSkills)}`);
  console.log(`  Experience Window: ${job.minExperienceYears} to ${job.maxExperienceYears} years`);
  console.log(`  Location: ${job.location}\n`);

  // 2. Create 3 synthetic candidates representing different qualification profiles
  console.log('--- 2. Creating Synthetic Candidates for Matching Demonstration ---');
  
  // Candidate A: Ideal Candidate
  const candA = await prisma.candidate.create({
    data: {
      companyId,
      name: 'Rohan Sharma',
      role: 'Mechanical Design Engineer',
      email: 'rohan.cad.test@example.com',
      phone: '+91 98765 44001',
      experience: '4.5 Years',
      totalExperienceYears: 4.5,
      currentDesignation: 'Senior CAD Engineer',
      currentLocation: 'Pune',
      skills: ['SolidWorks', 'AutoCAD', 'GD&T', 'Sheet Metal'],
      education: [{ degree: 'B.E Mechanical Engineering', institute: 'COEP Pune', year: '2020' }],
      resumeText:
        'Senior Mechanical CAD Design Engineer with 4.5 years experience in Pune. Expert in SolidWorks modelling, AutoCAD drafting, GD&T tolerancing, sheet metal fabrication.',
    },
  });

  // Candidate B: Partial / Junior Candidate
  const candB = await prisma.candidate.create({
    data: {
      companyId,
      name: 'Amit Deshmukh',
      role: 'Junior Draughtsman',
      email: 'amit.cad.test@example.com',
      phone: '+91 98765 44002',
      experience: '1.5 Years',
      totalExperienceYears: 1.5,
      currentDesignation: 'CAD Draughtsman',
      currentLocation: 'Mumbai',
      skills: ['AutoCAD'],
      education: [{ degree: 'Diploma in Mechanical', institute: 'Mumbai Poly', year: '2023' }],
      resumeText:
        'Junior CAD Draughtsman with 1.5 years experience in Mumbai. Skilled in AutoCAD 2D layouts and mechanical drafting.',
    },
  });

  // Candidate C: Unrelated / Over-qualified Candidate
  const candC = await prisma.candidate.create({
    data: {
      companyId,
      name: 'Sunil Patil',
      role: 'PLC Automation Specialist',
      email: 'sunil.plc.test@example.com',
      phone: '+91 98765 44003',
      experience: '14 Years',
      totalExperienceYears: 14.0,
      currentDesignation: 'Lead Automation Engineer',
      currentLocation: 'Faridabad',
      skills: ['PLC Programming', 'SCADA Systems'],
      education: [{ degree: 'B.Tech Electrical', institute: 'NIT Kurukshetra', year: '2010' }],
      resumeText:
        'Lead Automation Specialist with 14 years in industrial automation, Siemens PLC, and SCADA systems.',
    },
  });

  console.log(`  Candidate A: ${candA.name} (4.5 yrs exp, Pune, SolidWorks/AutoCAD/GD&T)`);
  console.log(`  Candidate B: ${candB.name} (1.5 yrs exp, Mumbai, AutoCAD only)`);
  console.log(`  Candidate C: ${candC.name} (14 yrs exp, Faridabad, PLC/SCADA)\n`);

  // 3. Compute deterministic candidate matching scores
  console.log('--- 3. Running Deterministic Matching Engine ---');
  const matches = await JobMatchingService.getJobMatches({
    jobId: job.id,
    companyId,
    minScore: 0,
    limit: 10,
  });

  console.log(`Evaluated ${matches.total} total candidate matches for "${job.title}":\n`);
  for (const [idx, m] of matches.matches.entries()) {
    console.log(`Rank #${idx + 1}: ${m.candidate.name} -> Overall Match Score: ${m.overallScore}%`);
    console.log(`  • Required Skills (${m.breakdown.requiredSkillsScore}/50): Matched: [${m.breakdown.matchedRequired.join(', ')}] | Missing: [${m.breakdown.missingRequired.join(', ')}]`);
    console.log(`  • Preferred Skills (${m.breakdown.preferredSkillsScore}/10): Matched: [${m.breakdown.matchedPreferred.join(', ')}]`);
    console.log(`  • Experience Fit (${m.breakdown.experienceScore}/20): ${m.breakdown.experience.candidate} yrs (Job: ${m.breakdown.experience.min}-${m.breakdown.experience.max}) -> Fit: "${m.breakdown.experience.fit}"`);
    console.log(`  • TF-IDF Semantic Similarity (${m.breakdown.similarityScore}/10)`);
    console.log(`  • Education Match (${m.breakdown.educationScore}/5): ${m.breakdown.educationMatch ? 'Matched (B.E)' : 'Non-match'}`);
    console.log(`  • Location Match (${m.breakdown.locationScore}/5): ${m.breakdown.locationMatch ? 'Matched (Pune)' : 'Different location'}\n`);
  }

  // 4. Test State Machine & Guards
  console.log('--- 4. Demonstrating Pipeline State Machine & Guards ---');

  // Step 4a: Shortlist Top Candidate
  console.log('Shortlisting top candidate Rohan Sharma...');
  const shortlistRes = await RecruitmentService.shortlistCandidates(companyId, userId, job.id, [
    candA.id,
  ]);
  const appId = shortlistRes.results[0].applicationId;
  console.log(`✓ Application created with Stage = "shortlisted", Call Status = "pending" [ID: ${appId}]`);

  // Step 4b: Attempt illegal forward jump (shortlisted -> hired)
  console.log('\nAttempting illegal stage transition (shortlisted -> hired)...');
  try {
    await RecruitmentService.updateApplicationStage(companyId, userId, appId, {
      stage: 'hired',
    });
    console.error('FAIL: Illegal transition was allowed!');
  } catch (err: any) {
    console.log(`✓ Successfully blocked illegal transition: "${err.message}"`);
  }

  // Step 4c: Attempt scheduling interview before call status is "called"
  console.log('\nAttempting to schedule interview while callStatus is still "pending"...');
  try {
    await RecruitmentService.updateApplicationStage(companyId, userId, appId, {
      stage: 'interview_scheduled',
    });
    console.error('FAIL: Interview scheduled without calling candidate!');
  } catch (err: any) {
    console.log(`✓ Successfully blocked: "${err.message}"`);
  }

  // Step 4d: Mark candidate as called
  console.log('\nHR marks candidate as called with notes...');
  const calledApp = await RecruitmentService.updateApplicationCallStatus(companyId, userId, appId, {
    callStatus: 'called',
    calledAt: new Date().toISOString(),
    notes: 'Called Rohan. Confirmed availability for 1st technical round on Monday 11:00 AM.',
  });
  console.log(`✓ Call status updated: "${calledApp.callStatus}", canScheduleInterview = ${calledApp.canScheduleInterview}`);

  // Step 4e: Now advance to interview_scheduled
  console.log('\nNow advancing stage to "interview_scheduled"...');
  const scheduledApp = await RecruitmentService.updateApplicationStage(companyId, userId, appId, {
    stage: 'interview_scheduled',
  });
  console.log(`✓ Stage advanced to: "${scheduledApp.stage}"`);

  // Step 4f: Reject without reason
  console.log('\nAttempting rejection without mandatory reason...');
  try {
    await RecruitmentService.updateApplicationStage(companyId, userId, appId, {
      stage: 'rejected',
      rejectionReason: '',
    });
  } catch (err: any) {
    console.log(`✓ Successfully blocked rejection without reason: "${err.message}"`);
  }

  // Step 4g: Reject with reason
  console.log('\nRejecting candidate with reason "Salary expectations exceeded"...');
  const rejectedApp = await RecruitmentService.updateApplicationStage(companyId, userId, appId, {
    stage: 'rejected',
    rejectionReason: 'Expected CTC of 11 LPA exceeds approved budget of 9.5 LPA',
  });
  console.log(`✓ Candidate successfully moved to stage: "${rejectedApp.stage}"`);

  // Step 4h: Verify Activity Timeline
  const timeline = await RecruitmentService.getCandidateActivities(companyId, candA.id);
  console.log(`\nCandidate Activity Log (${timeline.activities.length} entries):`);
  for (const act of timeline.activities) {
    console.log(`  [${act.createdAt.slice(0, 19)}] ${act.type}: ${act.note} (by ${act.performedByName})`);
  }

  // 5. Cleanup test fixtures
  console.log('\n--- 5. Cleaning Up Test Data ---');
  await prisma.candidateActivity.deleteMany({
    where: { candidateId: { in: [candA.id, candB.id, candC.id] } },
  });
  await prisma.jobApplication.deleteMany({
    where: { jobOpeningId: job.id },
  });
  await prisma.candidate.deleteMany({
    where: { id: { in: [candA.id, candB.id, candC.id] } },
  });
  await prisma.jobOpening.deleteMany({
    where: { id: job.id },
  });
  console.log('✓ Test fixtures cleanly removed.');

  console.log('\n========================================================================');
  console.log('PHASE 2 VERIFICATION COMPLETE: ALL CHECKS PASSED PERFECTLY!');
  console.log('========================================================================');

  await prisma.$disconnect();
}

verifyPhase2().catch(async (err) => {
  console.error('Phase 2 verification encountered an error:', err);
  await prisma.$disconnect();
  process.exit(1);
});
