export interface LetterPrefillResult {
    letterType: string;
    refNo: string;
    fields: Record<string, any>;
    missingRequired: string[];
}
export declare class LetterService {
    /**
     * Resolve private letters storage directory
     */
    static getStorageDir(): string;
    /**
     * Generates the next sequential reference number atomically
     */
    static getNextRefNo(companyId: string, letterType: string): Promise<string>;
    /**
     * Prefills letter fields from database records (Application, Candidate, Employee, Payroll helpers)
     */
    static getPrefill(companyId: string, letterType: string, applicationId?: string, employeeId?: string): Promise<LetterPrefillResult>;
    /**
     * Generates PDF letter on disk, stores GeneratedLetter row, and logs audit trail
     */
    static generateLetter(companyId: string, params: {
        type: 'offer' | 'appointment' | 'confirmation' | 'termination';
        applicationId?: string;
        employeeId?: string;
        fields: Record<string, any>;
    }, userId: string, meta?: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        fileName: string;
        payload: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        applicationId: string | null;
        letterType: string;
        refNo: string;
        fileUrl: string;
        version: number;
        generatedById: string | null;
    }>;
    /**
     * Retrieves letter generation history for an application or employee
     */
    static getLetters(companyId: string, filter: {
        applicationId?: string;
        employeeId?: string;
        letterType?: string;
    }): Promise<({
        employee: ({
            user: {
                status: string;
                id: string;
                companyId: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                phone: string | null;
                roleId: number;
                email: string;
                password: string;
                avatar: string | null;
                customPermissions: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
                lastLoginAt: Date | null;
            };
        } & {
            shift: string;
            status: string;
            workingSite: string;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            employeeCode: string;
            userId: string;
            departmentId: string | null;
            department: string;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            branch: string;
            workingSiteId: string | null;
            weeklyOff: string;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
            phone: string | null;
            shiftId: string | null;
            allowMobilePunch: boolean;
            panNumber: string | null;
            aadharNumber: string | null;
            uanNumber: string | null;
            esicNumber: string | null;
            drivingLicense: string | null;
            passportNumber: string | null;
            voterId: string | null;
            kycStatus: string;
            kycVerifiedAt: Date | null;
            kycVerifiedBy: string | null;
            probationMonths: number;
            probationStartDate: Date | null;
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        }) | null;
        application: ({
            jobOpening: {
                status: string;
                description: string | null;
                id: string;
                companyId: string;
                createdAt: Date;
                updatedAt: Date;
                title: string;
                department: string;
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
        } & {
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
        }) | null;
    } & {
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        fileName: string;
        payload: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        applicationId: string | null;
        letterType: string;
        refNo: string;
        fileUrl: string;
        version: number;
        generatedById: string | null;
    })[]>;
    /**
     * Authorizes and serves letter download
     */
    static getLetterForDownload(companyId: string, letterId: string, caller: {
        id: string;
        role: string;
        employeeId?: string;
    }, meta?: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        letter: any;
        filePath: string;
    }>;
}
