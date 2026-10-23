import { describe, it } from 'node:test';
import assert from 'node:assert';
import { RecruitmentService } from '../services/recruitment.service.js';
import { prisma } from '../config/prisma.js';

describe('Recruitment Pipeline State Machine & Security Tests', () => {
  const companyId = 'comp-cmk-01';
  let testUserId = 'test-hr-user';

  let testJobId: string;
  let testCandidateId: string;
  let testApplicationId: string;

  it('1. Setup test job and candidate', async () => {
    const realUser = await prisma.user.findFirst({ where: { companyId } });
    if (realUser) {
      testUserId = realUser.id;
    }

    // Clean up any existing test records
    await prisma.jobApplication.deleteMany({
      where: { companyId, candidate: { email: 'pipeline.test@example.com' } },
    });
    await prisma.candidate.deleteMany({
      where: { companyId, email: 'pipeline.test@example.com' },
    });

    const job = await prisma.jobOpening.create({
      data: {
        companyId,
        title: 'CNC Machinist - Test Pipeline',
        department: 'PRODUCTION',
        location: 'Faridabad Works',
        experience: '3-5 Years',
        salaryRange: '₹4,00,000 - ₹6,00,000 P.A.',
        requiredSkills: ['CNC Programming', 'AutoCAD'],
        minExperienceYears: 3,
        maxExperienceYears: 6,
      },
    });
    testJobId = job.id;

    const candidate = await prisma.candidate.create({
      data: {
        companyId,
        name: 'Suresh Kumar',
        role: 'CNC Machinist',
        email: 'pipeline.test@example.com',
        phone: '+91 98765 11223',
        experience: '4 Years',
        totalExperienceYears: 4,
        skills: ['CNC Programming', 'AutoCAD'],
      },
    });
    testCandidateId = candidate.id;

    // Create a new application
    const app = await prisma.jobApplication.create({
      data: {
        companyId,
        candidateId: testCandidateId,
        jobOpeningId: testJobId,
        stage: 'new',
        callStatus: 'pending',
      },
    });
    testApplicationId = app.id;

    assert.ok(testJobId);
    assert.ok(testCandidateId);
    assert.ok(testApplicationId);
  });

  it('2. Illegal stage jump is rejected (new -> selected throws error)', async () => {
    await assert.rejects(
      async () => {
        await RecruitmentService.updateApplicationStage(companyId, testUserId, testApplicationId, {
          stage: 'selected',
        });
      },
      (err: any) => {
        assert.ok(err.message.includes('Invalid stage transition'));
        return true;
      }
    );
  });

  it('3. Valid transition to shortlisted succeeds', async () => {
    const updated = await RecruitmentService.updateApplicationStage(
      companyId,
      testUserId,
      testApplicationId,
      { stage: 'shortlisted' }
    );
    assert.strictEqual(updated.stage, 'shortlisted');
    assert.strictEqual(updated.canScheduleInterview, false); // callStatus is still 'pending'
  });

  it('4. Scheduling interview is blocked before candidate is called', async () => {
    await assert.rejects(
      async () => {
        await RecruitmentService.updateApplicationStage(companyId, testUserId, testApplicationId, {
          stage: 'interview_scheduled',
        });
      },
      (err: any) => {
        assert.ok(err.message.includes('call status must be "called" before scheduling an interview'));
        return true;
      }
    );
  });

  it('5. Updating call status to called enables interview scheduling', async () => {
    const calledApp = await RecruitmentService.updateApplicationCallStatus(
      companyId,
      testUserId,
      testApplicationId,
      {
        callStatus: 'called',
        notes: 'Candidate confirmed interest and ready for interview.',
      }
    );
    assert.strictEqual(calledApp.callStatus, 'called');
    assert.strictEqual(calledApp.canScheduleInterview, true);
    assert.ok(calledApp.calledAt);
  });

  it('6. Now interview_scheduled transition succeeds', async () => {
    const scheduledApp = await RecruitmentService.updateApplicationStage(
      companyId,
      testUserId,
      testApplicationId,
      { stage: 'interview_scheduled' }
    );
    assert.strictEqual(scheduledApp.stage, 'interview_scheduled');
  });

  it('7. Rejection without reason is blocked', async () => {
    await assert.rejects(
      async () => {
        await RecruitmentService.updateApplicationStage(companyId, testUserId, testApplicationId, {
          stage: 'rejected',
          rejectionReason: '',
        });
      },
      (err: any) => {
        assert.ok(err.message.includes('rejection reason is required'));
        return true;
      }
    );
  });

  it('8. Rejection with reason succeeds and records activity', async () => {
    const rejectedApp = await RecruitmentService.updateApplicationStage(
      companyId,
      testUserId,
      testApplicationId,
      {
        stage: 'rejected',
        rejectionReason: 'Expected CTC exceeds approved budget',
      }
    );
    assert.strictEqual(rejectedApp.stage, 'rejected');

    // Check activities
    const activities = await RecruitmentService.getCandidateActivities(companyId, testCandidateId);
    assert.ok(activities.activities.length >= 3);
    const rejectionAct = activities.activities.find((a) => a.type === 'REJECTED');
    assert.ok(rejectionAct);
    assert.ok(rejectionAct.note?.includes('Expected CTC exceeds approved budget'));
  });

  it('9. Cleanup test data', async () => {
    await prisma.candidateActivity.deleteMany({
      where: { candidateId: testCandidateId },
    });
    await prisma.jobApplication.deleteMany({
      where: { id: testApplicationId },
    });
    await prisma.candidate.deleteMany({
      where: { id: testCandidateId },
    });
    await prisma.jobOpening.deleteMany({
      where: { id: testJobId },
    });
  });
});
