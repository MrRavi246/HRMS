export interface SubmitDARInput {
    date: string;
    tasksCompleted: Array<{
        id?: string;
        title: string;
        description?: string;
        hours: number;
        status: 'completed' | 'in_progress' | 'blocked';
        category?: string;
    }>;
    totalHoursWorked?: number;
    summary: string;
    challenges?: string;
    nextDayPlan?: string;
    attachments?: string[];
}
export declare class DARService {
    /**
     * Helper to determine if a date's 24-hour submission window (until 11:59:59 PM) is active
     */
    static isSubmissionWindowOpen(targetDateStr: string): {
        isOpen: boolean;
        isToday: boolean;
        closesAt: string;
    };
    /**
     * Submit or update an employee's Daily Activity Report (DAR)
     * Allowed throughout the 24-hour day until 11:59:59 PM
     */
    static submitDAR(companyId: string, employeeId: string, input: SubmitDARInput): Promise<{
        employee: {
            user: {
                name: string;
                email: string;
                avatar: string | null;
            };
        } & {
            shift: string;
            status: string;
            id: string;
            companyId: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            employeeCode: string;
            departmentId: string | null;
            department: string;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            branch: string;
            workingSite: string;
            workingSiteId: string | null;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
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
        };
    } & {
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        attachments: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        tasksCompleted: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        totalHoursWorked: number;
        summary: string;
        challenges: string | null;
        nextDayPlan: string | null;
        submittedAt: Date;
        reviewedById: string | null;
        reviewedByName: string | null;
        reviewedAt: Date | null;
        reviewRemarks: string | null;
    }>;
    /**
     * Get submitted DARs with filters
     */
    static getDARs(companyId: string, filters?: {
        date?: string;
        department?: string;
        employeeId?: string;
        status?: string;
    }): Promise<({
        employee: {
            user: {
                name: string;
                email: string;
                phone: string | null;
                avatar: string | null;
            };
        } & {
            shift: string;
            status: string;
            id: string;
            companyId: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            employeeCode: string;
            departmentId: string | null;
            department: string;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            branch: string;
            workingSite: string;
            workingSiteId: string | null;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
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
        };
    } & {
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        attachments: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        tasksCompleted: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        totalHoursWorked: number;
        summary: string;
        challenges: string | null;
        nextDayPlan: string | null;
        submittedAt: Date;
        reviewedById: string | null;
        reviewedByName: string | null;
        reviewedAt: Date | null;
        reviewRemarks: string | null;
    })[]>;
    /**
     * Get all active employees who have NOT yet submitted their DAR for the given date (Pending DARs)
     */
    static getPendingDARs(companyId: string, dateStr: string, filters?: {
        department?: string;
    }): Promise<{
        employeeId: string;
        employeeCode: string;
        name: string;
        email: string;
        phone: string | null;
        avatar: string | null;
        department: string;
        designation: string;
        branch: string;
        shift: string;
        reportingManager: string | null;
        status: string;
        date: string;
        windowIsOpen: boolean;
        cutoffTime: string;
    }[]>;
    /**
     * Get KPI metrics & submission summary for a specific date
     */
    static getDARSummary(companyId: string, dateStr: string): Promise<{
        date: string;
        totalExpected: number;
        submittedCount: number;
        pendingCount: number;
        reviewedCount: number;
        complianceRate: number;
        averageHours: number;
        isWindowOpen: boolean;
        isToday: boolean;
        cutoffTime: string;
    }>;
    /**
     * Review & acknowledge a DAR (HR / Super Admin)
     */
    static reviewDAR(companyId: string, id: string, reviewerId: string, reviewerName: string, status?: string, remarks?: string): Promise<import("../../prisma/generated/client/index.js").Prisma.BatchPayload>;
    /**
     * Send notification/reminder for pending DAR
     */
    static sendReminder(companyId: string, employeeId: string, dateStr: string, senderName: string): Promise<{
        success: boolean;
        message: string;
        employeeName: string;
        employeeCode: string;
    }>;
}
