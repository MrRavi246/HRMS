export interface CandidateListFilters {
    search?: string;
    skill?: string;
    minExp?: number | string;
    maxExp?: number | string;
    location?: string;
    parseStatus?: string;
    needsReview?: boolean | string;
    jobOpeningId?: string;
    status?: string;
    includeArchived?: boolean | string;
    page?: number | string;
    limit?: number | string;
}
export interface BulkUploadOptions {
    jobOpeningId?: string;
    onDuplicate?: 'skip' | 'update';
}
export interface BulkUploadFileResult {
    fileName: string;
    result: 'created' | 'duplicate' | 'failed';
    candidateId?: string;
    duplicateOfCandidateId?: string;
    parseStatus?: 'parsed' | 'partial' | 'failed' | 'manual';
    confidence?: number;
    missingFields?: string[];
    error?: string;
}
export declare class RecruitmentService {
    /**
     * Retrieves all job openings for the given company.
     */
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
        requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        preferredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        minExperienceYears: number | null;
        maxExperienceYears: number | null;
        educationRequired: string | null;
        createdAt: string;
        updatedAt: string;
    }[]>;
    /**
     * Creates a new job opening.
     */
    static createJobOpening(companyId: string, data: any): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        department: string;
        location: string;
        title: string;
        experience: string;
        vacancies: number;
        applicantsCount: number;
        salaryRange: string;
        requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        preferredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        minExperienceYears: number | null;
        maxExperienceYears: number | null;
        educationRequired: string | null;
    }>;
    /**
     * Retrieves candidates with multi-faceted search, filters, pagination, and talent pool fields.
     */
    static getCandidates(companyId: string, filters?: CandidateListFilters): Promise<{
        candidates: {
            id: string;
            name: string;
            role: string;
            email: string;
            phone: string;
            phoneNormalized: string | null;
            experience: string;
            totalExperienceYears: number | null;
            currentDesignation: string | null;
            currentLocation: string | null;
            source: string;
            matchScore: number;
            skills: string[];
            education: any[];
            currentCtc: number | null;
            expectedCtc: number | null;
            noticePeriodDays: number | null;
            status: string;
            parseStatus: string;
            parseConfidence: number | null;
            parseNotes: string | null;
            needsReview: boolean;
            resumeFileName: string | null;
            hasResume: boolean;
            isArchived: boolean;
            aiRecommendation: string | null;
            avatar: string;
            jobTitle: string | undefined;
            jobDepartment: string | undefined;
            jobOpeningId: string | null;
            createdAt: string;
            updatedAt: string;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Creates a manual candidate profile.
     */
    static createCandidate(companyId: string, data: any): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        email: string;
        phone: string;
        role: string;
        employeeId: string | null;
        avatar: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        createdById: string | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        parseStatus: string;
        needsReview: boolean;
        currentLocation: string | null;
        currentDesignation: string | null;
        phoneNormalized: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseConfidence: number | null;
        parseNotes: string | null;
        matchScore: number;
        aiRecommendation: string | null;
        isArchived: boolean;
    }>;
    /**
     * Updates an existing candidate's parsed fields.
     */
    static updateCandidate(companyId: string, candidateId: string, data: any): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        email: string;
        phone: string;
        role: string;
        employeeId: string | null;
        avatar: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        createdById: string | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        parseStatus: string;
        needsReview: boolean;
        currentLocation: string | null;
        currentDesignation: string | null;
        phoneNormalized: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseConfidence: number | null;
        parseNotes: string | null;
        matchScore: number;
        aiRecommendation: string | null;
        isArchived: boolean;
    }>;
    /**
     * Updates candidate status and synchronized active JobApplication stage.
     */
    static updateCandidateStatus(companyId: string, candidateId: string, status: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        email: string;
        phone: string;
        role: string;
        employeeId: string | null;
        avatar: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        createdById: string | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        parseStatus: string;
        needsReview: boolean;
        currentLocation: string | null;
        currentDesignation: string | null;
        phoneNormalized: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseConfidence: number | null;
        parseNotes: string | null;
        matchScore: number;
        aiRecommendation: string | null;
        isArchived: boolean;
    }>;
    /**
     * Archives or unarchives a candidate (soft-delete).
     */
    static setCandidateArchived(companyId: string, candidateId: string, isArchived?: boolean): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        email: string;
        phone: string;
        role: string;
        employeeId: string | null;
        avatar: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        createdById: string | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        parseStatus: string;
        needsReview: boolean;
        currentLocation: string | null;
        currentDesignation: string | null;
        phoneNormalized: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseConfidence: number | null;
        parseNotes: string | null;
        matchScore: number;
        aiRecommendation: string | null;
        isArchived: boolean;
    }>;
    /**
     * Bulk upload resumes with sequential processing, SHA-256 hash deduplication,
     * heuristic field extraction, and audit trail logging.
     */
    static bulkUploadResumes(companyId: string, userId: string, files: Express.Multer.File[], options?: BulkUploadOptions): Promise<{
        summary: {
            total: number;
            created: number;
            duplicate: number;
            failed: number;
        };
        results: BulkUploadFileResult[];
    }>;
    /**
     * Retrieves secure file path for inline resume viewing.
     */
    static getResumeFile(companyId: string, userId: string, candidateId: string): Promise<{
        filePath: string;
        mimeType: string;
        downloadName: string;
    }>;
}
