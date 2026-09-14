import { Request, Response } from 'express';
import { RecruitmentService } from '../services/recruitment.service.js';
import { sendSuccess, sendError } from '../utils/response.js';

export class RecruitmentController {
  static async getJobs(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const jobs = await RecruitmentService.getJobOpenings(companyId);
      return sendSuccess(res, jobs, 'Job openings retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch job openings', 500, error.message);
    }
  }

  static async createJob(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const job = await RecruitmentService.createJobOpening(companyId, req.body);
      return sendSuccess(res, job, 'Job opening created successfully', 201);
    } catch (error: any) {
      return sendError(res, 'Failed to create job opening', 500, error.message);
    }
  }

  static async getCandidates(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const jobOpeningId = req.query.jobOpeningId as string;
      const status = req.query.status as string;

      const candidates = await RecruitmentService.getCandidates(companyId, { jobOpeningId, status });
      return sendSuccess(res, candidates, 'Candidates retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch candidates', 500, error.message);
    }
  }

  static async createCandidate(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const candidate = await RecruitmentService.createCandidate(companyId, req.body);
      return sendSuccess(res, candidate, 'Candidate profile added successfully', 201);
    } catch (error: any) {
      return sendError(res, 'Failed to create candidate profile', 500, error.message);
    }
  }

  static async updateCandidateStatus(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status } = req.body;

      const updated = await RecruitmentService.updateCandidateStatus(companyId, candidateId, status);
      return sendSuccess(res, updated, `Candidate status updated to ${status}`);
    } catch (error: any) {
      return sendError(res, 'Failed to update candidate status', 500, error.message);
    }
  }
}
