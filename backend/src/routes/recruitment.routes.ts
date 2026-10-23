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

// Candidates
router.get('/candidates', RecruitmentController.getCandidates);
router.post('/candidates', authorize(['super_admin', 'hr_manager']), RecruitmentController.createCandidate);
router.put('/candidates/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidate);
router.patch('/candidates/:id/status', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidateStatus);
router.patch('/candidates/:id/archive', authorize(['super_admin', 'hr_manager']), RecruitmentController.archiveCandidate);
router.delete('/candidates/:id', authorize(['super_admin', 'hr_manager']), RecruitmentController.archiveCandidate);

// Secure Resume Streaming (HR only in Phase 1)
router.get('/candidates/:id/resume', authorize(['super_admin', 'hr_manager']), RecruitmentController.streamResume);

// Bulk Resume Upload & Automatic Detail Extraction
router.post(
  '/resumes/bulk-upload',
  authorize(['super_admin', 'hr_manager']),
  resumeUploadMiddleware.array('files', 30),
  RecruitmentController.bulkUploadResumes
);

export default router;
