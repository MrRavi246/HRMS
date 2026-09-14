import { Router } from 'express';
import { RecruitmentController } from '../controllers/recruitment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/jobs', RecruitmentController.getJobs);
router.post('/jobs', authorize(['super_admin', 'hr_manager']), RecruitmentController.createJob);
router.get('/candidates', RecruitmentController.getCandidates);
router.post('/candidates', authorize(['super_admin', 'hr_manager']), RecruitmentController.createCandidate);
router.patch('/candidates/:id/status', authorize(['super_admin', 'hr_manager']), RecruitmentController.updateCandidateStatus);

export default router;
