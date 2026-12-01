import { AuthenticatedUser } from '../middleware/auth.middleware.js';
export interface UploadDocBody {
    documentTypeId: string;
    title: string;
    documentNumber?: string;
    issueDate?: string;
    expiryDate?: string;
}
export interface ReplaceDocBody {
    title?: string;
    documentNumber?: string;
    issueDate?: string;
    expiryDate?: string;
}
export interface VerifyDocBody {
    status: 'VERIFIED' | 'REJECTED';
    rejectionReason?: string;
}
export interface FormattedEmployeeDoc {
    id: string;
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    documentTypeId: string;
    documentTypeName: string;
    documentTypeCode: string;
    title: string;
    documentNumber: string | null;
    issueDate: string | null;
    expiryDate: string | null;
    fileName: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    sizeFormatted: string;
    uploadedById: string | null;
    uploadedByRole: string;
    uploadedByName: string | null;
    status: 'PENDING' | 'VERIFIED' | 'REJECTED';
    rejectionReason: string | null;
    verifiedById: string | null;
    verifiedByName: string | null;
    verifiedAt: string | null;
    version: number;
    isExpired: boolean;
    isExpiringSoon: boolean;
    daysUntilExpiry: number | null;
    createdAt: string;
    updatedAt: string;
    downloadUrl: string;
    viewUrl: string;
    documentType: {
        id: string;
        name: string;
        code: string;
        isMandatory: boolean;
        hasExpiryDate: boolean;
        hasDocumentNumber: boolean;
        allowedFormats: string;
    };
}
export declare class EmployeeDocumentService {
    /**
     * Helper to check if caller has elevated document permission or HR/Admin role
     */
    static isElevated(user: AuthenticatedUser): boolean;
    /**
     * Resolve effective employee ID from param ('me' or specific ID)
     */
    static resolveEmployeeId(paramId: string, user: AuthenticatedUser): Promise<string>;
    /**
     * List all documents for an employee with type details, mandatory checklist, and expiry flags
     */
    static listEmployeeDocuments(companyId: string, targetEmployeeId: string, query?: {
        status?: string;
        typeId?: string;
        expiring?: string;
    }): Promise<{
        employee: {
            id: string;
            employeeCode: string;
            name: string;
            department: string;
            designation: string;
        };
        documents: FormattedEmployeeDoc[];
        mandatoryChecklist: {
            typeId: string;
            name: string;
            code: string;
            allowedFormats: string;
            hasDocumentNumber: boolean;
            hasExpiryDate: boolean;
            isUploaded: boolean;
            status: string;
            document: FormattedEmployeeDoc | null;
        }[];
        metrics: {
            totalDocuments: number;
            verifiedDocuments: number;
            pendingDocuments: number;
            rejectedDocuments: number;
            expiredDocuments: number;
            expiringSoonDocuments: number;
            mandatoryUploaded: number;
            mandatoryTotal: number;
            completionPercentage: number;
        };
    }>;
    /**
     * Upload a new document with strict magic number validation and size checking
     */
    static uploadDocument(companyId: string, targetEmployeeId: string, uploaderUser: AuthenticatedUser, file: Express.Multer.File, body: UploadDocBody, ipAddress?: string): Promise<{
        documentType: {
            code: string;
            description: string | null;
            createdAt: Date;
            id: string;
            name: string;
            companyId: string | null;
            updatedAt: Date;
            isActive: boolean;
            sortOrder: number;
            isMandatory: boolean;
            hasExpiryDate: boolean;
            hasDocumentNumber: boolean;
            allowedFormats: string;
        };
    } & {
        status: string;
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        fileName: string;
        mimeType: string;
        title: string;
        employeeId: string;
        rejectionReason: string | null;
        isDeleted: boolean;
        verifiedAt: Date | null;
        uploadedById: string | null;
        expiryDate: Date | null;
        documentTypeId: string;
        documentNumber: string | null;
        issueDate: Date | null;
        originalName: string;
        sizeBytes: number;
        storagePath: string;
        uploadedByRole: string;
        verifiedById: string | null;
        version: number;
        deletedAt: Date | null;
    }>;
    /**
     * Replace document file or edit metadata
     */
    static replaceDocument(companyId: string, targetEmployeeId: string, docId: string, uploaderUser: AuthenticatedUser, file?: Express.Multer.File, body?: ReplaceDocBody, ipAddress?: string): Promise<{
        documentType: {
            code: string;
            description: string | null;
            createdAt: Date;
            id: string;
            name: string;
            companyId: string | null;
            updatedAt: Date;
            isActive: boolean;
            sortOrder: number;
            isMandatory: boolean;
            hasExpiryDate: boolean;
            hasDocumentNumber: boolean;
            allowedFormats: string;
        };
    } & {
        status: string;
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        fileName: string;
        mimeType: string;
        title: string;
        employeeId: string;
        rejectionReason: string | null;
        isDeleted: boolean;
        verifiedAt: Date | null;
        uploadedById: string | null;
        expiryDate: Date | null;
        documentTypeId: string;
        documentNumber: string | null;
        issueDate: Date | null;
        originalName: string;
        sizeBytes: number;
        storagePath: string;
        uploadedByRole: string;
        verifiedById: string | null;
        version: number;
        deletedAt: Date | null;
    }>;
    /**
     * Soft delete a document
     */
    static softDeleteDocument(companyId: string, targetEmployeeId: string, docId: string, callerUser: AuthenticatedUser, ipAddress?: string): Promise<{
        success: boolean;
        message: string;
    }>;
    /**
     * Get document stream for authenticated download or inline preview
     */
    static getDocumentForDownload(companyId: string, callerUser: AuthenticatedUser, docId: string, targetEmployeeId?: string, ipAddress?: string): Promise<{
        doc: {
            employee: {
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
            createdAt: Date;
            id: string;
            companyId: string;
            updatedAt: Date;
            fileName: string;
            mimeType: string;
            title: string;
            employeeId: string;
            rejectionReason: string | null;
            isDeleted: boolean;
            verifiedAt: Date | null;
            uploadedById: string | null;
            expiryDate: Date | null;
            documentTypeId: string;
            documentNumber: string | null;
            issueDate: Date | null;
            originalName: string;
            sizeBytes: number;
            storagePath: string;
            uploadedByRole: string;
            verifiedById: string | null;
            version: number;
            deletedAt: Date | null;
        };
        fullPath: string;
    }>;
    /**
     * Verify or reject a document (HR Only)
     */
    static verifyDocument(companyId: string, docId: string, verifierUser: AuthenticatedUser, body: VerifyDocBody, ipAddress?: string): Promise<{
        documentType: {
            code: string;
            description: string | null;
            createdAt: Date;
            id: string;
            name: string;
            companyId: string | null;
            updatedAt: Date;
            isActive: boolean;
            sortOrder: number;
            isMandatory: boolean;
            hasExpiryDate: boolean;
            hasDocumentNumber: boolean;
            allowedFormats: string;
        };
    } & {
        status: string;
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        fileName: string;
        mimeType: string;
        title: string;
        employeeId: string;
        rejectionReason: string | null;
        isDeleted: boolean;
        verifiedAt: Date | null;
        uploadedById: string | null;
        expiryDate: Date | null;
        documentTypeId: string;
        documentNumber: string | null;
        issueDate: Date | null;
        originalName: string;
        sizeBytes: number;
        storagePath: string;
        uploadedByRole: string;
        verifiedById: string | null;
        version: number;
        deletedAt: Date | null;
    }>;
    /**
     * Get all active Document Types
     */
    static listDocumentTypes(companyId?: string): Promise<{
        code: string;
        description: string | null;
        createdAt: Date;
        id: string;
        name: string;
        companyId: string | null;
        updatedAt: Date;
        isActive: boolean;
        sortOrder: number;
        isMandatory: boolean;
        hasExpiryDate: boolean;
        hasDocumentNumber: boolean;
        allowedFormats: string;
    }[]>;
    /**
     * Create new Document Type (HR Only)
     */
    static createDocumentType(companyId: string, creatorUser: AuthenticatedUser, data: {
        name: string;
        code: string;
        description?: string;
        isMandatory?: boolean;
        hasExpiryDate?: boolean;
        hasDocumentNumber?: boolean;
        allowedFormats?: string;
        sortOrder?: number;
    }): Promise<{
        code: string;
        description: string | null;
        createdAt: Date;
        id: string;
        name: string;
        companyId: string | null;
        updatedAt: Date;
        isActive: boolean;
        sortOrder: number;
        isMandatory: boolean;
        hasExpiryDate: boolean;
        hasDocumentNumber: boolean;
        allowedFormats: string;
    }>;
    /**
     * Update Document Type (HR Only)
     */
    static updateDocumentType(companyId: string, typeId: string, updaterUser: AuthenticatedUser, data: {
        name?: string;
        description?: string;
        isMandatory?: boolean;
        hasExpiryDate?: boolean;
        hasDocumentNumber?: boolean;
        allowedFormats?: string;
        isActive?: boolean;
        sortOrder?: number;
    }): Promise<{
        code: string;
        description: string | null;
        createdAt: Date;
        id: string;
        name: string;
        companyId: string | null;
        updatedAt: Date;
        isActive: boolean;
        sortOrder: number;
        isMandatory: boolean;
        hasExpiryDate: boolean;
        hasDocumentNumber: boolean;
        allowedFormats: string;
    }>;
}
