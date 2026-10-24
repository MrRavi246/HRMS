import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { ResumeParserService } from './resumeParser.service.js';
import { RESUME_STORAGE_DIR } from '../middleware/resumeUpload.middleware.js';
import { evaluateCandidateMatch } from './jobMatching.service.js';
import { SocketService } from './socket.service.js';
export class RecruitmentService {
    /**
     * Retrieves all job openings for the given company.
     */
    static async getJobOpenings(companyId) {
        const jobs = await prisma.jobOpening.findMany({
            where: { companyId },
            include: {
                _count: { select: { candidates: true, applications: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
        return jobs.map((j) => ({
            id: j.id,
            title: j.title,
            department: j.department,
            location: j.location,
            experience: j.experience,
            vacancies: j.vacancies,
            applicantsCount: j._count.applications || j._count.candidates || j.applicantsCount,
            status: j.status,
            salaryRange: j.salaryRange,
            requiredSkills: j.requiredSkills,
            preferredSkills: j.preferredSkills,
            minExperienceYears: j.minExperienceYears,
            maxExperienceYears: j.maxExperienceYears,
            educationRequired: j.educationRequired,
            description: j.description,
            createdAt: j.createdAt.toISOString(),
            updatedAt: j.updatedAt.toISOString(),
        }));
    }
    /**
     * Creates a new job opening.
     */
    static async createJobOpening(companyId, data) {
        if (data.minExperienceYears !== undefined &&
            data.minExperienceYears !== null &&
            data.maxExperienceYears !== undefined &&
            data.maxExperienceYears !== null &&
            Number(data.minExperienceYears) > Number(data.maxExperienceYears)) {
            throw new Error('Minimum experience years cannot exceed maximum experience years');
        }
        return await prisma.jobOpening.create({
            data: {
                companyId,
                title: data.title,
                department: data.department || 'PRODUCTION',
                location: data.location || 'Head Office',
                experience: data.experience || '2-5 Years',
                vacancies: Number(data.vacancies) || 1,
                salaryRange: data.salaryRange || '₹4,00,000 - ₹7,00,000 P.A.',
                status: data.status || 'active',
                requiredSkills: data.requiredSkills || null,
                preferredSkills: data.preferredSkills || null,
                minExperienceYears: data.minExperienceYears ? Number(data.minExperienceYears) : null,
                maxExperienceYears: data.maxExperienceYears ? Number(data.maxExperienceYears) : null,
                educationRequired: data.educationRequired || null,
                description: data.description || null,
            },
        });
    }
    /**
     * Updates an existing job opening.
     */
    static async updateJobOpening(companyId, jobId, data) {
        if (data.minExperienceYears !== undefined &&
            data.minExperienceYears !== null &&
            data.maxExperienceYears !== undefined &&
            data.maxExperienceYears !== null &&
            Number(data.minExperienceYears) > Number(data.maxExperienceYears)) {
            throw new Error('Minimum experience years cannot exceed maximum experience years');
        }
        const job = await prisma.jobOpening.findFirst({
            where: { id: jobId, companyId },
        });
        if (!job) {
            throw new Error('Job opening not found');
        }
        return await prisma.jobOpening.update({
            where: { id: jobId },
            data: {
                title: data.title !== undefined ? data.title : job.title,
                department: data.department !== undefined ? data.department : job.department,
                location: data.location !== undefined ? data.location : job.location,
                experience: data.experience !== undefined ? data.experience : job.experience,
                vacancies: data.vacancies !== undefined ? Number(data.vacancies) : job.vacancies,
                salaryRange: data.salaryRange !== undefined ? data.salaryRange : job.salaryRange,
                status: data.status !== undefined ? data.status : job.status,
                requiredSkills: data.requiredSkills !== undefined ? data.requiredSkills : job.requiredSkills,
                preferredSkills: data.preferredSkills !== undefined ? data.preferredSkills : job.preferredSkills,
                minExperienceYears: data.minExperienceYears !== undefined
                    ? data.minExperienceYears !== null
                        ? Number(data.minExperienceYears)
                        : null
                    : job.minExperienceYears,
                maxExperienceYears: data.maxExperienceYears !== undefined
                    ? data.maxExperienceYears !== null
                        ? Number(data.maxExperienceYears)
                        : null
                    : job.maxExperienceYears,
                educationRequired: data.educationRequired !== undefined ? data.educationRequired : job.educationRequired,
                description: data.description !== undefined ? data.description : job.description,
            },
        });
    }
    /**
     * Retrieves candidates with multi-faceted search, filters, pagination, and talent pool fields.
     */
    static async getCandidates(companyId, filters) {
        const where = { companyId };
        // Archived filter (default hide archived)
        const includeArchived = filters?.includeArchived === true || filters?.includeArchived === 'true';
        if (!includeArchived) {
            where.isArchived = false;
        }
        // Role / JobOpening filter
        if (filters?.jobOpeningId) {
            where.OR = [
                { jobOpeningId: filters.jobOpeningId },
                { applications: { some: { jobOpeningId: filters.jobOpeningId } } },
            ];
        }
        // Pipeline status filter
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        // Parse status filter
        if (filters?.parseStatus && filters.parseStatus !== 'all') {
            where.parseStatus = filters.parseStatus;
        }
        // Needs review filter
        if (filters?.needsReview !== undefined && filters.needsReview !== '') {
            where.needsReview = filters.needsReview === true || filters.needsReview === 'true';
        }
        // Location filter
        if (filters?.location && filters.location !== 'all') {
            where.currentLocation = { contains: filters.location };
        }
        // Experience filters
        if (filters?.minExp !== undefined && filters.minExp !== '') {
            const minExpNum = Number(filters.minExp);
            if (!isNaN(minExpNum)) {
                where.totalExperienceYears = { ...(where.totalExperienceYears || {}), gte: minExpNum };
            }
        }
        if (filters?.maxExp !== undefined && filters.maxExp !== '') {
            const maxExpNum = Number(filters.maxExp);
            if (!isNaN(maxExpNum)) {
                where.totalExperienceYears = { ...(where.totalExperienceYears || {}), lte: maxExpNum };
            }
        }
        // Free text search
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            const searchConditions = [
                { name: { contains: q } },
                { email: { contains: q } },
                { phone: { contains: q } },
                { phoneNormalized: { contains: q } },
                { role: { contains: q } },
                { currentDesignation: { contains: q } },
                { currentLocation: { contains: q } },
            ];
            if (where.OR) {
                where.AND = [{ OR: where.OR }, { OR: searchConditions }];
                delete where.OR;
            }
            else {
                where.OR = searchConditions;
            }
        }
        // Skill filter
        if (filters?.skill && filters.skill.trim()) {
            const skillTerm = filters.skill.trim();
            where.resumeText = { contains: skillTerm };
        }
        // Pagination
        const page = Math.max(1, Number(filters?.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 25));
        const skip = (page - 1) * limit;
        const [total, candidates] = await Promise.all([
            prisma.candidate.count({ where }),
            prisma.candidate.findMany({
                where,
                include: {
                    jobOpening: true,
                    applications: {
                        include: { jobOpening: true },
                        orderBy: { createdAt: 'desc' },
                        take: 1,
                    },
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
        ]);
        const items = candidates.map((c) => {
            let skillsArray = [];
            if (Array.isArray(c.skills)) {
                skillsArray = c.skills;
            }
            else if (typeof c.skills === 'string') {
                try {
                    const parsed = JSON.parse(c.skills);
                    skillsArray = Array.isArray(parsed) ? parsed : [c.skills];
                }
                catch {
                    skillsArray = [c.skills];
                }
            }
            let educationArray = [];
            if (Array.isArray(c.education)) {
                educationArray = c.education;
            }
            else if (typeof c.education === 'string') {
                try {
                    educationArray = JSON.parse(c.education);
                }
                catch {
                    educationArray = [];
                }
            }
            const activeApp = c.applications?.[0];
            return {
                id: c.id,
                name: c.name,
                role: c.role,
                email: c.email,
                phone: c.phone,
                phoneNormalized: c.phoneNormalized,
                experience: c.experience,
                totalExperienceYears: c.totalExperienceYears,
                currentDesignation: c.currentDesignation,
                currentLocation: c.currentLocation,
                source: c.source,
                matchScore: c.matchScore,
                skills: skillsArray,
                education: educationArray,
                currentCtc: c.currentCtc,
                expectedCtc: c.expectedCtc,
                noticePeriodDays: c.noticePeriodDays,
                status: c.status,
                parseStatus: c.parseStatus,
                parseConfidence: c.parseConfidence,
                parseNotes: c.parseNotes,
                needsReview: c.needsReview,
                resumeFileName: c.resumeFileName,
                hasResume: !!c.resumeFileName,
                isArchived: c.isArchived,
                aiRecommendation: c.aiRecommendation,
                avatar: c.avatar ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                jobTitle: activeApp?.jobOpening?.title || c.jobOpening?.title,
                jobDepartment: activeApp?.jobOpening?.department || c.jobOpening?.department,
                jobOpeningId: activeApp?.jobOpeningId || c.jobOpeningId,
                createdAt: c.createdAt.toISOString(),
                updatedAt: c.updatedAt.toISOString(),
            };
        });
        return {
            candidates: items,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
        };
    }
    /**
     * Creates a manual candidate profile.
     */
    static async createCandidate(companyId, data) {
        const phone = data.phone || '+91 98765 43210';
        const digits = phone.replace(/\D/g, '');
        const phoneNormalized = digits.length >= 10 ? digits.slice(-10) : null;
        const candidate = await prisma.candidate.create({
            data: {
                companyId,
                jobOpeningId: data.jobOpeningId || null,
                name: data.name,
                role: data.role || 'Candidate',
                email: data.email,
                phone,
                phoneNormalized,
                experience: data.experience || '3 Years',
                totalExperienceYears: data.totalExperienceYears ? Number(data.totalExperienceYears) : 3,
                currentDesignation: data.currentDesignation || null,
                currentLocation: data.currentLocation || null,
                source: data.source || 'Direct Referral',
                matchScore: data.matchScore || 85,
                skills: data.skills || ['Production Planning', 'Machining Operations'],
                education: data.education || null,
                status: data.status || 'recommended',
                parseStatus: 'manual',
                parseConfidence: 1.0,
                needsReview: false,
                aiRecommendation: data.aiRecommendation || 'Candidate profiles high domain knowledge in precision manufacturing.',
                avatar: data.avatar || null,
            },
        });
        if (data.jobOpeningId) {
            await prisma.jobApplication
                .create({
                data: {
                    companyId,
                    candidateId: candidate.id,
                    jobOpeningId: data.jobOpeningId,
                    stage: 'new',
                    matchScore: candidate.matchScore,
                },
            })
                .catch(() => { });
        }
        return candidate;
    }
    /**
     * Updates an existing candidate's parsed fields.
     */
    static async updateCandidate(companyId, candidateId, data) {
        const existing = await prisma.candidate.findFirst({
            where: { id: candidateId, companyId },
        });
        if (!existing) {
            throw new Error('Candidate not found');
        }
        let phoneNormalized = existing.phoneNormalized;
        if (data.phone) {
            const digits = data.phone.replace(/\D/g, '');
            if (digits.length >= 10) {
                phoneNormalized = digits.slice(-10);
            }
        }
        return await prisma.candidate.update({
            where: { id: candidateId },
            data: {
                name: data.name ?? existing.name,
                email: data.email ?? existing.email,
                phone: data.phone ?? existing.phone,
                phoneNormalized,
                role: data.role ?? existing.role,
                currentDesignation: data.currentDesignation ?? existing.currentDesignation,
                currentLocation: data.currentLocation ?? existing.currentLocation,
                totalExperienceYears: data.totalExperienceYears !== undefined
                    ? Number(data.totalExperienceYears)
                    : existing.totalExperienceYears,
                experience: data.totalExperienceYears !== undefined
                    ? `${data.totalExperienceYears} Years`
                    : existing.experience,
                skills: data.skills ?? existing.skills ?? undefined,
                education: data.education ?? existing.education ?? undefined,
                currentCtc: data.currentCtc !== undefined ? Number(data.currentCtc) : existing.currentCtc,
                expectedCtc: data.expectedCtc !== undefined ? Number(data.expectedCtc) : existing.expectedCtc,
                noticePeriodDays: data.noticePeriodDays !== undefined
                    ? Number(data.noticePeriodDays)
                    : existing.noticePeriodDays,
                needsReview: data.needsReview !== undefined ? Boolean(data.needsReview) : existing.needsReview,
                parseNotes: data.parseNotes ?? existing.parseNotes,
                aiRecommendation: data.aiRecommendation ?? existing.aiRecommendation,
            },
        });
    }
    /**
     * Updates candidate status and synchronized active JobApplication stage.
     */
    static async updateCandidateStatus(companyId, candidateId, status) {
        const candidate = await prisma.candidate.update({
            where: { id: candidateId },
            data: { status },
        });
        // Also update JobApplication stage if candidate is linked to a job
        if (candidate.jobOpeningId) {
            const stageMap = {
                recommended: 'new',
                shortlisted: 'shortlisted',
                in_interview: 'interview_scheduled',
                offered: 'offer_sent',
                hired: 'hired',
                rejected: 'rejected',
            };
            const stage = stageMap[status] || status;
            await prisma.jobApplication
                .upsert({
                where: {
                    candidateId_jobOpeningId: {
                        candidateId,
                        jobOpeningId: candidate.jobOpeningId,
                    },
                },
                update: { stage },
                create: {
                    companyId,
                    candidateId,
                    jobOpeningId: candidate.jobOpeningId,
                    stage,
                },
            })
                .catch(() => { });
        }
        return candidate;
    }
    /**
     * Archives or unarchives a candidate (soft-delete).
     */
    static async setCandidateArchived(companyId, candidateId, isArchived = true) {
        return await prisma.candidate.update({
            where: { id: candidateId },
            data: { isArchived },
        });
    }
    /**
     * Bulk upload resumes with sequential processing, SHA-256 hash deduplication,
     * heuristic field extraction, and audit trail logging.
     */
    static async bulkUploadResumes(companyId, userId, files, options) {
        const results = [];
        let createdCount = 0;
        let duplicateCount = 0;
        let failedCount = 0;
        const onDuplicate = options?.onDuplicate || 'skip';
        // Parse files sequentially to honor thread conservation
        for (const file of files) {
            try {
                const fileBuffer = fs.readFileSync(file.path);
                const hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
                // Extract and parse resume
                const parsed = await ResumeParserService.parseResumeBuffer(fileBuffer, file.originalname, file.mimetype);
                // Duplicate Detection:
                // 1. Same file hash in company
                // 2. Same normalized 10-digit phone in company
                // 3. Same email in company (if valid email present)
                const duplicateConditions = [{ resumeFileHash: hash }];
                if (parsed.phoneNormalized && parsed.phoneNormalized.length === 10) {
                    duplicateConditions.push({ phoneNormalized: parsed.phoneNormalized });
                }
                if (parsed.email && parsed.email.includes('@')) {
                    duplicateConditions.push({ email: parsed.email.toLowerCase() });
                }
                const existing = await prisma.candidate.findFirst({
                    where: {
                        companyId,
                        OR: duplicateConditions,
                    },
                });
                if (existing) {
                    if (onDuplicate === 'skip') {
                        duplicateCount++;
                        // Remove newly uploaded file to avoid orphaned storage
                        try {
                            if (fs.existsSync(file.path))
                                fs.unlinkSync(file.path);
                        }
                        catch { }
                        results.push({
                            fileName: file.originalname,
                            result: 'duplicate',
                            duplicateOfCandidateId: existing.id,
                            parseStatus: parsed.parseStatus,
                            confidence: parsed.parseConfidence,
                            missingFields: parsed.needsReview ? (parsed.parseNotes?.split('; ') || []) : [],
                        });
                        continue;
                    }
                    else {
                        // Update existing candidate
                        const updated = await prisma.candidate.update({
                            where: { id: existing.id },
                            data: {
                                name: parsed.name !== 'Unknown Candidate' ? parsed.name : existing.name,
                                email: parsed.email || existing.email,
                                phone: parsed.phone || existing.phone,
                                phoneNormalized: parsed.phoneNormalized || existing.phoneNormalized,
                                experience: `${parsed.totalExperienceYears} Years`,
                                totalExperienceYears: parsed.totalExperienceYears,
                                currentDesignation: parsed.currentDesignation || existing.currentDesignation,
                                currentLocation: parsed.currentLocation || existing.currentLocation,
                                skills: parsed.skills.length > 0 ? parsed.skills : existing.skills ?? undefined,
                                education: parsed.education.length > 0 ? parsed.education : existing.education ?? undefined,
                                currentCtc: parsed.currentCtc || existing.currentCtc,
                                expectedCtc: parsed.expectedCtc || existing.expectedCtc,
                                noticePeriodDays: parsed.noticePeriodDays || existing.noticePeriodDays,
                                resumeFileName: file.filename,
                                resumeFileHash: hash,
                                resumeText: parsed.resumeText,
                                parseStatus: parsed.parseStatus,
                                parseConfidence: parsed.parseConfidence,
                                parseNotes: parsed.parseNotes,
                                needsReview: parsed.needsReview,
                            },
                        });
                        if (options?.jobOpeningId) {
                            await prisma.jobApplication
                                .upsert({
                                where: {
                                    candidateId_jobOpeningId: {
                                        candidateId: existing.id,
                                        jobOpeningId: options.jobOpeningId,
                                    },
                                },
                                update: {},
                                create: {
                                    companyId,
                                    candidateId: existing.id,
                                    jobOpeningId: options.jobOpeningId,
                                    stage: 'new',
                                },
                            })
                                .catch(() => { });
                        }
                        createdCount++;
                        results.push({
                            fileName: file.originalname,
                            result: 'created',
                            candidateId: updated.id,
                            parseStatus: parsed.parseStatus,
                            confidence: parsed.parseConfidence,
                            missingFields: parsed.needsReview ? (parsed.parseNotes?.split('; ') || []) : [],
                        });
                        continue;
                    }
                }
                // Create new Candidate
                const fallbackEmail = `${parsed.phoneNormalized || crypto.randomUUID().slice(0, 8)}@talent.cmkhr.com`;
                const candidate = await prisma.candidate.create({
                    data: {
                        companyId,
                        jobOpeningId: options?.jobOpeningId || null,
                        name: parsed.name || 'Candidate',
                        role: parsed.currentDesignation || 'Candidate',
                        email: parsed.email || fallbackEmail,
                        phone: parsed.phone || '+91 00000 00000',
                        phoneNormalized: parsed.phoneNormalized || null,
                        experience: `${parsed.totalExperienceYears} Years`,
                        totalExperienceYears: parsed.totalExperienceYears,
                        currentDesignation: parsed.currentDesignation || null,
                        currentLocation: parsed.currentLocation || null,
                        skills: parsed.skills,
                        education: parsed.education,
                        currentCtc: parsed.currentCtc || null,
                        expectedCtc: parsed.expectedCtc || null,
                        noticePeriodDays: parsed.noticePeriodDays || null,
                        resumeFileName: file.filename,
                        resumeFileHash: hash,
                        resumeText: parsed.resumeText,
                        parseStatus: parsed.parseStatus,
                        parseConfidence: parsed.parseConfidence,
                        parseNotes: parsed.parseNotes || null,
                        needsReview: parsed.needsReview,
                        source: 'Resume Upload',
                        createdById: userId,
                        matchScore: 85,
                        status: 'recommended',
                    },
                });
                // If job opening specified, link via JobApplication
                if (options?.jobOpeningId) {
                    await prisma.jobApplication
                        .create({
                        data: {
                            companyId,
                            candidateId: candidate.id,
                            jobOpeningId: options.jobOpeningId,
                            stage: 'new',
                            matchScore: candidate.matchScore,
                        },
                    })
                        .catch(() => { });
                }
                createdCount++;
                results.push({
                    fileName: file.originalname,
                    result: 'created',
                    candidateId: candidate.id,
                    parseStatus: parsed.parseStatus,
                    confidence: parsed.parseConfidence,
                    missingFields: parsed.needsReview ? (parsed.parseNotes?.split('; ') || []) : [],
                });
            }
            catch (err) {
                failedCount++;
                try {
                    if (fs.existsSync(file.path))
                        fs.unlinkSync(file.path);
                }
                catch { }
                results.push({
                    fileName: file.originalname,
                    result: 'failed',
                    error: err?.message || 'Processing error',
                });
            }
        }
        // Write Audit Log
        await prisma.auditLog
            .create({
            data: {
                companyId,
                userId,
                event: 'RESUME_BULK_UPLOAD',
                payload: {
                    totalFiles: files.length,
                    createdCount,
                    duplicateCount,
                    failedCount,
                    jobOpeningId: options?.jobOpeningId || null,
                    onDuplicate,
                },
            },
        })
            .catch((err) => console.warn('[AuditLog] Failed to log resume upload:', err.message));
        return {
            summary: {
                total: files.length,
                created: createdCount,
                duplicate: duplicateCount,
                failed: failedCount,
            },
            results,
        };
    }
    /**
     * Retrieves secure file path for inline resume viewing.
     * Super Admin & HR Manager have global access.
     * Regular employees (interviewer panelists) have access ONLY if they are assigned
     * to a non-cancelled interview for this candidate.
     */
    static async getResumeFile(companyId, userId, candidateId, userRole) {
        const isHrOrAdmin = userRole ? ['super_admin', 'hr_manager'].includes(userRole) : false;
        if (!isHrOrAdmin) {
            // Find employee associated with userId
            const user = await prisma.user.findFirst({
                where: { id: userId, companyId },
                include: { employee: true },
            });
            let employeeId = user?.employee?.id;
            if (!employeeId && user?.email) {
                const emp = await prisma.employee.findFirst({
                    where: { user: { email: user.email }, companyId, status: 'active' },
                    select: { id: true },
                });
                employeeId = emp?.id;
            }
            if (!employeeId) {
                const err = new Error('Access denied: no active employee profile found');
                err.statusCode = 403;
                throw err;
            }
            // Check if employee is an assigned panelist on an active (non-cancelled) interview for this candidate
            const isAssigned = await prisma.interviewPanelist.findFirst({
                where: {
                    companyId,
                    employeeId,
                    interview: {
                        status: { not: 'cancelled' },
                        application: {
                            candidateId,
                        },
                    },
                },
                select: { id: true },
            });
            if (!isAssigned) {
                const err = new Error('Access denied: you are not an assigned interviewer for this candidate');
                err.statusCode = 403;
                throw err;
            }
        }
        const candidate = await prisma.candidate.findFirst({
            where: { id: candidateId, companyId },
        });
        if (!candidate) {
            throw new Error('Candidate not found');
        }
        if (!candidate.resumeFileName) {
            throw new Error('No resume file associated with this candidate');
        }
        const filePath = path.resolve(RESUME_STORAGE_DIR, candidate.resumeFileName);
        if (!fs.existsSync(filePath)) {
            throw new Error('Resume file not found on disk');
        }
        const ext = path.extname(candidate.resumeFileName).toLowerCase();
        const mimeType = ext === '.pdf'
            ? 'application/pdf'
            : ext === '.docx'
                ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                : 'application/octet-stream';
        const safeCandidateName = candidate.name.replace(/[^a-zA-Z0-9_-]/g, '_');
        const downloadName = `${safeCandidateName}_Resume${ext}`;
        // Log resume access in AuditLog
        await prisma.auditLog
            .create({
            data: {
                companyId,
                userId,
                event: 'RESUME_ACCESSED',
                payload: {
                    candidateId: candidate.id,
                    candidateName: candidate.name,
                    fileName: candidate.resumeFileName,
                    accessedByRole: userRole || 'employee',
                },
            },
        })
            .catch(() => { });
        return {
            filePath,
            mimeType,
            downloadName,
        };
    }
    /**
     * Bulk shortlists candidates for a job opening.
     */
    static async shortlistCandidates(companyId, userId, jobId, candidateIds) {
        const job = await prisma.jobOpening.findFirst({
            where: { id: jobId, companyId },
        });
        if (!job) {
            throw new Error('Job opening not found');
        }
        const jobInput = {
            id: job.id,
            title: job.title,
            department: job.department,
            location: job.location,
            description: job.description,
            requiredSkills: job.requiredSkills,
            preferredSkills: job.preferredSkills,
            minExperienceYears: job.minExperienceYears,
            maxExperienceYears: job.maxExperienceYears,
            educationRequired: job.educationRequired,
        };
        let shortlistedCount = 0;
        const results = [];
        const now = new Date();
        for (const candidateId of candidateIds) {
            const candidate = await prisma.candidate.findFirst({
                where: { id: candidateId, companyId },
            });
            if (!candidate)
                continue;
            // Calculate score for this job
            const match = evaluateCandidateMatch(jobInput, {
                id: candidate.id,
                name: candidate.name,
                role: candidate.role,
                currentDesignation: candidate.currentDesignation,
                currentLocation: candidate.currentLocation,
                totalExperienceYears: candidate.totalExperienceYears,
                skills: candidate.skills,
                education: candidate.education,
                resumeText: candidate.resumeText ? candidate.resumeText.slice(0, 20480) : null,
            });
            const existingApp = await prisma.jobApplication.findUnique({
                where: {
                    candidateId_jobOpeningId: {
                        candidateId,
                        jobOpeningId: jobId,
                    },
                },
            });
            let app;
            let previousStage = 'talent_pool';
            if (existingApp) {
                previousStage = existingApp.stage;
                app = await prisma.jobApplication.update({
                    where: { id: existingApp.id },
                    data: {
                        stage: 'shortlisted',
                        shortlistedAt: now,
                        shortlistedById: userId,
                        callStatus: existingApp.callStatus || 'pending',
                        matchScore: match.overallScore,
                    },
                });
            }
            else {
                app = await prisma.jobApplication.create({
                    data: {
                        companyId,
                        candidateId,
                        jobOpeningId: jobId,
                        stage: 'shortlisted',
                        shortlistedAt: now,
                        shortlistedById: userId,
                        callStatus: 'pending',
                        matchScore: match.overallScore,
                    },
                });
            }
            // Sync candidate model
            await prisma.candidate.update({
                where: { id: candidateId },
                data: {
                    status: 'shortlisted',
                    matchScore: match.overallScore,
                    jobOpeningId: candidate.jobOpeningId || jobId,
                },
            });
            // Write CandidateActivity
            await prisma.candidateActivity.create({
                data: {
                    companyId,
                    candidateId,
                    applicationId: app.id,
                    type: 'SHORTLISTED',
                    fromStage: previousStage,
                    toStage: 'shortlisted',
                    note: `Candidate shortlisted for ${job.title} with match score ${match.overallScore}%`,
                    performedById: userId,
                },
            });
            shortlistedCount++;
            results.push({
                candidateId,
                applicationId: app.id,
                matchScore: match.overallScore,
                result: existingApp?.stage === 'shortlisted' ? 'already_shortlisted' : 'shortlisted',
            });
        }
        // Write AuditLog
        await prisma.auditLog
            .create({
            data: {
                companyId,
                userId,
                event: 'CANDIDATES_SHORTLISTED',
                payload: {
                    jobId,
                    jobTitle: job.title,
                    count: shortlistedCount,
                    candidateIds,
                },
            },
        })
            .catch(() => { });
        return {
            shortlistedCount,
            results,
        };
    }
    /**
     * Updates call status, timestamp, and notes on an application.
     */
    static async updateApplicationCallStatus(companyId, userId, applicationId, data) {
        const validCallStatuses = ['pending', 'called', 'not_reachable', 'callback_requested'];
        if (!validCallStatuses.includes(data.callStatus)) {
            throw new Error(`Invalid call status: ${data.callStatus}. Must be one of: ${validCallStatuses.join(', ')}`);
        }
        const app = await prisma.jobApplication.findFirst({
            where: { id: applicationId, companyId },
            include: { candidate: true, jobOpening: true },
        });
        if (!app) {
            throw new Error('Application not found');
        }
        let calledAtDate = null;
        if (data.calledAt) {
            calledAtDate = new Date(data.calledAt);
        }
        else if (data.callStatus === 'called') {
            calledAtDate = new Date();
        }
        else {
            calledAtDate = app.calledAt;
        }
        const updated = await prisma.jobApplication.update({
            where: { id: applicationId },
            data: {
                callStatus: data.callStatus,
                calledAt: calledAtDate,
                calledById: userId,
                callNotes: data.notes !== undefined ? data.notes : app.callNotes,
            },
        });
        // Write Activity entry
        await prisma.candidateActivity.create({
            data: {
                companyId,
                candidateId: app.candidateId,
                applicationId: app.id,
                type: 'CALL_STATUS_UPDATE',
                fromStage: app.stage,
                toStage: app.stage,
                note: `Call status marked as "${data.callStatus}"${data.notes ? ` (Notes: ${data.notes})` : ''}`,
                performedById: userId,
            },
        });
        // Write AuditLog
        await prisma.auditLog
            .create({
            data: {
                companyId,
                userId,
                event: 'APPLICATION_CALL_UPDATED',
                payload: {
                    applicationId: app.id,
                    candidateId: app.candidateId,
                    candidateName: app.candidate.name,
                    callStatus: data.callStatus,
                    calledAt: calledAtDate?.toISOString(),
                },
            },
        })
            .catch(() => { });
        return {
            ...updated,
            canScheduleInterview: updated.stage === 'shortlisted' && updated.callStatus === 'called',
        };
    }
    /**
     * Generic stage update with strict state machine validation.
     */
    static async updateApplicationStage(companyId, userId, applicationId, data) {
        const ALLOWED_STAGE_MOVES = {
            new: ['shortlisted', 'rejected', 'withdrawn'],
            shortlisted: ['interview_scheduled', 'rejected', 'withdrawn'],
            interview_scheduled: ['interviewed', 'rejected', 'withdrawn'],
            interviewed: ['selected', 'rejected', 'withdrawn'],
            selected: ['offer_sent', 'rejected', 'withdrawn'],
            offer_sent: ['offer_accepted', 'offer_declined', 'rejected', 'withdrawn'],
            offer_accepted: ['hired', 'rejected', 'withdrawn'],
            offer_declined: ['rejected', 'withdrawn'],
            hired: [],
            rejected: [],
            withdrawn: [],
        };
        const targetStage = data.stage;
        const app = await prisma.jobApplication.findFirst({
            where: { id: applicationId, companyId },
            include: { candidate: true, jobOpening: true },
        });
        if (!app) {
            throw new Error('Application not found');
        }
        const currentStage = app.stage;
        if (currentStage === targetStage) {
            return {
                ...app,
                canScheduleInterview: app.stage === 'shortlisted' && app.callStatus === 'called',
            };
        }
        // Guard: Validate allowed forward move or rejection
        const allowed = ALLOWED_STAGE_MOVES[currentStage] || [];
        if (!allowed.includes(targetStage)) {
            throw new Error(`Invalid stage transition from "${currentStage}" to "${targetStage}". Allowed transitions from this stage: ${allowed.length ? allowed.join(', ') : 'None (Terminal stage)'}`);
        }
        // Guard: Scheduling interview requires shortlisted + called
        if (targetStage === 'interview_scheduled') {
            if (currentStage !== 'shortlisted' || app.callStatus !== 'called') {
                throw new Error('Cannot schedule interview: Candidate must be shortlisted and call status must be "called" before scheduling an interview.');
            }
        }
        // Guard: Rejection requires a reason
        if (targetStage === 'rejected') {
            if (!data.rejectionReason || !data.rejectionReason.trim()) {
                throw new Error('A rejection reason is required when moving a candidate to the rejected stage.');
            }
        }
        const updated = await prisma.jobApplication.update({
            where: { id: applicationId },
            data: {
                stage: targetStage,
                rejectionReason: data.rejectionReason || app.rejectionReason,
            },
        });
        // Map to candidate legacy status to keep legacy endpoints and views consistent
        const legacyStatusMap = {
            new: 'recommended',
            shortlisted: 'shortlisted',
            interview_scheduled: 'in_interview',
            interviewed: 'in_interview',
            selected: 'offered',
            offer_sent: 'offered',
            offer_accepted: 'offered',
            offer_declined: 'offered',
            hired: 'hired',
            rejected: 'rejected',
            withdrawn: 'rejected',
        };
        const mappedStatus = legacyStatusMap[targetStage] || 'recommended';
        await prisma.candidate.update({
            where: { id: app.candidateId },
            data: { status: mappedStatus },
        });
        // Record CandidateActivity
        await prisma.candidateActivity.create({
            data: {
                companyId,
                candidateId: app.candidateId,
                applicationId: app.id,
                type: targetStage === 'rejected' ? 'REJECTED' : 'STAGE_CHANGE',
                fromStage: currentStage,
                toStage: targetStage,
                note: data.notes ||
                    (targetStage === 'rejected' ? `Rejection reason: ${data.rejectionReason}` : `Stage moved to ${targetStage}`),
                performedById: userId,
            },
        });
        // Write AuditLog
        await prisma.auditLog
            .create({
            data: {
                companyId,
                userId,
                event: 'APPLICATION_STAGE_CHANGED',
                payload: {
                    applicationId: app.id,
                    candidateId: app.candidateId,
                    candidateName: app.candidate.name,
                    fromStage: currentStage,
                    toStage: targetStage,
                    rejectionReason: data.rejectionReason,
                },
            },
        })
            .catch(() => { });
        return {
            ...updated,
            canScheduleInterview: updated.stage === 'shortlisted' && updated.callStatus === 'called',
        };
    }
    /**
     * Retrieves all applications for a job opening (for the pipeline board).
     */
    static async getJobApplications(companyId, jobId, filters) {
        const where = {
            companyId,
            jobOpeningId: jobId,
        };
        if (filters?.stage && filters.stage !== 'all') {
            where.stage = filters.stage;
        }
        if (filters?.callStatus && filters.callStatus !== 'all') {
            where.callStatus = filters.callStatus;
        }
        const applications = await prisma.jobApplication.findMany({
            where,
            include: {
                candidate: true,
                interviews: {
                    orderBy: { scheduledAt: 'desc' },
                    take: 1,
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        // Fetch caller / shortlister names if available
        const userIds = new Set();
        for (const a of applications) {
            if (a.shortlistedById)
                userIds.add(a.shortlistedById);
            if (a.calledById)
                userIds.add(a.calledById);
        }
        const users = await prisma.user.findMany({
            where: { id: { in: Array.from(userIds) } },
            select: { id: true, name: true },
        });
        const userNameMap = new Map(users.map((u) => [u.id, u.name]));
        return applications.map((a) => {
            const c = a.candidate;
            let skillsArray = [];
            if (Array.isArray(c.skills)) {
                skillsArray = c.skills;
            }
            else if (typeof c.skills === 'string') {
                try {
                    skillsArray = JSON.parse(c.skills);
                }
                catch {
                    skillsArray = [c.skills];
                }
            }
            return {
                id: a.id,
                candidateId: a.candidateId,
                jobOpeningId: a.jobOpeningId,
                stage: a.stage,
                shortlistedAt: a.shortlistedAt?.toISOString() || null,
                shortlistedById: a.shortlistedById,
                shortlistedByName: a.shortlistedById ? userNameMap.get(a.shortlistedById) || null : null,
                callStatus: a.callStatus,
                calledAt: a.calledAt?.toISOString() || null,
                calledById: a.calledById,
                calledByName: a.calledById ? userNameMap.get(a.calledById) || null : null,
                callNotes: a.callNotes,
                rejectionReason: a.rejectionReason,
                matchScore: a.matchScore ?? c.matchScore,
                canScheduleInterview: a.stage === 'shortlisted' && a.callStatus === 'called',
                candidate: {
                    id: c.id,
                    name: c.name,
                    role: c.role,
                    email: c.email,
                    phone: c.phone,
                    experience: c.experience,
                    totalExperienceYears: c.totalExperienceYears,
                    currentDesignation: c.currentDesignation,
                    currentLocation: c.currentLocation,
                    skills: skillsArray,
                    avatar: c.avatar,
                    resumeFileName: c.resumeFileName,
                    hasResume: !!c.resumeFileName,
                    status: c.status,
                },
                latestInterview: a.interviews?.[0]
                    ? {
                        id: a.interviews[0].id,
                        round: a.interviews[0].round,
                        roundName: a.interviews[0].roundName,
                        scheduledAt: a.interviews[0].scheduledAt.toISOString(),
                        mode: a.interviews[0].mode,
                        status: a.interviews[0].status,
                    }
                    : null,
                createdAt: a.createdAt.toISOString(),
                updatedAt: a.updatedAt.toISOString(),
            };
        });
    }
    /**
     * Retrieves activity timeline and all applications for a candidate modal.
     */
    static async getCandidateActivities(companyId, candidateId) {
        const candidate = await prisma.candidate.findFirst({
            where: { id: candidateId, companyId },
            include: {
                applications: {
                    include: {
                        jobOpening: true,
                    },
                    orderBy: { createdAt: 'desc' },
                },
                activities: {
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
        if (!candidate) {
            throw new Error('Candidate not found');
        }
        const userIds = new Set();
        for (const act of candidate.activities) {
            if (act.performedById)
                userIds.add(act.performedById);
        }
        const users = await prisma.user.findMany({
            where: { id: { in: Array.from(userIds) } },
            select: { id: true, name: true },
        });
        const userNameMap = new Map(users.map((u) => [u.id, u.name]));
        return {
            candidateId: candidate.id,
            candidateName: candidate.name,
            applications: candidate.applications.map((app) => ({
                id: app.id,
                jobOpeningId: app.jobOpeningId,
                jobTitle: app.jobOpening.title,
                jobDepartment: app.jobOpening.department,
                stage: app.stage,
                callStatus: app.callStatus,
                matchScore: app.matchScore,
                createdAt: app.createdAt.toISOString(),
            })),
            activities: candidate.activities.map((act) => ({
                id: act.id,
                applicationId: act.applicationId,
                type: act.type,
                fromStage: act.fromStage,
                toStage: act.toStage,
                note: act.note,
                performedById: act.performedById,
                performedByName: act.performedById ? userNameMap.get(act.performedById) || 'HR' : 'System',
                createdAt: act.createdAt.toISOString(),
            })),
        };
    }
    /**
     * Records candidate decision for an offer ('offer_accepted' or 'offer_declined').
     */
    static async recordOfferDecision(companyId, applicationId, decision, reason, userId) {
        const app = await prisma.jobApplication.findFirst({
            where: { id: applicationId, companyId },
            include: { candidate: true, jobOpening: true },
        });
        if (!app) {
            throw new Error('Application not found');
        }
        if (app.stage !== 'offer_sent') {
            throw new Error(`Cannot record offer decision: Application is in "${app.stage}" stage. Candidate must be in "offer_sent" stage.`);
        }
        if (decision !== 'offer_accepted' && decision !== 'offer_declined') {
            throw new Error('Invalid decision. Must be either "offer_accepted" or "offer_declined".');
        }
        const targetStage = decision;
        const noteText = reason?.trim() ||
            (decision === 'offer_accepted' ? 'Candidate accepted employment offer' : 'Candidate declined employment offer');
        const updated = await prisma.jobApplication.update({
            where: { id: applicationId },
            data: {
                stage: targetStage,
                rejectionReason: decision === 'offer_declined' ? noteText : app.rejectionReason,
            },
        });
        // Keep candidate status synced
        await prisma.candidate.update({
            where: { id: app.candidateId },
            data: { status: 'offered' },
        });
        // Record activity
        await prisma.candidateActivity.create({
            data: {
                companyId,
                candidateId: app.candidateId,
                applicationId: app.id,
                type: decision === 'offer_accepted' ? 'STAGE_CHANGE' : 'OFFER_DECLINED',
                fromStage: 'offer_sent',
                toStage: targetStage,
                note: noteText,
                performedById: userId || null,
            },
        });
        // Write audit log
        if (userId) {
            await prisma.auditLog
                .create({
                data: {
                    companyId,
                    userId,
                    event: decision === 'offer_accepted' ? 'OFFER_ACCEPTED' : 'OFFER_DECLINED',
                    payload: {
                        applicationId: app.id,
                        candidateId: app.candidateId,
                        candidateName: app.candidate.name,
                        reason: noteText,
                    },
                },
            })
                .catch(() => { });
        }
        return updated;
    }
    /**
     * Completes hiring for an accepted candidate in an atomic transaction:
     * Creates User, Employee (on 3-month probation), SalaryStructure, EmployeeMaster, and LeaveBalance (allocated: 0),
     * sets Candidate.employeeId, transitions stage to 'hired', and logs CandidateActivity + AuditLog.
     */
    static async completeHiring(companyId, applicationId, hiringDetails, userId, meta) {
        const app = await prisma.jobApplication.findFirst({
            where: { id: applicationId, companyId },
            include: {
                candidate: true,
                jobOpening: true,
            },
        });
        if (!app) {
            throw new Error('Application not found');
        }
        if (app.stage !== 'offer_accepted') {
            throw new Error(`Cannot complete hiring: Application is in "${app.stage}" stage. Candidate must be in "offer_accepted" stage.`);
        }
        const candidate = app.candidate;
        if (candidate.employeeId) {
            throw new Error(`Candidate "${candidate.name}" is already hired with Employee ID ${candidate.employeeId}.`);
        }
        // Resolve employee code
        let employeeCode = (hiringDetails.employeeCode || '').trim();
        if (employeeCode) {
            const existing = await prisma.employee.findUnique({
                where: { employeeCode },
            });
            if (existing) {
                throw new Error(`Employee code "${employeeCode}" already exists. Please choose a different code.`);
            }
        }
        else {
            // Find highest numeric code in company
            const allEmps = await prisma.employee.findMany({
                where: { companyId },
                select: { employeeCode: true },
            });
            let maxNum = 1000;
            for (const e of allEmps) {
                const n = parseInt(e.employeeCode, 10);
                if (!isNaN(n) && String(n) === e.employeeCode.trim() && n > maxNum) {
                    maxNum = n;
                }
            }
            employeeCode = String(maxNum + 1);
        }
        // Resolve user email
        const emailToUse = (hiringDetails.officialEmail || candidate.email || '').trim().toLowerCase();
        if (!emailToUse) {
            throw new Error('An email address is required to create the employee user account.');
        }
        const existingUser = await prisma.user.findUnique({
            where: { email: emailToUse },
        });
        if (existingUser) {
            throw new Error(`A user with email "${emailToUse}" already exists in the system.`);
        }
        // Resolve Department record
        const departmentName = hiringDetails.department || app.jobOpening?.department || 'PRODUCTION';
        const deptRecord = await prisma.department.findFirst({
            where: { companyId, name: departmentName },
        });
        const designationName = hiringDetails.designation || app.jobOpening?.title || candidate.role || 'Associate';
        const branchName = hiringDetails.branch || 'Head Office';
        const workingSite = hiringDetails.workingSite || (departmentName.toUpperCase() === 'PRODUCTION' ? 'Plant' : 'Office');
        const shiftName = hiringDetails.shift || 'General Shift (09:30 AM - 06:30 PM)';
        // Dates & Probation
        const joiningDate = hiringDetails.joiningDate ? new Date(hiringDetails.joiningDate) : new Date();
        const probationMonths = hiringDetails.probationMonths !== undefined ? Number(hiringDetails.probationMonths) : 3;
        const probationStartDate = new Date(joiningDate);
        const probationEndDate = new Date(joiningDate);
        probationEndDate.setMonth(probationEndDate.getMonth() + probationMonths);
        // Initial password
        const rawPassword = hiringDetails.password || `Cmk@${employeeCode}`;
        const hashedPassword = await bcrypt.hash(rawPassword, 10);
        // Compensation calculation
        const annualCtc = hiringDetails.ctc !== undefined && hiringDetails.ctc !== null
            ? Number(hiringDetails.ctc)
            : candidate.expectedCtc
                ? candidate.expectedCtc * 12
                : 360000;
        const monthlyGross = Math.round(annualCtc / 12);
        let basicSalary = hiringDetails.basicSalary !== undefined ? Number(hiringDetails.basicSalary) : Math.round(monthlyGross * 0.5);
        let hra = hiringDetails.hra !== undefined ? Number(hiringDetails.hra) : Math.round(basicSalary * 0.4);
        let conveyance = hiringDetails.conveyance !== undefined ? Number(hiringDetails.conveyance) : 1600;
        let specialAllowance = hiringDetails.specialAllowance !== undefined
            ? Number(hiringDetails.specialAllowance)
            : Math.max(0, monthlyGross - basicSalary - hra - conveyance);
        let grossSalary = hiringDetails.grossSalary !== undefined
            ? Number(hiringDetails.grossSalary)
            : basicSalary + hra + conveyance + specialAllowance;
        // Single atomic Prisma Transaction
        const result = await prisma.$transaction(async (tx) => {
            // 1. Create User
            const user = await tx.user.create({
                data: {
                    companyId,
                    roleId: hiringDetails.roleId || 4, // 4 = employee
                    name: candidate.name,
                    email: emailToUse,
                    password: hashedPassword,
                    phone: candidate.phone,
                    avatar: candidate.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                    status: 'active',
                },
            });
            // 2. Create Employee
            const employee = await tx.employee.create({
                data: {
                    companyId,
                    userId: user.id,
                    employeeCode,
                    departmentId: deptRecord?.id || null,
                    department: departmentName,
                    designation: designationName,
                    branch: branchName,
                    workingSite,
                    reportingManagerId: hiringDetails.reportingManagerId || null,
                    reportingManagerName: hiringDetails.reportingManagerName || null,
                    joiningDate,
                    phone: candidate.phone,
                    shift: shiftName,
                    status: 'probation',
                    confirmationStatus: 'probation',
                    probationMonths,
                    probationStartDate,
                    probationEndDate,
                    sourceCandidateId: candidate.id,
                },
            });
            // 3. Create SalaryStructure
            await tx.salaryStructure.create({
                data: {
                    companyId,
                    employeeId: employee.id,
                    ctc: annualCtc,
                    grossSalary,
                    basicSalary,
                    hra,
                    conveyance,
                    specialAllowance,
                    pfApplicable: hiringDetails.pfApplicable ?? true,
                    pfValue: 12.0,
                    employerPfApplicable: true,
                    employerPfValue: 12.0,
                    ptApplicable: hiringDetails.ptApplicable ?? true,
                    ptAmount: 200,
                    bankName: hiringDetails.bankName || null,
                    accountNumber: hiringDetails.accountNumber || null,
                    ifscCode: hiringDetails.ifscCode || null,
                },
            });
            // 4. Create EmployeeMaster
            await tx.employeeMaster.create({
                data: {
                    companyId,
                    employeeId: employee.id,
                    fullName: candidate.name,
                    personalMobile: candidate.phone,
                    personalEmail: candidate.email,
                    officialEmail: emailToUse,
                    employmentType: 'Probation',
                    location: branchName,
                    currentCity: candidate.currentLocation || null,
                },
            });
            // 5. Create LeaveBalance with allocated: 0
            await tx.leaveBalance.create({
                data: {
                    companyId,
                    employeeId: employee.id,
                    type: 'LEAVE',
                    name: 'Monthly Leave (1.5 Days/Mo)',
                    allocated: 0,
                    used: 0,
                    pending: 0,
                    remaining: 0,
                    monthlyAccrual: 1.5,
                    year: new Date().getFullYear(),
                },
            });
            // 6. Update Candidate
            await tx.candidate.update({
                where: { id: candidate.id },
                data: {
                    employeeId: employee.id,
                    status: 'hired',
                },
            });
            // 7. Update JobApplication
            await tx.jobApplication.update({
                where: { id: app.id },
                data: {
                    stage: 'hired',
                },
            });
            // 8. Record CandidateActivity
            await tx.candidateActivity.create({
                data: {
                    companyId,
                    candidateId: candidate.id,
                    applicationId: app.id,
                    type: 'STAGE_CHANGE',
                    fromStage: 'offer_accepted',
                    toStage: 'hired',
                    note: `Candidate hired as Employee Code ${employeeCode} (${designationName}) on 3-month probation until ${probationEndDate.toISOString().split('T')[0]}.`,
                    performedById: userId,
                },
            });
            // 9. Write AuditLog
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'CANDIDATE_HIRED',
                    payload: {
                        applicationId: app.id,
                        candidateId: candidate.id,
                        candidateName: candidate.name,
                        employeeId: employee.id,
                        employeeCode,
                        department: departmentName,
                        designation: designationName,
                        probationMonths,
                        probationEndDate: probationEndDate.toISOString().split('T')[0],
                    },
                },
            });
            return {
                employee,
                user,
            };
        });
        // Notify sockets
        SocketService.emitEmployeeUpdated(companyId, result.employee);
        return {
            success: true,
            message: `Candidate ${candidate.name} successfully hired as Employee ${result.employee.employeeCode}`,
            employee: {
                id: result.employee.id,
                employeeCode: result.employee.employeeCode,
                name: candidate.name,
                email: result.user.email,
                department: result.employee.department,
                designation: result.employee.designation,
                joiningDate: result.employee.joiningDate.toISOString().split('T')[0],
                probationEndDate: result.employee.probationEndDate?.toISOString().split('T')[0],
                confirmationStatus: result.employee.confirmationStatus,
            },
        };
    }
}
