import multer from 'multer';
export declare const DOCUMENT_STORAGE_DIR: string;
export declare const MAX_DOCUMENT_SIZE_MB: number;
export declare const MAX_DOCUMENT_SIZE_BYTES: number;
export declare const ALLOWED_DOCUMENT_MIMES: Set<string>;
export declare const ALLOWED_DOCUMENT_EXTENSIONS: Set<string>;
export declare const employeeDocumentUpload: multer.Multer;
/**
 * Validate real file magic numbers / header signatures
 */
export declare function verifyFileSignature(filePath: string, originalName: string): {
    valid: boolean;
    detectedMime: string;
    error?: string;
};
/**
 * Sanitize original filename removing null bytes and path traversal attempts
 */
export declare function sanitizeFileName(rawName: string): string;
