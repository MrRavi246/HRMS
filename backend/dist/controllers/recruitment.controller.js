import fs from 'fs';
import { RecruitmentService } from '../services/recruitment.service.js';
import { JobMatchingService } from '../services/jobMatching.service.js';
import { InterviewService } from '../services/interview.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { jobOpeningSchema, shortlistCandidatesSchema, updateCallStatusSchema, updateStageSchema, } from '../validators/recruitment.validator.js';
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
            const parsed = jobOpeningSchema.safeParse(req.body);
            if (!parsed.success) {
                return sendError(res, parsed.error.issues[0]?.message || 'Invalid job details', 400);
            }
            const job = await RecruitmentService.createJobOpening(companyId, parsed.data);
            return sendSuccess(res, job, 'Job opening created successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create job opening', 500, error.message);
        }
    }
    static async updateJob(req, res) {
        try {
            const companyId = req.user.companyId;
            const jobId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const job = await RecruitmentService.updateJobOpening(companyId, jobId, req.body);
            return sendSuccess(res, job, 'Job opening updated successfully');
        }
        catch (error) {
            const statusCode = error.message.includes('not found') ? 404 : 400;
            return sendError(res, error.message || 'Failed to update job opening', statusCode);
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
            const userRole = req.user.role;
            const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { filePath, mimeType, downloadName } = await RecruitmentService.getResumeFile(companyId, userId, candidateId, userRole);
            res.setHeader('Content-Type', mimeType);
            res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
            const stream = fs.createReadStream(filePath);
            stream.pipe(res);
        }
        catch (error) {
            const status = error.statusCode ||
                (error.message.includes('not found')
                    ? 404
                    : error.message.includes('Access denied')
                        ? 403
                        : 500);
            return sendError(res, error.message || 'Failed to stream resume file', status);
        }
    }
    static async getJobMatches(req, res) {
        try {
            const companyId = req.user.companyId;
            const jobId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { minScore, limit, page, includeApplied, location, minExp, maxExp, } = req.query;
            const result = await JobMatchingService.getJobMatches({
                jobId,
                companyId,
                minScore: minScore ? Number(minScore) : 0,
                limit: limit ? Number(limit) : 50,
                page: page ? Number(page) : 1,
                includeApplied: includeApplied !== 'false',
                location: location,
                minExp: minExp !== undefined && minExp !== '' ? Number(minExp) : undefined,
                maxExp: maxExp !== undefined && maxExp !== '' ? Number(maxExp) : undefined,
            });
            return sendSuccess(res, result, 'Candidate matches calculated successfully');
        }
        catch (error) {
            const status = error.message.includes('not found') ? 404 : 500;
            return sendError(res, error.message || 'Failed to calculate job matches', status);
        }
    }
    static async shortlistCandidates(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const jobId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const parsed = shortlistCandidatesSchema.safeParse(req.body);
            if (!parsed.success) {
                return sendError(res, parsed.error.issues[0]?.message || 'Invalid candidate IDs list', 400);
            }
            const result = await RecruitmentService.shortlistCandidates(companyId, userId, jobId, parsed.data.candidateIds);
            return sendSuccess(res, result, `Successfully shortlisted ${result.shortlistedCount} candidate(s)`);
        }
        catch (error) {
            const status = error.message.includes('not found') ? 404 : 400;
            return sendError(res, error.message || 'Failed to shortlist candidates', status);
        }
    }
    static async updateApplicationCall(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const applicationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const parsed = updateCallStatusSchema.safeParse(req.body);
            if (!parsed.success) {
                return sendError(res, parsed.error.issues[0]?.message || 'Invalid call status data', 400);
            }
            const result = await RecruitmentService.updateApplicationCallStatus(companyId, userId, applicationId, parsed.data);
            return sendSuccess(res, result, `Call status updated to ${parsed.data.callStatus}`);
        }
        catch (error) {
            const status = error.message.includes('not found') ? 404 : 400;
            return sendError(res, error.message || 'Failed to update application call status', status);
        }
    }
    static async updateApplicationStage(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const applicationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const parsed = updateStageSchema.safeParse(req.body);
            if (!parsed.success) {
                return sendError(res, parsed.error.issues[0]?.message || 'Invalid stage transition data', 400);
            }
            const result = await RecruitmentService.updateApplicationStage(companyId, userId, applicationId, parsed.data);
            return sendSuccess(res, result, `Application stage successfully updated to ${parsed.data.stage}`);
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to update application stage', isNotFound ? 404 : 400);
        }
    }
    static async getJobApplications(req, res) {
        try {
            const companyId = req.user.companyId;
            const jobId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { stage, callStatus } = req.query;
            const result = await RecruitmentService.getJobApplications(companyId, jobId, {
                stage: stage,
                callStatus: callStatus,
            });
            return sendSuccess(res, result, 'Job applications retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to retrieve job applications', 500);
        }
    }
    static async getCandidateActivities(req, res) {
        try {
            const companyId = req.user.companyId;
            const candidateId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const result = await RecruitmentService.getCandidateActivities(companyId, candidateId);
            return sendSuccess(res, result, 'Candidate activity timeline retrieved successfully');
        }
        catch (error) {
            const status = error.message.includes('not found') ? 404 : 500;
            return sendError(res, error.message || 'Failed to retrieve candidate activities', status);
        }
    }
    // ==================== Phase 3: Interviews & Decisions ====================
    static async checkInterviewConflicts(req, res) {
        try {
            const companyId = req.user.companyId;
            const { panelistEmployeeIds, scheduledAt, durationMinutes, excludeInterviewId } = req.body;
            if (!scheduledAt) {
                return sendError(res, 'scheduledAt is required', 400);
            }
            const warnings = await InterviewService.checkConflicts(companyId, panelistEmployeeIds || [], scheduledAt, durationMinutes ? Number(durationMinutes) : 45, excludeInterviewId);
            return sendSuccess(res, { warnings, hasConflicts: warnings.length > 0 }, 'Interview conflicts checked successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to check interview conflicts', 400);
        }
    }
    static async scheduleInterview(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const applicationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const interview = await InterviewService.scheduleInterview(companyId, userId, applicationId, req.body);
            return sendSuccess(res, interview, 'Interview scheduled successfully', 201);
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to schedule interview', isNotFound ? 404 : 400);
        }
    }
    static async rescheduleInterview(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const interviewId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const interview = await InterviewService.rescheduleInterview(companyId, userId, interviewId, req.body);
            return sendSuccess(res, interview, 'Interview rescheduled successfully');
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to reschedule interview', isNotFound ? 404 : 400);
        }
    }
    static async cancelInterview(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const interviewId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { reason } = req.body;
            const interview = await InterviewService.cancelInterview(companyId, userId, interviewId, reason);
            return sendSuccess(res, interview, 'Interview cancelled successfully');
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to cancel interview', isNotFound ? 404 : 400);
        }
    }
    static async getInterviews(req, res) {
        try {
            const companyId = req.user.companyId;
            const { startDate, endDate, status, jobId, interviewerId } = req.query;
            const interviews = await InterviewService.getInterviews(companyId, {
                startDate: startDate,
                endDate: endDate,
                status: status,
                jobId: jobId,
                interviewerId: interviewerId,
            });
            return sendSuccess(res, interviews, 'Interviews retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to retrieve interviews', 500);
        }
    }
    static async getMyInterviews(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const employee = await InterviewService.getEmployeeForUser(companyId, userId);
            if (!employee) {
                return sendSuccess(res, { upcoming: [], past: [], pendingFeedbackCount: 0, totalCount: 0 }, 'No employee profile associated');
            }
            const data = await InterviewService.getMyInterviews(companyId, employee.id);
            return sendSuccess(res, data, 'Assigned interviews retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to retrieve assigned interviews', 500);
        }
    }
    static async getInterviewById(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const userRole = req.user.role;
            const interviewId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const interview = await InterviewService.getInterviewById(companyId, userId, userRole, interviewId);
            return sendSuccess(res, interview, 'Interview details retrieved successfully');
        }
        catch (error) {
            const status = error.statusCode ||
                (error.message.includes('not found')
                    ? 404
                    : error.message.includes('Access denied')
                        ? 403
                        : 500);
            return sendError(res, error.message || 'Failed to retrieve interview details', status);
        }
    }
    static async submitInterviewFeedback(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const interviewId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const feedback = await InterviewService.submitFeedback(companyId, userId, interviewId, req.body);
            return sendSuccess(res, feedback, 'Interview feedback submitted successfully');
        }
        catch (error) {
            const status = error.statusCode || (error.message.includes('not found') ? 404 : 400);
            return sendError(res, error.message || 'Failed to submit feedback', status);
        }
    }
    static async submitApplicationDecision(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const applicationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { decision, remarks } = req.body;
            const updated = await InterviewService.submitFinalDecision(companyId, userId, applicationId, decision, remarks);
            return sendSuccess(res, updated, `Decision "${decision}" recorded successfully`);
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to record decision', isNotFound ? 404 : 400);
        }
    }
    static async recordOfferDecision(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const applicationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { decision, reason } = req.body;
            if (!decision || (decision !== 'offer_accepted' && decision !== 'offer_declined')) {
                return sendError(res, 'Invalid decision. Must be "offer_accepted" or "offer_declined".', 400);
            }
            const updated = await RecruitmentService.recordOfferDecision(companyId, applicationId, decision, reason, userId);
            return sendSuccess(res, updated, `Candidate offer marked as ${decision.replace('_', ' ')}`);
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to record offer decision', isNotFound ? 404 : 400);
        }
    }
    static async completeHiring(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const applicationId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const meta = {
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            };
            const result = await RecruitmentService.completeHiring(companyId, applicationId, req.body, userId, meta);
            return sendSuccess(res, result, result.message, 201);
        }
        catch (error) {
            const isNotFound = error.message.includes('not found');
            return sendError(res, error.message || 'Failed to complete hiring', isNotFound ? 404 : 400);
        }
    }
}
