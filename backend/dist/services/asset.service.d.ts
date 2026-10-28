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
    static createAsset(companyId: string, input: CreateAssetInput): Promise<{
        employee: ({
            user: {
                name: string;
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
    } & {
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        category: string;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
    static assignAsset(companyId: string, assetId: string, employeeId: string | null): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        category: string;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
    static updateStatus(companyId: string, assetId: string, status: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        category: string;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
    static deleteAsset(companyId: string, assetId: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        category: string;
        assetCode: string;
        serialNumber: string;
        assignedDate: Date | null;
        warrantyExpiry: Date | null;
    }>;
}
