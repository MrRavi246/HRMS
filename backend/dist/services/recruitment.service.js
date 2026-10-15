import { prisma } from '../config/prisma.js';
export class RecruitmentService {
    static async getJobOpenings(companyId) {
        const jobs = await prisma.jobOpening.findMany({
            where: { companyId },
            include: {
                _count: { select: { candidates: true } },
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
            applicantsCount: j._count.candidates || j.applicantsCount,
            status: j.status,
            salaryRange: j.salaryRange,
            createdAt: j.createdAt.toISOString(),
        }));
    }
    static async createJobOpening(companyId, data) {
        return await prisma.jobOpening.create({
            data: {
                companyId,
                title: data.title,
                department: data.department || 'PRODUCTION',
                location: data.location || 'Head Office',
                experience: data.experience || '2-5 Years',
                vacancies: data.vacancies || 1,
                salaryRange: data.salaryRange || '₹4,00,000 - ₹7,00,000 P.A.',
                status: data.status || 'active',
            },
        });
    }
    static async getCandidates(companyId, filters) {
        const where = { companyId };
        if (filters?.jobOpeningId)
            where.jobOpeningId = filters.jobOpeningId;
        if (filters?.status && filters.status !== 'all')
            where.status = filters.status;
        const candidates = await prisma.candidate.findMany({
            where,
            include: { jobOpening: true },
            orderBy: { createdAt: 'desc' },
        });
        return candidates.map((c) => ({
            id: c.id,
            name: c.name,
            role: c.role,
            email: c.email,
            phone: c.phone,
            experience: c.experience,
            source: c.source,
            matchScore: c.matchScore,
            skills: Array.isArray(c.skills)
                ? c.skills
                : typeof c.skills === 'string'
                    ? (() => {
                        try {
                            const parsed = JSON.parse(c.skills);
                            return Array.isArray(parsed) ? parsed : [c.skills];
                        }
                        catch {
                            return [c.skills];
                        }
                    })()
                    : ['Core Manufacturing', 'Quality Standards'],
            status: c.status,
            aiRecommendation: c.aiRecommendation,
            avatar: c.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
            jobTitle: c.jobOpening?.title,
            jobDepartment: c.jobOpening?.department,
        }));
    }
    static async createCandidate(companyId, data) {
        return await prisma.candidate.create({
            data: {
                companyId,
                jobOpeningId: data.jobOpeningId || null,
                name: data.name,
                role: data.role,
                email: data.email,
                phone: data.phone || '+91 98765 43210',
                experience: data.experience || '3 Years',
                source: data.source || 'Direct Referral',
                matchScore: data.matchScore || 88,
                skills: data.skills || ['Production Planning', 'Machining Operations'],
                status: data.status || 'recommended',
                aiRecommendation: data.aiRecommendation || 'Candidate profiles high domain knowledge in precision manufacturing.',
                avatar: data.avatar || null,
            },
        });
    }
    static async updateCandidateStatus(companyId, candidateId, status) {
        return await prisma.candidate.update({
            where: { id: candidateId },
            data: { status },
        });
    }
}
