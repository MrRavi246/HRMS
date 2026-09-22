export interface UploadDocumentParams {
    employeeId?: string;
    title: string;
    category: string;
    expiryDate?: string;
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
        filePath: string;
        fileName: string;
        fileType: string;
        fileSize: number;
        uploadedById: string | null;
        expiryDate: Date | null;
    }>;
    /**
     * Get documents filtered by company, employee, or category
     */
    static getDocuments(companyId: string, employeeId?: string, category?: string): Promise<{
        id: string;
        title: string;
        category: string;
        fileName: string;
        fileType: string;
        fileSizeFormatted: string;
        employeeId: string | null;
        employeeName: string;
        employeeCode: string;
        expiryDate: string | null;
        createdAt: string;
    }[]>;
    /**
     * Get document for download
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
            filePath: string;
            fileName: string;
            fileType: string;
            fileSize: number;
            uploadedById: string | null;
            expiryDate: Date | null;
        };
        fullPath: string;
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
