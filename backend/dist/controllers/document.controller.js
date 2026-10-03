import { DocumentService } from '../services/document.service.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
export class DocumentController {
    static async upload(req, res) {
        try {
            if (!req.file) {
                return sendError(res, 'No file attached to upload request', 400);
            }
            const companyId = req.user.companyId;
            const { title, category, subCategory, employeeId, expiryDate } = req.body;
            if (!title || !category) {
                return sendError(res, 'Document title and category are required', 400);
            }
            const doc = await DocumentService.uploadDocument(companyId, req.file, { title, category, subCategory, employeeId, expiryDate }, req.user.id);
            return sendSuccess(res, doc, 'Document uploaded and archived securely', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to process document upload', 500, error.message);
        }
    }
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            // Regular employees only retrieve their own documents and public company policies
            const employeeId = isElevated ? req.query.employeeId : req.user.employee?.id;
            const category = req.query.category;
            const docs = await DocumentService.getDocuments(companyId, employeeId, category);
            return sendSuccess(res, docs, 'Documents retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch documents', 500, error.message);
        }
    }
    static async download(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { doc, fullPath, isFallback } = await DocumentService.getDocumentForDownload(companyId, id);
            // Ownership enforcement: regular employees cannot download other employees' confidential documents
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            const isOwner = doc.employeeId === req.user.employee?.id;
            const isCompanyWide = doc.employeeId === null;
            if (!isElevated && !isOwner && !isCompanyWide) {
                return sendForbidden(res, 'Access denied: You are not authorized to download this document');
            }
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Content-Type', isFallback ? 'image/svg+xml' : doc.fileType);
            const isInline = req.query.inline === 'true' || req.headers.accept?.includes('image/');
            const disposition = isInline ? 'inline' : 'attachment';
            const downloadFileName = isFallback ? `archived-${doc.fileName || 'voucher'}.svg` : doc.fileName;
            res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(downloadFileName)}"`);
            return res.sendFile(fullPath);
        }
        catch (error) {
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            if (error.message === 'DOCUMENT_NOT_FOUND' || error.message === 'FILE_NOT_FOUND_ON_DISK') {
                return sendError(res, error.message === 'FILE_NOT_FOUND_ON_DISK' ? 'Document file missing on disk' : 'Document not found', 404);
            }
            return sendError(res, 'Failed to download document', 500, error.message);
        }
    }
    static async view(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { doc, fullPath, isFallback } = await DocumentService.getDocumentForDownload(companyId, id);
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            const isOwner = doc.employeeId === req.user.employee?.id;
            const isCompanyWide = doc.employeeId === null;
            if (!isElevated && !isOwner && !isCompanyWide) {
                return sendForbidden(res, 'Access denied: You are not authorized to view this document');
            }
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Content-Type', isFallback ? 'image/svg+xml' : doc.fileType);
            res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.fileName)}"`);
            return res.sendFile(fullPath);
        }
        catch (error) {
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            if (error.message === 'DOCUMENT_NOT_FOUND' || error.message === 'FILE_NOT_FOUND_ON_DISK') {
                return sendError(res, error.message === 'FILE_NOT_FOUND_ON_DISK' ? 'Document file missing on disk' : 'Document not found', 404);
            }
            return sendError(res, 'Failed to view document', 500, error.message);
        }
    }
    static async verify(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            if (!['verified', 'rejected', 'pending'].includes(status)) {
                return sendError(res, 'Invalid verification status', 400);
            }
            const doc = await DocumentService.verifyDocument(companyId, id, status, req.user.email || 'HR Compliance');
            return sendSuccess(res, doc, `Document marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update document verification status', 500, error.message);
        }
    }
    static async destroy(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            await DocumentService.deleteDocument(companyId, id);
            return sendSuccess(res, null, 'Document deleted successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to delete document', 500, error.message);
        }
    }
    static async generateLetter(req, res) {
        try {
            const { templateType, employeeName, designation, department, joiningDate, relievingDate, ctcAmount } = req.body;
            if (!templateType || !employeeName || !designation) {
                return sendError(res, 'templateType, employeeName, and designation are required', 400);
            }
            const html = DocumentService.generateLetterTemplate(templateType, {
                employeeName,
                designation,
                department,
                joiningDate,
                relievingDate,
                ctcAmount,
            });
            res.setHeader('Content-Type', 'text/html');
            return res.send(html);
        }
        catch (error) {
            return sendError(res, 'Failed to generate document template', 500, error.message);
        }
    }
}
