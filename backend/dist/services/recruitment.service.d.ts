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
        description: string | null;
        createdAt: string;
        updatedAt: string;
    }[]>;
    /**
     * Creates a new job opening.
     */
    static createJobOpening(companyId: string, data: any): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        department: string;
        title: string;
        location: string;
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
     * Updates an existing job opening.
     */
    static updateJobOpening(companyId: string, jobId: string, data: any): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        department: string;
        title: string;
        location: string;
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
        phone: string;
        email: string;
        avatar: string | null;
        role: string;
        employeeId: string | null;
        createdById: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        phoneNormalized: string | null;
        currentDesignation: string | null;
        currentLocation: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseStatus: string;
        parseConfidence: number | null;
        parseNotes: string | null;
        needsReview: boolean;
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
        phone: string;
        email: string;
        avatar: string | null;
        role: string;
        employeeId: string | null;
        createdById: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        phoneNormalized: string | null;
        currentDesignation: string | null;
        currentLocation: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseStatus: string;
        parseConfidence: number | null;
        parseNotes: string | null;
        needsReview: boolean;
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
        phone: string;
        email: string;
        avatar: string | null;
        role: string;
        employeeId: string | null;
        createdById: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        phoneNormalized: string | null;
        currentDesignation: string | null;
        currentLocation: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseStatus: string;
        parseConfidence: number | null;
        parseNotes: string | null;
        needsReview: boolean;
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
        phone: string;
        email: string;
        avatar: string | null;
        role: string;
        employeeId: string | null;
        createdById: string | null;
        totalExperienceYears: number | null;
        source: string;
        education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        experience: string;
        skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        jobOpeningId: string | null;
        phoneNormalized: string | null;
        currentDesignation: string | null;
        currentLocation: string | null;
        currentCtc: number | null;
        expectedCtc: number | null;
        noticePeriodDays: number | null;
        resumeFileName: string | null;
        resumeFileHash: string | null;
        resumeText: string | null;
        parseStatus: string;
        parseConfidence: number | null;
        parseNotes: string | null;
        needsReview: boolean;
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
     * Super Admin & HR Manager have global access.
     * Regular employees (interviewer panelists) have access ONLY if they are assigned
     * to a non-cancelled interview for this candidate.
     */
    static getResumeFile(companyId: string, userId: string, candidateId: string, userRole?: string): Promise<{
        filePath: string;
        mimeType: string;
        downloadName: string;
    }>;
    /**
     * Bulk shortlists candidates for a job opening.
     */
    static shortlistCandidates(companyId: string, userId: string, jobId: string, candidateIds: string[]): Promise<{
        shortlistedCount: number;
        results: {
            candidateId: string;
            applicationId: string;
            matchScore: number;
            result: "shortlisted" | "already_shortlisted";
        }[];
    }>;
    /**
     * Updates call status, timestamp, and notes on an application.
     */
    static updateApplicationCallStatus(companyId: string, userId: string, applicationId: string, data: {
        callStatus: string;
        calledAt?: string | null;
        notes?: string | null;
    }): Promise<{
        canScheduleInterview: boolean;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        rejectionReason: string | null;
        candidateId: string;
        jobOpeningId: string;
        matchScore: number | null;
        stage: string;
        shortlistedAt: Date | null;
        shortlistedById: string | null;
        callStatus: string;
        calledAt: Date | null;
        calledById: string | null;
        callNotes: string | null;
    }>;
    /**
     * Generic stage update with strict state machine validation.
     */
    static updateApplicationStage(companyId: string, userId: string, applicationId: string, data: {
        stage: string;
        rejectionReason?: string | null;
        notes?: string | null;
    }): Promise<{
        canScheduleInterview: boolean;
        jobOpening: {
            status: string;
            description: string | null;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            department: string;
            title: string;
            location: string;
            experience: string;
            vacancies: number;
            applicantsCount: number;
            salaryRange: string;
            requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
            preferredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
            minExperienceYears: number | null;
            maxExperienceYears: number | null;
            educationRequired: string | null;
        };
        candidate: {
            status: string;
            id: string;
            companyId: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            phone: string;
            email: string;
            avatar: string | null;
            role: string;
            employeeId: string | null;
            createdById: string | null;
            totalExperienceYears: number | null;
            source: string;
            education: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
            experience: string;
            skills: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
            jobOpeningId: string | null;
            phoneNormalized: string | null;
            currentDesignation: string | null;
            currentLocation: string | null;
            currentCtc: number | null;
            expectedCtc: number | null;
            noticePeriodDays: number | null;
            resumeFileName: string | null;
            resumeFileHash: string | null;
            resumeText: string | null;
            parseStatus: string;
            parseConfidence: number | null;
            parseNotes: string | null;
            needsReview: boolean;
            matchScore: number;
            aiRecommendation: string | null;
            isArchived: boolean;
        };
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        rejectionReason: string | null;
        candidateId: string;
        jobOpeningId: string;
        matchScore: number | null;
        stage: string;
        shortlistedAt: Date | null;
        shortlistedById: string | null;
        callStatus: string;
        calledAt: Date | null;
        calledById: string | null;
        callNotes: string | null;
    } | {
        canScheduleInterview: boolean;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        rejectionReason: string | null;
        candidateId: string;
        jobOpeningId: string;
        matchScore: number | null;
        stage: string;
        shortlistedAt: Date | null;
        shortlistedById: string | null;
        callStatus: string;
        calledAt: Date | null;
        calledById: string | null;
        callNotes: string | null;
    }>;
    /**
     * Retrieves all applications for a job opening (for the pipeline board).
     */
    static getJobApplications(companyId: string, jobId: string, filters?: {
        stage?: string;
        callStatus?: string;
    }): Promise<{
        id: string;
        candidateId: string;
        jobOpeningId: string;
        stage: string;
        shortlistedAt: string | null;
        shortlistedById: string | null;
        shortlistedByName: string | null;
        callStatus: string;
        calledAt: string | null;
        calledById: string | null;
        calledByName: string | null;
        callNotes: string | null;
        rejectionReason: string | null;
        matchScore: number;
        canScheduleInterview: boolean;
        candidate: {
            id: string;
            name: string;
            role: string;
            email: string;
            phone: string;
            experience: string;
            totalExperienceYears: number | null;
            currentDesignation: string | null;
            currentLocation: string | null;
            skills: string[];
            avatar: string | null;
            resumeFileName: string | null;
            hasResume: boolean;
            status: string;
        };
        latestInterview: {
            id: string;
            round: number;
            roundName: string | null;
            scheduledAt: string;
            mode: string;
            status: string;
        } | null;
        createdAt: string;
        updatedAt: string;
    }[]>;
    /**
     * Retrieves activity timeline and all applications for a candidate modal.
     */
    static getCandidateActivities(companyId: string, candidateId: string): Promise<{
        candidateId: string;
        candidateName: string;
        applications: {
            id: string;
            jobOpeningId: string;
            jobTitle: string;
            jobDepartment: string;
            stage: string;
            callStatus: string;
            matchScore: number | null;
            createdAt: string;
        }[];
        activities: {
            id: string;
            applicationId: string | null;
            type: string;
            fromStage: string | null;
            toStage: string | null;
            note: string | null;
            performedById: string | null;
            performedByName: string;
            createdAt: string;
        }[];
    }>;
    /**
     * Records candidate decision for an offer ('offer_accepted' or 'offer_declined').
     */
    static recordOfferDecision(companyId: string, applicationId: string, decision: 'offer_accepted' | 'offer_declined', reason?: string, userId?: string): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        rejectionReason: string | null;
        candidateId: string;
        jobOpeningId: string;
        matchScore: number | null;
        stage: string;
        shortlistedAt: Date | null;
        shortlistedById: string | null;
        callStatus: string;
        calledAt: Date | null;
        calledById: string | null;
        callNotes: string | null;
    }>;
    /**
     * Completes hiring for an accepted candidate in an atomic transaction:
     * Creates User, Employee (on 3-month probation), SalaryStructure, EmployeeMaster, and LeaveBalance (allocated: 0),
     * sets Candidate.employeeId, transitions stage to 'hired', and logs CandidateActivity + AuditLog.
     */
    static completeHiring(companyId: string, applicationId: string, hiringDetails: {
        joiningDate?: string;
        department?: string;
        designation?: string;
        branch?: string;
        workingSite?: string;
        shift?: string;
        reportingManagerId?: string;
        reportingManagerName?: string;
        employeeCode?: string;
        probationMonths?: number;
        ctc?: number;
        basicSalary?: number;
        grossSalary?: number;
        hra?: number;
        conveyance?: number;
        specialAllowance?: number;
        roleId?: number;
        officialEmail?: string;
        password?: string;
        pfApplicable?: boolean;
        ptApplicable?: boolean;
        bankName?: string;
        accountNumber?: string;
        ifscCode?: string;
    }, userId: string, meta?: any): Promise<{
        success: boolean;
        message: string;
        employee: {
            id: string;
            employeeCode: string;
            name: string;
            email: string;
            department: string;
            designation: string;
            joiningDate: string;
            probationEndDate: string | undefined;
            confirmationStatus: string;
        };
    }>;
}
