import { DocumentService } from '../services/document.service.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
export class DocumentController {
    static async upload(req, res) {
        try {
            if (!req.file) {
                return sendError(res, 'No file attached to upload request', 400);
            }
            const companyId = req.user.companyId;
            const { title, category, employeeId, expiryDate } = req.body;
            if (!title || !category) {
                return sendError(res, 'Document title and category are required', 400);
            }
            const doc = await DocumentService.uploadDocument(companyId, req.file, { title, category, employeeId, expiryDate }, req.user.id);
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
            const { doc, fullPath } = await DocumentService.getDocumentForDownload(companyId, id);
            // Ownership enforcement: regular employees cannot download other employees' confidential documents
            const isElevated = req.user.role === 'super_admin' || req.user.role === 'hr_manager';
            const isOwner = doc.employeeId === req.user.employee?.id;
            const isCompanyWide = doc.employeeId === null;
            if (!isElevated && !isOwner && !isCompanyWide) {
                return sendForbidden(res, 'Access denied: You are not authorized to download this document');
            }
            res.setHeader('Content-Type', doc.fileType);
            res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(doc.fileName)}"`);
            return res.sendFile(fullPath);
        }
        catch (error) {
            if (error.message === 'DOCUMENT_NOT_FOUND') {
                return sendError(res, 'Document not found', 404);
            }
            return sendError(res, 'Failed to download document', 500, error.message);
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
