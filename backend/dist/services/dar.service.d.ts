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
export interface GetDARsFilter {
    date?: string;
    startDate?: string;
    endDate?: string;
    department?: string;
    employeeId?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
    allowedEmployeeIds?: string[] | null;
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
     * Resolve reporting manager's User ID for an employee (to route real-time socket events)
     */
    private static resolveManagerUserId;
    /**
     * Submit, update, or revise an employee's Daily Activity Report (DAR)
     * Identity is strictly derived from the authenticated caller's employee profile.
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
     * Get single DAR by ID with company scoping
     */
    static getDARById(companyId: string, id: string): Promise<{
        date: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        avatar: string | null;
        phone: string | null;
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
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        };
        status: string;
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
    } | null>;
    /**
     * Get submitted DARs with role scoping, filters, search, and pagination
     */
    static getDARs(companyId: string, filters?: GetDARsFilter): Promise<{
        date: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        avatar: string | null;
        phone: string | null;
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
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        };
        status: string;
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
    }[]>;
    /**
     * Get all active employees who have NOT yet submitted their DAR for the given date.
     * Scoped to allowedEmployeeIds for managers.
     */
    static getPendingDARs(companyId: string, dateStr: string, filters?: {
        department?: string;
        allowedEmployeeIds?: string[] | null;
    }): Promise<{
        isHoliday: boolean;
        holidayName: string;
        holidayType: string;
        employees: never[];
        onLeaveCount: number;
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
     * Get KPI metrics & submission summary for a specific date, scoped by role
     */
    static getDARSummary(companyId: string, dateStr: string, options?: {
        isSelfOnly?: boolean;
        selfEmployeeId?: string | null;
        allowedEmployeeIds?: string[] | null;
    }): Promise<{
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
        holidayName: null;
        myReport: {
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
        } | null;
    } | {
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
        myReport?: undefined;
    }>;
    /**
     * Review & acknowledge a DAR (HR / Super Admin / Department Manager for team members)
     * Self-review is strictly forbidden.
     */
    static reviewDAR(companyId: string, id: string, reviewerId: string, reviewerName: string, reviewerRole: string, status?: string, remarks?: string, allowedEmployeeIds?: string[] | null, selfEmployeeId?: string | null): Promise<{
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
     * Reject a DAR and send it back to the employee for revision
     * Self-rejection is strictly forbidden.
     */
    static rejectDAR(companyId: string, id: string, reviewerId: string, reviewerName: string, reviewerRole: string, rejectionReason: string, allowedEmployeeIds?: string[] | null, selfEmployeeId?: string | null): Promise<{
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
     * Send notification/reminder for pending DAR via Socket
     */
    static sendReminder(companyId: string, employeeId: string, dateStr: string, senderName: string, callerRole: string, allowedEmployeeIds?: string[] | null, selfEmployeeId?: string | null): Promise<{
        success: boolean;
        message: string;
        employeeName: string;
        employeeCode: string;
    }>;
    /**
     * Get DAR compliance trends for a date range (weekly/monthly analytics)
     */
    static getDARTrends(companyId: string, startDate: string, endDate: string, groupBy?: 'day' | 'department', allowedEmployeeIds?: string[] | null): Promise<{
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
