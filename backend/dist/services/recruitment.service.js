import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../config/prisma.js';
import { ResumeParserService } from './resumeParser.service.js';
import { RESUME_STORAGE_DIR } from '../middleware/resumeUpload.middleware.js';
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
            createdAt: j.createdAt.toISOString(),
            updatedAt: j.updatedAt.toISOString(),
        }));
    }
    /**
     * Creates a new job opening.
     */
    static async createJobOpening(companyId, data) {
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
     */
    static async getResumeFile(companyId, userId, candidateId) {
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
}
