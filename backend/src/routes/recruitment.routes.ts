import { Router } from 'express';
import { RecruitmentController } from '../controllers/recruitment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { resumeUploadMiddleware } from '../middleware/resumeUpload.middleware.js';

const router = Router();

// All recruitment routes require active authentication
router.use(authenticate);

// Job Openings
router.get('/jobs', RecruitmentController.getJobs);
router.post('/jobs', authorize(['super_admin', 'hr_manager']), RecruitmentController.createJob);
router.put('/jobs/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateJob);
router.patch('/jobs/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateJob);

// Candidates
router.get('/candidates', RecruitmentController.getCandidates);
router.post('/candidates', authorize(['super_admin', 'hr_manager']), RecruitmentController.createCandidate);
router.put('/candidates/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidate);
router.patch('/candidates/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidate);
router.patch('/candidates/:id/status', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidateStatus);
router.patch('/candidates/:id/archive', authorize(['super_admin', 'hr_manager']), RecruitmentController.archiveCandidate);
router.delete('/candidates/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.archiveCandidate);
router.get('/candidates/:id/activities', authorize(['super_admin', 'hr_manager']), RecruitmentController.getCandidateActivities);

// Job Matching Engine & Pipeline State Machine (Phase 2)
router.get('/jobs/:id/matches', authorize(['super_admin', 'hr_manager']), RecruitmentController.getJobMatches);
router.post('/jobs/:id/shortlist', authorize(['super_admin', 'hr_manager']), RecruitmentController.shortlistCandidates);
router.get('/jobs/:id/applications', authorize(['super_admin', 'hr_manager']), RecruitmentController.getJobApplications);
router.patch('/applications/:id/call', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateApplicationCall);
router.patch('/applications/:id/stage', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateApplicationStage);

// Secure Resume Streaming (HR or assigned panelist)
router.get('/candidates/:id/resume', RecruitmentController.streamResume);

// Interviews & Scheduling (Phase 3)
router.post('/interviews/check-conflicts', authorize(['super_admin', 'hr_manager']), RecruitmentController.checkInterviewConflicts);
router.post('/applications/:id/interviews', authorize(['super_admin', 'hr_manager']), RecruitmentController.scheduleInterview);
router.patch('/interviews/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.rescheduleInterview);
router.post('/interviews/:id/cancel', authorize(['super_admin', 'hr_manager']), RecruitmentController.cancelInterview);
router.get('/interviews', authorize(['super_admin', 'hr_manager']), RecruitmentController.getInterviews);
router.get('/interviews/mine', RecruitmentController.getMyInterviews);
router.get('/interviews/:id', RecruitmentController.getInterviewById);
router.post('/interviews/:id/feedback', RecruitmentController.submitInterviewFeedback);
router.post('/applications/:id/decision', authorize(['super_admin', 'hr_manager']), RecruitmentController.submitApplicationDecision);
router.post('/applications/:id/offer-decision', authorize(['super_admin', 'hr_manager']), RecruitmentController.recordOfferDecision);
router.post('/applications/:id/complete-hiring', authorize(['super_admin', 'hr_manager']), RecruitmentController.completeHiring);

// Bulk Resume Upload & Automatic Detail Extraction
router.post(
  '/resumes/bulk-upload',
  authorize(['super_admin', 'hr_manager']),
  resumeUploadMiddleware.array('files', 30),
  RecruitmentController.bulkUploadResumes
);

export default router;
