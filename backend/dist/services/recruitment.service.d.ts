export declare class RecruitmentService {
    static getJobOpenings(companyId: string): Promise<{
        id: string;
        title: string;
        department: string;
        location: string;
        experience: string;
        vacancies: number;
        applicantsCount: number;
        status: string;
        salaryRange: string;
        createdAt: string;
    }[]>;
    static createJobOpening(companyId: string, data: any): Promise<{
        status: string;
        companyId: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        department: string;
        location: string;
        title: string;
        experience: string;
        vacancies: number;
        applicantsCount: number;
        salaryRange: string;
    }>;
    static getCandidates(companyId: string, filters?: {
        jobOpeningId?: string;
        status?: string;
    }): Promise<{
        id: string;
        name: string;
        role: string;
        email: string;
        phone: string;
        experience: string;
        source: string;
        matchScore: number;
        skills: string | number | true | import("../../prisma/generated/client/runtime/library.js").JsonObject | import("../../prisma/generated/client/runtime/library.js").JsonArray;
        status: string;
        aiRecommendation: string | null;
        avatar: string;
        jobTitle: string | undefined;
        jobDepartment: string | undefined;
    }[]>;
    static createCandidate(companyId: string, data: any): Promise<{
        status: string;
        companyId: string;
        role: string;
        email: string;
        name: string;
        id: string;
        phone: string;
        avatar: string | null;
        createdAt: Date;
        updatedAt: Date;
        experience: string;
        jobOpeningId: string | null;
        source: string;
        matchScore: number;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        aiRecommendation: string | null;
    }>;
    static updateCandidateStatus(companyId: string, candidateId: string, status: string): Promise<{
        status: string;
        companyId: string;
        role: string;
        email: string;
        name: string;
        id: string;
        phone: string;
        avatar: string | null;
        createdAt: Date;
        updatedAt: Date;
        experience: string;
        jobOpeningId: string | null;
        source: string;
        matchScore: number;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        aiRecommendation: string | null;
    }>;
}
