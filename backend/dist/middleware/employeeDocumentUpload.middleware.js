import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../config/env.js';
export const DOCUMENT_STORAGE_DIR = path.resolve(env.STORAGE_PATH || 'uploads', 'private/documents');
// Ensure private documents directory exists
if (!fs.existsSync(DOCUMENT_STORAGE_DIR)) {
    fs.mkdirSync(DOCUMENT_STORAGE_DIR, { recursive: true });
}
export const MAX_DOCUMENT_SIZE_MB = parseInt(process.env.MAX_DOCUMENT_SIZE_MB || '5', 10);
export const MAX_DOCUMENT_SIZE_BYTES = MAX_DOCUMENT_SIZE_MB * 1024 * 1024;
export const ALLOWED_DOCUMENT_MIMES = new Set([
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/msword', // .doc
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
]);
export const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
    '.pdf',
    '.jpg',
    '.jpeg',
    '.png',
    '.doc',
    '.docx',
]);
const EXT_TO_MIME_MAP = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, DOCUMENT_STORAGE_DIR);
    },
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const safeExt = ALLOWED_DOCUMENT_EXTENSIONS.has(ext) ? ext : '.bin';
        const safeName = `${crypto.randomUUID()}${safeExt}`;
        cb(null, safeName);
    },
});
const fileFilter = (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_DOCUMENT_EXTENSIONS.has(ext)) {
        cb(null, true);
    }
    else {
        cb(new Error(`UNSUPPORTED_FILE_TYPE: Allowed formats are PDF (.pdf), JPEG (.jpg, .jpeg), PNG (.png), and Word (.doc, .docx).`));
    }
};
export const employeeDocumentUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_DOCUMENT_SIZE_BYTES,
        files: 1,
    },
});
/**
 * Validate real file magic numbers / header signatures
 */
export function verifyFileSignature(filePath, originalName) {
    if (!fs.existsSync(filePath)) {
        return { valid: false, detectedMime: '', error: 'File does not exist on disk' };
    }
    const stat = fs.statSync(filePath);
    if (stat.size === 0) {
        return { valid: false, detectedMime: '', error: 'Uploaded file is empty (0 bytes).' };
    }
    if (stat.size > MAX_DOCUMENT_SIZE_BYTES) {
        return {
            valid: false,
            detectedMime: '',
            error: `File size exceeds the allowed limit of ${MAX_DOCUMENT_SIZE_MB}MB.`,
        };
    }
    const buffer = Buffer.alloc(8);
    const fd = fs.openSync(filePath, 'r');
    const bytesRead = fs.readSync(fd, buffer, 0, 8, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) {
        return { valid: false, detectedMime: '', error: 'File header is too short to verify.' };
    }
    const ext = path.extname(originalName).toLowerCase();
    // 1. PDF: %PDF (0x25 0x50 0x44 0x46)
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
        if (ext !== '.pdf') {
            return { valid: false, detectedMime: 'application/pdf', error: 'File content is PDF but file extension does not match.' };
        }
        return { valid: true, detectedMime: 'application/pdf' };
    }
    // 2. PNG: 0x89 0x50 0x4E 0x47 (\x89PNG)
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
        if (ext !== '.png') {
            return { valid: false, detectedMime: 'image/png', error: 'File content is PNG but file extension does not match.' };
        }
        return { valid: true, detectedMime: 'image/png' };
    }
    // 3. JPEG/JPG: 0xFF 0xD8 0xFF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        if (ext !== '.jpg' && ext !== '.jpeg') {
            return { valid: false, detectedMime: 'image/jpeg', error: 'File content is JPEG but file extension does not match.' };
        }
        return { valid: true, detectedMime: 'image/jpeg' };
    }
    // 4. DOCX / ZIP: PK\x03\x04 or PK\x05\x06 (0x50 0x4B 0x03 0x04)
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05) && (buffer[3] === 0x04 || buffer[3] === 0x06)) {
        if (ext !== '.docx') {
            return { valid: false, detectedMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', error: 'File content is ZIP/DOCX but file extension is not .docx.' };
        }
        return { valid: true, detectedMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    }
    // 5. DOC (Legacy Compound Document OLECF: 0xD0 0xCF 0x11 0xE0)
    if (buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0) {
        if (ext !== '.doc') {
            return { valid: false, detectedMime: 'application/msword', error: 'File content is DOC but file extension is not .doc.' };
        }
        return { valid: true, detectedMime: 'application/msword' };
    }
    return {
        valid: false,
        detectedMime: 'application/octet-stream',
        error: `Invalid file contents: The file signature does not match allowed document types (PDF, JPG, PNG, DOC, DOCX).`,
    };
}
/**
 * Sanitize original filename removing null bytes and path traversal attempts
 */
export function sanitizeFileName(rawName) {
    const base = path.basename(rawName).trim();
    const sanitized = base.replace(/[\0\r\n\t]/g, '').replace(/[^a-zA-Z0-9._\-\s]/g, '_');
    return sanitized.slice(0, 200) || 'document';
}
