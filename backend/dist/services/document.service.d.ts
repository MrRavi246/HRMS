export interface UploadDocumentParams {
    employeeId?: string;
    title: string;
    category: string;
    subCategory?: string;
    expiryDate?: string;
    verificationStatus?: string;
}
export declare class DocumentService {
    /**
     * Register an uploaded document into the database
     */
    static uploadDocument(companyId: string, file: Express.Multer.File, params: UploadDocumentParams, uploaderId?: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        category: string;
        title: string;
        subCategory: string | null;
        filePath: string;
        fileName: string;
        fileType: string;
        fileSize: number;
        uploadedById: string | null;
        expiryDate: Date | null;
        verificationStatus: string;
        verifiedAt: Date | null;
        verifiedBy: string | null;
    }>;
    /**
     * Get documents filtered by company, employee, or category
     */
    static getDocuments(companyId: string, employeeId?: string, category?: string): Promise<{
        id: string;
        title: string;
        category: string;
        subCategory: string | null;
        fileName: string;
        filePath: string;
        fileUrl: string;
        fileType: string;
        fileSizeFormatted: string;
        employeeId: string | null;
        employeeName: string;
        employeeCode: string;
        verificationStatus: string;
        verifiedAt: string | null;
        verifiedBy: string | null;
        expiryDate: string | null;
        createdAt: string;
    }[]>;
    /**
     * Delete a document and its physical file
     */
    static deleteDocument(companyId: string, id: string): Promise<{
        success: boolean;
    }>;
    /**
     * Verify or reject a compliance document
     */
    static verifyDocument(companyId: string, id: string, status: 'verified' | 'rejected' | 'pending', verifierName?: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string | null;
        category: string;
        title: string;
        subCategory: string | null;
        filePath: string;
        fileName: string;
        fileType: string;
        fileSize: number;
        uploadedById: string | null;
        expiryDate: Date | null;
        verificationStatus: string;
        verifiedAt: Date | null;
        verifiedBy: string | null;
    }>;
    /**
     * Generates a sleek, high-fidelity SVG visual document/receipt placeholder voucher
     * when an uploaded physical asset is archived or missing from server disk.
     */
    static generatePlaceholderSvg(title: string, category: string, fileName?: string): string;
    /**
     * Get document for download or streaming view
     */
    static getDocumentForDownload(companyId: string, id: string): Promise<{
        doc: {
            status: string;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            employeeId: string | null;
            category: string;
            title: string;
            subCategory: string | null;
            filePath: string;
            fileName: string;
            fileType: string;
            fileSize: number;
            uploadedById: string | null;
            expiryDate: Date | null;
            verificationStatus: string;
            verifiedAt: Date | null;
            verifiedBy: string | null;
        };
        fullPath: string;
        isFallback: boolean;
    }>;
    /**
     * Dynamic Corporate HR Document Template Generator
     * Generates official HTML documents for Offer, Appointment, Relieving, and Experience Letters
     */
    static generateLetterTemplate(templateType: 'offer' | 'appointment' | 'relieving' | 'experience', vars: {
        employeeName: string;
        designation: string;
        department?: string;
        joiningDate?: string;
        relievingDate?: string;
        ctcAmount?: string;
        companyName?: string;
    }): string;
}
