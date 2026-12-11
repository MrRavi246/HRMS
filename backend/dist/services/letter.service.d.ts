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
        createdAt: Date;
        companyId: string;
        payload: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        updatedAt: Date;
        fileName: string;
        employeeId: string | null;
        applicationId: string | null;
        version: number;
        letterType: string;
        refNo: string;
        fileUrl: string;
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
                createdAt: Date;
                password: string;
                email: string;
                name: string;
                companyId: string;
                roleId: number;
                phone: string | null;
                avatar: string | null;
                customPermissions: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
                lastLoginAt: Date | null;
                updatedAt: Date;
            };
        } & {
            shift: string;
            status: string;
            id: string;
            confirmedAt: Date | null;
            probationEndDate: Date | null;
            joiningDate: Date;
            createdAt: Date;
            department: string;
            branch: string;
            companyId: string;
            userId: string;
            phone: string | null;
            updatedAt: Date;
            employeeCode: string;
            departmentId: string | null;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            workingSite: string;
            workingSiteId: string | null;
            weeklyOff: string;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            shiftId: string | null;
            payType: string;
            payTypeSource: string;
            alwaysPresent: boolean;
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
            confirmationStatus: string;
            sourceCandidateId: string | null;
        }) | null;
        application: ({
            candidate: {
                status: string;
                id: string;
                createdAt: Date;
                role: string;
                source: string;
                email: string;
                name: string;
                companyId: string;
                phone: string;
                avatar: string | null;
                updatedAt: Date;
                employeeId: string | null;
                createdById: string | null;
                totalExperienceYears: number | null;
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
            jobOpening: {
                status: string;
                description: string | null;
                id: string;
                createdAt: Date;
                department: string;
                companyId: string;
                updatedAt: Date;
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
            };
        } & {
            id: string;
            createdAt: Date;
            companyId: string;
            updatedAt: Date;
            rejectionReason: string | null;
            candidateId: string;
            stage: string;
            jobOpeningId: string;
            matchScore: number | null;
            shortlistedAt: Date | null;
            shortlistedById: string | null;
            callStatus: string;
            calledAt: Date | null;
            calledById: string | null;
            callNotes: string | null;
        }) | null;
    } & {
        id: string;
        createdAt: Date;
        companyId: string;
        payload: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        updatedAt: Date;
        fileName: string;
        employeeId: string | null;
        applicationId: string | null;
        version: number;
        letterType: string;
        refNo: string;
        fileUrl: string;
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
