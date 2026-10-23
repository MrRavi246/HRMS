import fs from 'fs';
import { RecruitmentService } from '../services/recruitment.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class RecruitmentController {
    static async getJobs(req, res) {
        try {
            const companyId = req.user.companyId;
            const jobs = await RecruitmentService.getJobOpenings(companyId);
            return sendSuccess(res, jobs, 'Job openings retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch job openings', 500, error.message);
        }
    }
    static async createJob(req, res) {
        try {
            const companyId = req.user.companyId;
            const job = await RecruitmentService.createJobOpening(companyId, req.body);
            return sendSuccess(res, job, 'Job opening created successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create job opening', 500, error.message);
        }
    }
    static async getCandidates(req, res) {
        try {
            const companyId = req.user.companyId;
            const { search, skill, minExp, maxExp, location, parseStatus, needsReview, jobOpeningId, status, includeArchived, page, limit, } = req.query;
            const result = await RecruitmentService.getCandidates(companyId, {
                search: search,
                skill: skill,
                minExp: minExp,
                maxExp: maxExp,
                location: location,
                parseStatus: parseStatus,
                needsReview: needsReview,
                jobOpeningId: jobOpeningId,
                status: status,
                includeArchived: includeArchived,
                page: page,
                limit: limit,
            });
            return sendSuccess(res, result, 'Candidates retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch candidates', 500, error.message);
        }
    }
    static async createCandidate(req, res) {
        try {
            const companyId = req.user.companyId;
            const candidate = await RecruitmentService.createCandidate(companyId, req.body);
            return sendSuccess(res, candidate, 'Candidate profile added successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create candidate profile', 500, error.message);
        }
    }
    static async updateCandidate(req, res) {
        try {
            const companyId = req.user.companyId;
            const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await RecruitmentService.updateCandidate(companyId, candidateId, req.body);
            return sendSuccess(res, updated, 'Candidate details updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update candidate details', 500, error.message);
        }
    }
    static async updateCandidateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            const updated = await RecruitmentService.updateCandidateStatus(companyId, candidateId, status);
            return sendSuccess(res, updated, `Candidate status updated to ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update candidate status', 500, error.message);
        }
    }
    static async archiveCandidate(req, res) {
        try {
            const companyId = req.user.companyId;
            const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const isArchived = req.body.isArchived !== false;
            const updated = await RecruitmentService.setCandidateArchived(companyId, candidateId, isArchived);
            return sendSuccess(res, updated, `Candidate successfully ${isArchived ? 'archived' : 'unarchived'}`);
        }
        catch (error) {
            return sendError(res, 'Failed to archive candidate', 500, error.message);
        }
    }
    static async bulkUploadResumes(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const files = (req.files || []);
            if (!files || files.length === 0) {
                return sendError(res, 'No resume files were provided for upload', 400);
            }
            const { jobOpeningId, onDuplicate } = req.body;
            const uploadResult = await RecruitmentService.bulkUploadResumes(companyId, userId, files, {
                jobOpeningId: jobOpeningId || undefined,
                onDuplicate: onDuplicate === 'update' ? 'update' : 'skip',
            });
            return sendSuccess(res, uploadResult, 'Resumes processed successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to bulk upload resumes', 500, error.message);
        }
    }
    static async streamResume(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { filePath, mimeType, downloadName } = await RecruitmentService.getResumeFile(companyId, userId, candidateId);
            res.setHeader('Content-Type', mimeType);
            res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
            const stream = fs.createReadStream(filePath);
            stream.pipe(res);
        }
        catch (error) {
            const status = error.message.includes('not found') ? 404 : 500;
            return sendError(res, error.message || 'Failed to stream resume file', status);
        }
    }
}
