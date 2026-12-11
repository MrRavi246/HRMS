export interface CreateAssetInput {
    name: string;
    category: string;
    serialNumber: string;
    assetCode?: string;
    employeeId?: string;
    warrantyExpiry?: string;
    status?: string;
}
export declare class AssetService {
    static getAssets(companyId: string, filters?: {
        employeeId?: string;
        category?: string;
        status?: string;
    }): Promise<{
        id: string;
        assetCode: string;
        name: string;
        category: string;
        serialNumber: string;
        status: string;
        assignedDate: string | null;
        warrantyExpiry: string;
        assignedToId: string | null;
        assignedTo: string;
        employeeCode: string | undefined;
        department: string | undefined;
        avatar: string | null | undefined;
    }[]>;
    static createAsset(companyId: string, input: CreateAssetInput, actorUser?: {
        id?: string;
        email?: string;
        role?: string;
    }): Promise<{
        employee: ({
            user: {
                name: string;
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
    } & {
        status: string;
        id: string;
        createdAt: Date;
        category: string;
        name: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string | null;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
    static assignAsset(companyId: string, assetId: string, employeeId: string | null, actorUser?: {
        id?: string;
        email?: string;
        role?: string;
    }): Promise<{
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
    } & {
        status: string;
        id: string;
        createdAt: Date;
        category: string;
        name: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string | null;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
    static updateStatus(companyId: string, assetId: string, status: string, actorUser?: {
        id?: string;
        email?: string;
        role?: string;
    }): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        category: string;
        name: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string | null;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
    static deleteAsset(companyId: string, assetId: string, actorUser?: {
        id?: string;
        email?: string;
        role?: string;
    }): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        category: string;
        name: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string | null;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
}
