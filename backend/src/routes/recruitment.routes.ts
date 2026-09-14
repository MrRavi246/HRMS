import { Router } from 'express';
import { RecruitmentController } from '../controllers/recruitment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/jobs', RecruitmentController.getJobs);
router.post('/jobs', RecruitmentController.createJob);
router.get('/candidates', RecruitmentController.getCandidates);
router.post('/candidates', RecruitmentController.createCandidate);
router.patch('/candidates/:id/status', RecruitmentController.updateCandidateStatus);

export default router;
