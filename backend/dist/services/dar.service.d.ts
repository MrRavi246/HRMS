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
    isDraft?: boolean;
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
     * Submit, update, or revise an employee's Daily Activity Report (DAR)
     * Handles: new submission, update of existing, revision of rejected, and draft saves
     */
    static submitDAR(companyId: string, employeeId: string, input: SubmitDARInput): Promise<{
        employee: {
            user: {
                email: string;
                name: string;
                avatar: string | null;
            };
        } & {
            shift: string;
            status: string;
            createdAt: Date;
            id: string;
            department: string;
            branch: string;
            companyId: string;
            userId: string;
            phone: string | null;
            updatedAt: Date;
            weeklyOff: string;
            workingSite: string;
            employeeCode: string;
            departmentId: string | null;
            designationId: string | null;
            designation: string;
            branchId: string | null;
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
            probationMonths: number;
            probationStartDate: Date | null;
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        };
    } & {
        status: string;
        date: Date;
        createdAt: Date;
        id: string;
        summary: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        rejectionReason: string | null;
        attachments: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        submittedAt: Date;
        tasksCompleted: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        totalHoursWorked: number;
        challenges: string | null;
        nextDayPlan: string | null;
        reviewedById: string | null;
        reviewedByName: string | null;
        reviewedAt: Date | null;
        reviewRemarks: string | null;
        revisionCount: number;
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
                email: string;
                name: string;
                phone: string | null;
                avatar: string | null;
            };
        } & {
            shift: string;
            status: string;
            createdAt: Date;
            id: string;
            department: string;
            branch: string;
            companyId: string;
            userId: string;
            phone: string | null;
            updatedAt: Date;
            weeklyOff: string;
            workingSite: string;
            employeeCode: string;
            departmentId: string | null;
            designationId: string | null;
            designation: string;
            branchId: string | null;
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
            probationMonths: number;
            probationStartDate: Date | null;
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        };
    } & {
        status: string;
        date: Date;
        createdAt: Date;
        id: string;
        summary: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        rejectionReason: string | null;
        attachments: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        submittedAt: Date;
        tasksCompleted: import("../../prisma/generated/client/runtime/library.js").JsonValue;
        totalHoursWorked: number;
        challenges: string | null;
        nextDayPlan: string | null;
        reviewedById: string | null;
        reviewedByName: string | null;
        reviewedAt: Date | null;
        reviewRemarks: string | null;
        revisionCount: number;
    })[]>;
    /**
     * Get all active employees who have NOT yet submitted their DAR for the given date
     * Excludes employees on approved leave and accounts for company holidays
     */
    static getPendingDARs(companyId: string, dateStr: string, filters?: {
        department?: string;
    }): Promise<{
        isHoliday: boolean;
        holidayName: string;
        holidayType: string;
        employees: never[];
        onLeaveCount?: undefined;
    } | {
        isHoliday: boolean;
        holidayName: null;
        holidayType: null;
        employees: {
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
        }[];
        onLeaveCount: number;
    }>;
    /**
     * Get KPI metrics & submission summary for a specific date
     */
    static getDARSummary(companyId: string, dateStr: string): Promise<{
        date: string;
        totalExpected: number;
        totalWorkforce: number;
        submittedCount: number;
        pendingCount: number;
        reviewedCount: number;
        approvedCount: number;
        rejectedCount: number;
        onLeaveCount: number;
        complianceRate: number;
        averageHours: number;
        isWindowOpen: boolean;
        isToday: boolean;
        cutoffTime: string;
        isHoliday: boolean;
        holidayName: string | null;
    }>;
    /**
     * Review & acknowledge a DAR (HR / Super Admin)
     */
    static reviewDAR(companyId: string, id: string, reviewerId: string, reviewerName: string, status?: string, remarks?: string): Promise<{
        success: boolean;
    }>;
    /**
     * Reject a DAR and send it back to the employee for revision
     */
    static rejectDAR(companyId: string, id: string, reviewerId: string, reviewerName: string, rejectionReason: string): Promise<{
        success: boolean;
    }>;
    /**
     * Send notification/reminder for pending DAR via Socket
     */
    static sendReminder(companyId: string, employeeId: string, dateStr: string, senderName: string): Promise<{
        success: boolean;
        message: string;
        employeeName: string;
        employeeCode: string;
    }>;
    /**
     * Get DAR compliance trends for a date range (weekly/monthly analytics)
     */
    static getDARTrends(companyId: string, startDate: string, endDate: string, groupBy?: 'day' | 'department'): Promise<{
        groupBy: string;
        startDate: string;
        endDate: string;
        data: {
            avgHours: number;
            submitted: number;
            reviewed: number;
            approved: number;
            rejected: number;
            totalHours: number;
            department: string;
        }[];
        totalWorkforce?: undefined;
    } | {
        groupBy: string;
        startDate: string;
        endDate: string;
        totalWorkforce: number;
        data: {
            complianceRate: number;
            avgHours: number;
            submitted: number;
            reviewed: number;
            approved: number;
            rejected: number;
            late: number;
            totalHours: number;
            date: string;
        }[];
    }>;
}
