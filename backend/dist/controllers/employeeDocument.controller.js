import { EmployeeDocumentService } from '../services/employeeDocument.service.js';
import { sendSuccess, sendError, sendForbidden, sendNotFound } from '../utils/response.js';
const getParam = (param, defaultVal = '') => {
    if (!param)
        return defaultVal;
    return Array.isArray(param) ? param[0] : param;
};
export class EmployeeDocumentController {
    /**
     * GET /employees/:id/documents OR /me/documents
     */
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetParam = getParam(req.params.id, 'me');
            const effectiveEmployeeId = await EmployeeDocumentService.resolveEmployeeId(targetParam, req.user);
            const result = await EmployeeDocumentService.listEmployeeDocuments(companyId, effectiveEmployeeId, {
                status: req.query.status,
                typeId: req.query.typeId,
                expiring: req.query.expiring,
            });
            return sendSuccess(res, result, 'Employee documents retrieved successfully');
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            if (error.message?.startsWith('EMPLOYEE_NOT_FOUND')) {
                return sendNotFound(res, error.message);
            }
            return sendError(res, error.message || 'Failed to list employee documents', 500);
        }
    }
    /**
     * POST /employees/:id/documents OR /me/documents
     */
    static async upload(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetParam = getParam(req.params.id, 'me');
            const effectiveEmployeeId = await EmployeeDocumentService.resolveEmployeeId(targetParam, req.user);
            if (!req.file) {
                return sendError(res, 'No file attached to upload request', 400);
            }
            const { documentTypeId, title, documentNumber, issueDate, expiryDate } = req.body;
            if (!documentTypeId) {
                return sendError(res, 'documentTypeId is required', 400);
            }
            const doc = await EmployeeDocumentService.uploadDocument(companyId, effectiveEmployeeId, req.user, req.file, {
                documentTypeId,
                title,
                documentNumber,
                issueDate,
                expiryDate,
            }, req.ip);
            return sendSuccess(res, doc, 'Document uploaded successfully', 201);
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            if (error.message?.startsWith('UNSUPPORTED') ||
                error.message?.startsWith('DISALLOWED') ||
                error.message?.startsWith('INVALID') ||
                error.message?.startsWith('FILE_')) {
                return sendError(res, error.message, 400);
            }
            return sendError(res, error.message || 'Failed to process document upload', 500);
        }
    }
    /**
     * PUT /employees/:id/documents/:docId OR /me/documents/:docId
     */
    static async replace(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetParam = getParam(req.params.id, 'me');
            const effectiveEmployeeId = await EmployeeDocumentService.resolveEmployeeId(targetParam, req.user);
            const docId = getParam(req.params.docId);
            const { title, documentNumber, issueDate, expiryDate } = req.body;
            const doc = await EmployeeDocumentService.replaceDocument(companyId, effectiveEmployeeId, docId, req.user, req.file, {
                title,
                documentNumber,
                issueDate,
                expiryDate,
            }, req.ip);
            return sendSuccess(res, doc, 'Document updated successfully');
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            if (error.message?.startsWith('DOCUMENT_NOT_FOUND')) {
                return sendNotFound(res, error.message);
            }
            if (error.message?.startsWith('DISALLOWED') || error.message?.startsWith('INVALID')) {
                return sendError(res, error.message, 400);
            }
            return sendError(res, error.message || 'Failed to update document', 500);
        }
    }
    /**
     * DELETE /employees/:id/documents/:docId OR /me/documents/:docId
     */
    static async destroy(req, res) {
        try {
            const companyId = req.user.companyId;
            const targetParam = getParam(req.params.id, 'me');
            const effectiveEmployeeId = await EmployeeDocumentService.resolveEmployeeId(targetParam, req.user);
            const docId = getParam(req.params.docId);
            const result = await EmployeeDocumentService.softDeleteDocument(companyId, effectiveEmployeeId, docId, req.user, req.ip);
            return sendSuccess(res, result, 'Document deleted successfully');
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            if (error.message?.startsWith('DOCUMENT_NOT_FOUND')) {
                return sendNotFound(res, error.message);
            }
            return sendError(res, error.message || 'Failed to delete document', 500);
        }
    }
    /**
     * GET /employees/:id/documents/:docId/download OR /me/documents/:docId/download
     */
    static async download(req, res) {
        try {
            const companyId = req.user.companyId;
            const docId = getParam(req.params.docId);
            const targetParam = getParam(req.params.id);
            const isInline = req.query.inline === 'true' || req.query.view === 'true';
            const { doc, fullPath } = await EmployeeDocumentService.getDocumentForDownload(companyId, req.user, docId, targetParam, req.ip);
            res.setHeader('Content-Type', doc.mimeType);
            const disposition = isInline ? 'inline' : 'attachment';
            res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(doc.originalName || doc.fileName)}"`);
            return res.sendFile(fullPath);
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            if (error.message === 'DOCUMENT_NOT_FOUND' || error.message?.startsWith('FILE_NOT_FOUND')) {
                return sendNotFound(res, 'Document not found');
            }
            return sendError(res, error.message || 'Failed to download document', 500);
        }
    }
    /**
     * PATCH /employees/:id/documents/:docId/verify (HR Only)
     */
    static async verify(req, res) {
        try {
            const companyId = req.user.companyId;
            const docId = getParam(req.params.docId);
            const { status, rejectionReason } = req.body;
            const doc = await EmployeeDocumentService.verifyDocument(companyId, docId, req.user, {
                status,
                rejectionReason,
            }, req.ip);
            return sendSuccess(res, doc, `Document successfully marked as ${status}`);
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            if (error.message === 'DOCUMENT_NOT_FOUND') {
                return sendNotFound(res, error.message);
            }
            if (error.message?.startsWith('INVALID') || error.message?.startsWith('REASON')) {
                return sendError(res, error.message, 400);
            }
            return sendError(res, error.message || 'Failed to verify document', 500);
        }
    }
    /**
     * GET /document-types
     */
    static async listTypes(req, res) {
        try {
            const companyId = req.user?.companyId;
            const types = await EmployeeDocumentService.listDocumentTypes(companyId);
            return sendSuccess(res, types, 'Document types retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to list document types', 500);
        }
    }
    /**
     * POST /document-types (HR Only)
     */
    static async createType(req, res) {
        try {
            const companyId = req.user.companyId;
            const { name, code, description, isMandatory, hasExpiryDate, hasDocumentNumber, allowedFormats, sortOrder } = req.body;
            if (!name || !code) {
                return sendError(res, 'Name and code are required for document type', 400);
            }
            const created = await EmployeeDocumentService.createDocumentType(companyId, req.user, {
                name,
                code,
                description,
                isMandatory,
                hasExpiryDate,
                hasDocumentNumber,
                allowedFormats,
                sortOrder,
            });
            return sendSuccess(res, created, 'Document type created successfully', 201);
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            return sendError(res, error.message || 'Failed to create document type', 500);
        }
    }
    /**
     * PUT /document-types/:id (HR Only)
     */
    static async updateType(req, res) {
        try {
            const companyId = req.user.companyId;
            const typeId = getParam(req.params.id);
            const updated = await EmployeeDocumentService.updateDocumentType(companyId, typeId, req.user, req.body);
            return sendSuccess(res, updated, 'Document type updated successfully');
        }
        catch (error) {
            if (error.message?.startsWith('FORBIDDEN')) {
                return sendForbidden(res, error.message);
            }
            return sendError(res, error.message || 'Failed to update document type', 500);
        }
    }
}
