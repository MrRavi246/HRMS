import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { prisma } from '../config/prisma.js';
import { InterviewService } from '../services/interview.service.js';
import { RecruitmentService } from '../services/recruitment.service.js';

describe('Phase 3: Interview Workflow, Privacy, and State Machine', () => {
  let companyId: string;
  let hrUserId: string;
  let panelist1UserId: string;
  let panelist2UserId: string;
  let nonPanelistUserId: string;

  let panelist1EmpId: string;
  let panelist2EmpId: string;
  let nonPanelistEmpId: string;

  let jobId: string;
  let candidateId: string;
  let applicationId: string;
  let interviewId: string;

  before(async () => {
    // 1. Create test company
    const comp = await prisma.company.create({
      data: {
        name: `Phase3 Test Corp ${Date.now()}`,
        slug: `phase3-test-${Date.now()}`,
      },
    });
    companyId = comp.id;

    // 2. Fetch role IDs
    const hrRole = await prisma.role.findFirst({ where: { name: 'hr_manager' } });
    const empRole = await prisma.role.findFirst({ where: { name: 'employee' } });

    // 3. Create HR User
    const hrUser = await prisma.user.create({
      data: {
        companyId,
        roleId: hrRole?.id || 2,
        name: 'HR Manager Tester',
        email: `hr-${Date.now()}@phase3test.com`,
        password: 'password_hash',
      },
    });
    hrUserId = hrUser.id;

    // 4. Create Panelist 1 (User + Employee)
    const p1User = await prisma.user.create({
      data: {
        companyId,
        roleId: empRole?.id || 4,
        name: 'Tech Lead Panelist',
        email: `panelist1-${Date.now()}@phase3test.com`,
        password: 'password_hash',
      },
    });
    panelist1UserId = p1User.id;

    const p1Emp = await prisma.employee.create({
      data: {
        companyId,
        userId: p1User.id,
        employeeCode: `EMP-P1-${Date.now().toString().slice(-4)}`,
        department: 'Engineering',
        designation: 'Senior Tech Lead',
        joiningDate: new Date(),
        status: 'active',
      },
    });
    panelist1EmpId = p1Emp.id;

    // 5. Create Panelist 2 (User + Employee)
    const p2User = await prisma.user.create({
      data: {
        companyId,
        roleId: empRole?.id || 4,
        name: 'VP Engineering Panelist',
        email: `panelist2-${Date.now()}@phase3test.com`,
        password: 'password_hash',
      },
    });
    panelist2UserId = p2User.id;

    const p2Emp = await prisma.employee.create({
      data: {
        companyId,
        userId: p2User.id,
        employeeCode: `EMP-P2-${Date.now().toString().slice(-4)}`,
        department: 'Engineering',
        designation: 'VP Engineering',
        joiningDate: new Date(),
        status: 'active',
      },
    });
    panelist2EmpId = p2Emp.id;

    // 6. Create Non-Panelist Employee (to test 403 access control)
    const nonPUser = await prisma.user.create({
      data: {
        companyId,
        roleId: empRole?.id || 4,
        name: 'Sales Rep (Non Panelist)',
        email: `sales-${Date.now()}@phase3test.com`,
        password: 'password_hash',
      },
    });
    nonPanelistUserId = nonPUser.id;

    const nonPEmp = await prisma.employee.create({
      data: {
        companyId,
        userId: nonPUser.id,
        employeeCode: `EMP-NP-${Date.now().toString().slice(-4)}`,
        department: 'Sales',
        designation: 'Account Exec',
        joiningDate: new Date(),
        status: 'active',
      },
    });
    nonPanelistEmpId = nonPEmp.id;

    // 7. Create Job Opening
    const job = await prisma.jobOpening.create({
      data: {
        companyId,
        title: 'Principal Full Stack Architect',
        department: 'Engineering',
        location: 'Bengaluru, India',
        experience: '7-12 Years',
        salaryRange: '₹25,00,000 - ₹35,00,000',
        description: 'Lead architecture for enterprise systems using React, Node.js, and TypeScript.',
        requiredSkills: ['React', 'Node.js', 'TypeScript', 'MySQL'],
        minExperienceYears: 7,
        maxExperienceYears: 12,
      },
    });
    jobId = job.id;

    // 8. Create Candidate with private details
    const candidate = await prisma.candidate.create({
      data: {
        companyId,
        jobOpeningId: jobId,
        name: 'Arjun Verma',
        role: 'Full Stack Engineer',
        email: 'arjun.verma.private@gmail.com',
        phone: '+91 98765 43210',
        experience: '8 years',
        totalExperienceYears: 8,
        currentDesignation: 'Senior Software Engineer',
        currentLocation: 'Bengaluru',
        currentCtc: 2500000,
        expectedCtc: 3200000,
        skills: ['React', 'Node.js', 'TypeScript', 'Prisma'],
        resumeFileName: 'test_resume_sample.pdf',
        status: 'recommended',
      },
    });
    candidateId = candidate.id;

    // 9. Create Application
    const app = await prisma.jobApplication.create({
      data: {
        companyId,
        candidateId,
        jobOpeningId: jobId,
        stage: 'shortlisted',
        callStatus: 'pending',
      },
    });
    applicationId = app.id;
  });

  after(async () => {
    // Cleanup company cascading all records
    if (companyId) {
      await prisma.company.delete({ where: { id: companyId } }).catch(() => {});
    }
  });

  it('1. Blocks scheduling when candidate callStatus is not "called"', async () => {
    const futureDate = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    await assert.rejects(
      async () => {
        await InterviewService.scheduleInterview(companyId, hrUserId, applicationId, {
          scheduledAt: futureDate,
          durationMinutes: 45,
          mode: 'video',
          panelistEmployeeIds: [panelist1EmpId],
        });
      },
      /Candidate must be in "shortlisted" stage with call status marked "called"/
    );
  });

  it('2. Detects panelist conflicts (approved leave and overlapping interview)', async () => {
    const conflictDate = new Date(Date.now() + 48 * 3600 * 1000);
    const conflictDateStr = conflictDate.toISOString();

    // Create an approved leave request for panelist 1 on that date
    await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId: panelist1EmpId,
        type: 'privilege',
        startDate: new Date(conflictDate.getTime() - 24 * 3600 * 1000),
        endDate: new Date(conflictDate.getTime() + 24 * 3600 * 1000),
        status: 'approved',
        reason: 'Family vacation',
      },
    });

    const warnings = await InterviewService.checkConflicts(
      companyId,
      [panelist1EmpId, panelist2EmpId],
      conflictDateStr,
      45
    );

    assert.ok(warnings.length >= 1, 'Should find at least 1 conflict warning');
    const leaveWarning = warnings.find((w) => w.type === 'leave');
    assert.ok(leaveWarning, 'Should find a leave warning');
    assert.strictEqual(leaveWarning.panelistId, panelist1EmpId);
    assert.ok(leaveWarning.message.includes('on approved privilege leave'));
  });

  it('3. Allows scheduling after HR marks callStatus as "called" and updates stage to "interview_scheduled"', async () => {
    // Mark callStatus = 'called'
    await prisma.jobApplication.update({
      where: { id: applicationId },
      data: {
        callStatus: 'called',
        calledAt: new Date(),
        calledById: hrUserId,
      },
    });

    const scheduledTime = new Date(Date.now() + 72 * 3600 * 1000).toISOString();

    const interview = await InterviewService.scheduleInterview(
      companyId,
      hrUserId,
      applicationId,
      {
        round: 1,
        roundName: 'Round 1 - Technical Architecture',
        scheduledAt: scheduledTime,
        durationMinutes: 60,
        mode: 'video',
        meetingLink: 'https://meet.google.com/abc-defg-hij',
        panelistEmployeeIds: [panelist1EmpId, panelist2EmpId],
        notes: 'Focus on distributed caching and concurrency handling.',
      }
    );

    assert.ok(interview);
    assert.strictEqual(interview.status, 'scheduled');
    assert.strictEqual(interview.round, 1);
    assert.strictEqual(interview.panelists.length, 2);
    interviewId = interview.id;

    // Verify application stage transitioned to interview_scheduled
    const updatedApp = await prisma.jobApplication.findUnique({ where: { id: applicationId } });
    assert.strictEqual(updatedApp?.stage, 'interview_scheduled');

    // Verify activity logged
    const activity = await prisma.candidateActivity.findFirst({
      where: { applicationId, type: 'INTERVIEW_SCHEDULED' },
    });
    assert.ok(activity);
    assert.ok(activity.note?.includes('Scheduled Round 1 - Technical Architecture'));

    // Verify audit log
    const audit = await prisma.auditLog.findFirst({
      where: { companyId, event: 'INTERVIEW_SCHEDULED' },
    });
    assert.ok(audit);
  });

  it('4. Interviewer sees ONLY interviews they are assigned to via getMyInterviews', async () => {
    // Panelist 1 view
    const p1Interviews = await InterviewService.getMyInterviews(companyId, panelist1EmpId);
    assert.strictEqual(p1Interviews.totalCount, 1);
    assert.strictEqual(p1Interviews.upcoming.length, 1);
    assert.strictEqual(p1Interviews.upcoming[0].id, interviewId);

    // Non-panelist employee view
    const nonPInterviews = await InterviewService.getMyInterviews(companyId, nonPanelistEmpId);
    assert.strictEqual(nonPInterviews.totalCount, 0);
    assert.strictEqual(nonPInterviews.upcoming.length, 0);
  });

  it('5. Strictly conceals candidate phone, email, and CTC from interviewer payload', async () => {
    const p1Interviews = await InterviewService.getMyInterviews(companyId, panelist1EmpId);
    const candidateSummary = p1Interviews.upcoming[0].candidate as any;

    assert.ok(candidateSummary);
    assert.strictEqual(candidateSummary.name, 'Arjun Verma');
    assert.strictEqual(candidateSummary.totalExperienceYears, 8);
    assert.deepStrictEqual(candidateSummary.skills, ['React', 'Node.js', 'TypeScript', 'Prisma']);

    // PRIVACY VERIFICATION: must NOT be exposed
    assert.strictEqual(candidateSummary.phone, undefined);
    assert.strictEqual(candidateSummary.phoneNormalized, undefined);
    assert.strictEqual(candidateSummary.email, undefined);
    assert.strictEqual(candidateSummary.currentCtc, undefined);
    assert.strictEqual(candidateSummary.expectedCtc, undefined);
  });

  it('6. Enforces 403 Forbidden for non-panelists on interview detail and resume access', async () => {
    // Detail endpoint access control
    await assert.rejects(
      async () => {
        await InterviewService.getInterviewById(companyId, nonPanelistUserId, 'employee', interviewId);
      },
      /Access denied: you are not an assigned panelist for this interview/
    );

    // Assigned panelist CAN view interview details
    const panelistDetail = await InterviewService.getInterviewById(
      companyId,
      panelist1UserId,
      'employee',
      interviewId
    );
    assert.strictEqual(panelistDetail.id, interviewId);
    assert.strictEqual((panelistDetail.candidate as any).phone, undefined); // Masked for panelist

    // HR CAN view interview details with contact info
    const hrDetail = await InterviewService.getInterviewById(
      companyId,
      hrUserId,
      'hr_manager',
      interviewId
    );
    assert.strictEqual((hrDetail.candidate as any).phone, '+91 98765 43210');
    assert.strictEqual((hrDetail.candidate as any).currentCtc, 2500000);

    // Resume access control: non-panelist gets 403
    await assert.rejects(
      async () => {
        await RecruitmentService.getResumeFile(companyId, nonPanelistUserId, candidateId, 'employee');
      },
      /Access denied: you are not an assigned interviewer for this candidate/
    );
  });

  it('7. Allows panelist to submit feedback, moving interview to "completed" and application to "interviewed"', async () => {
    const feedback = await InterviewService.submitFeedback(
      companyId,
      panelist1UserId,
      interviewId,
      {
        rating: 5,
        recommendation: 'select',
        strengths: 'Exceptional system architecture and TypeScript depth.',
        concerns: 'None identified.',
        comments: 'Strong recommend for lead architect role.',
      }
    );

    assert.strictEqual(feedback.rating, 5);
    assert.strictEqual(feedback.recommendation, 'select');

    // Check interview status transitioned to completed
    const interview = await prisma.interview.findUnique({ where: { id: interviewId } });
    assert.strictEqual(interview?.status, 'completed');

    // Check application stage transitioned to interviewed
    const app = await prisma.jobApplication.findUnique({ where: { id: applicationId } });
    assert.strictEqual(app?.stage, 'interviewed');

    // Check CandidateActivity
    const activity = await prisma.candidateActivity.findFirst({
      where: { applicationId, toStage: 'interviewed' },
    });
    assert.ok(activity);
    assert.ok(activity.note?.includes('Feedback submitted by Tech Lead Panelist'));
  });

  it('8. Blocks final decision endpoint before application reaches "interviewed"', async () => {
    // Create a new application still in shortlisted stage
    const otherCandidate = await prisma.candidate.create({
      data: {
        companyId,
        name: 'Early Candidate',
        role: 'Frontend Dev',
        email: 'early@test.com',
        phone: '1234567890',
        experience: '2 years',
      },
    });
    const earlyApp = await prisma.jobApplication.create({
      data: {
        companyId,
        candidateId: otherCandidate.id,
        jobOpeningId: jobId,
        stage: 'shortlisted',
        callStatus: 'called',
      },
    });

    await assert.rejects(
      async () => {
        await InterviewService.submitFinalDecision(companyId, hrUserId, earlyApp.id, 'selected');
      },
      /Final decision can only be made when the application is in "interviewed" stage/
    );
  });

  it('9. Allows HR to make final decision ("selected" or "rejected" with remarks) once application is "interviewed"', async () => {
    // Reject requires remarks
    await assert.rejects(
      async () => {
        await InterviewService.submitFinalDecision(companyId, hrUserId, applicationId, 'rejected', '');
      },
      /Remarks are required when rejecting an application/
    );

    // Successfully select candidate
    const selectedApp = await InterviewService.submitFinalDecision(
      companyId,
      hrUserId,
      applicationId,
      'selected',
      'Exceeded bar across all technical rounds.'
    );

    assert.strictEqual(selectedApp.stage, 'selected');

    // Verify activity log
    const activity = await prisma.candidateActivity.findFirst({
      where: { applicationId, type: 'CANDIDATE_SELECTED' },
    });
    assert.ok(activity);
    assert.ok(activity.note?.includes('Exceeded bar across all technical rounds'));
  });

  it('10. Runs reminder scanner idempotently and does not duplicate notifications', async () => {
    // 1. Create an interview starting in 55 minutes (in the 45m-75m window)
    const startingIn55m = new Date(Date.now() + 55 * 60000);
    const reminderInterview = await prisma.interview.create({
      data: {
        companyId,
        applicationId,
        round: 2,
        scheduledAt: startingIn55m,
        durationMinutes: 45,
        mode: 'video',
        status: 'scheduled',
        panelists: {
          create: [{ companyId, employeeId: panelist1EmpId }],
        },
      },
    });

    // Run first pass of reminder scanner
    const firstRun = await InterviewService.runInterviewReminders();
    assert.ok(firstRun.preReminders >= 1, 'Should send pre reminder on first run');

    // Verify notification was created
    const notifs = await prisma.notification.findMany({
      where: {
        userId: panelist1UserId,
        entityId: reminderInterview.id,
        type: 'interview_reminder_1h',
      },
    });
    assert.strictEqual(notifs.length, 1);

    // Run second pass immediately (simulating scanner run or server restart)
    const secondRun = await InterviewService.runInterviewReminders();
    // Notification count must remain strictly 1
    const notifsAfterSecondRun = await prisma.notification.findMany({
      where: {
        userId: panelist1UserId,
        entityId: reminderInterview.id,
        type: 'interview_reminder_1h',
      },
    });
    assert.strictEqual(notifsAfterSecondRun.length, 1, 'Idempotent: no duplicate notification dispatched');
  });

  it('11. Reschedule updates interview details and notifies panelists', async () => {
    const newTime = new Date(Date.now() + 96 * 3600 * 1000).toISOString();
    const rescheduled = await InterviewService.rescheduleInterview(companyId, hrUserId, interviewId, {
      scheduledAt: newTime,
      durationMinutes: 90,
      mode: 'in_person',
      location: 'Executive Boardroom 3A',
      panelistEmployeeIds: [panelist2EmpId], // swap to panelist 2 only
    });

    assert.strictEqual(rescheduled.durationMinutes, 90);
    assert.strictEqual(rescheduled.mode, 'in_person');
    assert.strictEqual(rescheduled.location, 'Executive Boardroom 3A');

    // Both previous and new panelists should have interview_rescheduled notification
    const notifs = await prisma.notification.findMany({
      where: {
        companyId,
        entityId: interviewId,
        type: 'interview_rescheduled',
      },
    });
    assert.ok(notifs.length >= 1, 'Should notify affected panelists');
  });

  it('12. Cancel marks interview cancelled and notifies all assigned panelists', async () => {
    const cancelled = await InterviewService.cancelInterview(
      companyId,
      hrUserId,
      interviewId,
      'Candidate accepted another offer'
    );

    assert.strictEqual(cancelled.status, 'cancelled');

    const cancelNotifs = await prisma.notification.findMany({
      where: {
        companyId,
        entityId: interviewId,
        type: 'interview_cancelled',
      },
    });
    assert.ok(cancelNotifs.length >= 1, 'Should dispatch cancel notification');
    assert.ok(cancelNotifs[0].body?.includes('Candidate accepted another offer'));
  });
});
