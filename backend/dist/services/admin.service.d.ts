import { AuditLogOptions } from './audit.service.js';
export declare class AdminService {
    static getUsers(companyId: string): Promise<{
        id: string;
        name: string;
        email: string;
        phone: string | null;
        avatar: string | null;
        status: string;
        role: string;
        role_name: string;
        role_id: number;
        role_display: string;
        custom_permissions: any;
        department: string;
        designation: string;
        employee_code: string;
        payType: any;
        payTypeSource: any;
        created_at: string;
    }[]>;
    static createUser(companyId: string, payload: {
        name: string;
        email: string;
        password: string;
        role_name: string;
        phone?: string;
        department?: string;
        designation?: string;
        branch?: string;
        reporting_manager?: string;
        reportingManager?: string;
        reportingManagerName?: string;
        reportingManagerId?: string;
        reporting_manager_id?: string;
        allowMobilePunch?: boolean;
        effectiveFromMonth?: string;
        monthlyCtc?: number;
        grossSalary?: number;
        payTypeOverride?: 'monthly' | 'daily_wage';
        payTypeChangeReason?: string;
    }, adminUser: {
        id: string;
        email: string;
    }, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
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
        employee: {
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
        };
        roleName: string;
    }>;
    static createBulkUsers(companyId: string, employees: Array<{
        name: string;
        email: string;
        password?: string;
        role_name?: string;
        phone?: string;
        department?: string;
        designation?: string;
        branch?: string;
        reporting_manager?: string;
        reportingManager?: string;
        reportingManagerName?: string;
        reportingManagerId?: string;
        reporting_manager_id?: string;
        employee_code?: string;
        allowMobilePunch?: boolean;
    }>, adminUser: {
        id: string;
        email: string;
    }, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        createdCount: number;
        errors: {
            email: string;
            reason: string;
        }[];
        total: number;
    }>;
    static createDepartment(companyId: string, payload: {
        name: string;
        code: string;
        hodName?: string;
        hodDesignation?: string;
        membersCount?: number;
    }, adminUser: {
        id: string;
        email: string;
    }, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        code: string;
        status: string;
        id: string;
        createdAt: Date;
        name: string;
        companyId: string;
        updatedAt: Date;
        hodName: string | null;
        hodDesignation: string | null;
        membersCount: number;
        budget: string | null;
    }>;
    static toggleUserStatus(companyId: string, targetUserId: string, adminUserId: string, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        role: {
            description: string | null;
            id: number;
            createdAt: Date;
            name: string;
            updatedAt: Date;
            displayName: string;
            permissions: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
        };
    } & {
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
    }>;
    static getRoles(): Promise<{
        id: number;
        name: string;
        displayName: string;
        description: string | null;
        permissions: import("../../prisma/generated/client/runtime/library.js").JsonValue;
    }[]>;
    static updateUserRoleAndPermissions(companyId: string, targetUserId: string, payload: {
        role_name?: string;
        role_id?: number;
        permissions?: Record<string, boolean>;
    }, adminUser: {
        id: string;
        email: string;
        role: string;
    }, meta: {
        ipAddress?: string;
        userAgent?: string;
    }): Promise<{
        id: string;
        name: string;
        email: string;
        phone: string | null;
        avatar: string | null;
        status: string;
        role: string;
        role_name: string;
        role_id: number;
        role_display: string;
        custom_permissions: any;
        department: string;
        designation: string;
        employee_code: string;
        created_at: string;
    }>;
    static getDepartments(companyId: string): Promise<{
        id: string;
        name: string;
        code: string;
        hod: string;
        hodDesignation: string;
        membersCount: number;
        status: string;
    }[]>;
    static getOrgHierarchy(companyId: string): Promise<{
        id: string;
        name: string;
        title: string;
        department: string;
        avatar: string;
        teamSize: number;
        topLevelLeaders: {
            id: string;
            code: string;
            name: string;
            title: string;
            department: string;
            avatar: string;
        }[];
        children: {
            id: string;
            name: string;
            title: string;
            department: string;
            avatar: string;
            teamSize: number;
        }[];
    }>;
    static getAuditLogs(companyId: string, options?: AuditLogOptions, viewerUser?: {
        role?: string;
        id?: string;
    }): Promise<{
        id: string;
        event: string;
        category: string;
        action: string;
        summary: any;
        target_type: any;
        target_id: any;
        target_name: any;
        result: any;
        source: string;
        actor_id: string | null;
        actor_name: any;
        actor_email: string | null;
        actor_avatar: string | null;
        actor_role: any;
        actorName: any;
        actorRole: any;
        details: any;
        ip_address: string;
        user_agent: string | null;
        diff: any;
        metadata: any;
        reason: any;
        created_at: string;
    }[] | {
        logs: {
            id: string;
            event: string;
            category: string;
            action: string;
            summary: any;
            target_type: any;
            target_id: any;
            target_name: any;
            result: any;
            source: string;
            actor_id: string | null;
            actor_name: any;
            actor_email: string | null;
            actor_avatar: string | null;
            actor_role: any;
            actorName: any;
            actorRole: any;
            details: any;
            ip_address: string;
            user_agent: string | null;
            diff: any;
            metadata: any;
            reason: any;
            created_at: string;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    static getAuditStats(companyId: string): Promise<{
        totalLogs: number;
        todayLogs: number;
        securityEvents: number;
        failedEvents: number;
        attendanceModifications: number;
        employeeActions: number;
        leaveActions: number;
        payrollActions: number;
    }>;
    private static matchesBranch;
    private static syncBranchEmployees;
    static getBranches(companyId: string): Promise<{
        id: string;
        code: string;
        name: string;
        address: string | null;
        city: string | null;
        state: string | null;
        country: string;
        timezone: string;
        geofenceLat: number | null;
        geofenceLng: number | null;
        geofenceRadius: number;
        status: string;
        weeklyOff: string;
        employeeCount: number;
        holidayCount: number;
        createdAt: string;
    }[]>;
    static createBranch(companyId: string, payload: {
        code: string;
        name: string;
        address?: string;
        city?: string;
        state?: string;
        timezone?: string;
        geofenceLat?: number;
        geofenceLng?: number;
        geofenceRadius?: number;
        weeklyOff?: string;
    }): Promise<{
        code: string;
        status: string;
        id: string;
        createdAt: Date;
        name: string;
        companyId: string;
        updatedAt: Date;
        weeklyOff: string;
        address: string | null;
        city: string | null;
        state: string | null;
        country: string;
        timezone: string;
        geofenceLat: number | null;
        geofenceLng: number | null;
        geofenceRadius: number;
    }>;
    static updateBranch(companyId: string, branchId: string, payload: {
        code?: string;
        name?: string;
        address?: string;
        city?: string;
        state?: string;
        timezone?: string;
        geofenceLat?: number;
        geofenceLng?: number;
        geofenceRadius?: number;
        weeklyOff?: string;
        status?: string;
    }): Promise<{
        syncedEmployeesCount: number;
        code: string;
        status: string;
        id: string;
        createdAt: Date;
        name: string;
        companyId: string;
        updatedAt: Date;
        weeklyOff: string;
        address: string | null;
        city: string | null;
        state: string | null;
        country: string;
        timezone: string;
        geofenceLat: number | null;
        geofenceLng: number | null;
        geofenceRadius: number;
    }>;
    static deleteBranch(companyId: string, branchId: string): Promise<{
        success: boolean;
        message: string;
    }>;
    static getBranchEmployees(companyId: string, branchId: string): Promise<{
        id: string;
        employee_code: string;
        name: string;
        email: string;
        avatar: string | null;
        department: string;
        designation: string;
        branch: string;
        branchId: string;
        phone: string;
        shift: string;
        status: string;
        weeklyOff: string;
        allowMobilePunch: boolean;
        role: string;
        joining_date: string;
    }[]>;
    static getDesignations(companyId: string): Promise<{
        id: string;
        code: string;
        title: string;
        level: number;
        departmentId: string | null;
        departmentName: string;
        employeeCount: number;
        status: string;
        createdAt: string;
    }[]>;
    static createDesignation(companyId: string, payload: {
        code: string;
        title: string;
        departmentId?: string;
        level?: number;
        description?: string;
    }): Promise<{
        code: string;
        status: string;
        description: string | null;
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        departmentId: string | null;
        title: string;
        level: number;
    }>;
    private static settingsStore;
    static getSettings(companyId: string): Promise<any>;
    static updateSettings(companyId: string, settings: any, adminUser?: {
        id: string;
        email: string;
    }): Promise<any>;
}
