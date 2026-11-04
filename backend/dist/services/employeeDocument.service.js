import { prisma } from '../config/prisma.js';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env.js';
import { NotificationService } from './notification.service.js';
import { AuditService } from './audit.service.js';
import { verifyFileSignature, sanitizeFileName, } from '../middleware/employeeDocumentUpload.middleware.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
export class EmployeeDocumentService {
    /**
     * Helper to check if caller has elevated document permission or HR/Admin role
     */
    static isElevated(user) {
        if (user.role === 'super_admin' || user.role === 'hr_manager')
            return true;
        if (user.customPermissions?.['documents.verify'] || user.customPermissions?.['documents.manage'])
            return true;
        return false;
    }
    /**
     * Resolve effective employee ID from param ('me' or specific ID)
     */
    static async resolveEmployeeId(paramId, user) {
        if (paramId === 'me' || !paramId) {
            if (!user.employee?.id) {
                throw new Error('EMPLOYEE_PROFILE_REQUIRED: User is not linked to an employee profile.');
            }
            return user.employee.id;
        }
        if (this.isElevated(user)) {
            return paramId;
        }
        if (user.role === 'department_manager') {
            const scope = await getAuthorizedEmployeeScope(user);
            if (scope.isEmployeeAuthorized(paramId, { allowSelf: true })) {
                return paramId;
            }
            throw new Error('FORBIDDEN: You are not authorized to access documents for employees outside your reporting team.');
        }
        // Regular employee can only access their own records
        if (user.employee?.id !== paramId && user.employee?.employeeCode !== paramId) {
            throw new Error('FORBIDDEN: You are not authorized to access another employee documents.');
        }
        return user.employee?.id || paramId;
    }
    /**
     * List all documents for an employee with type details, mandatory checklist, and expiry flags
     */
    static async listEmployeeDocuments(companyId, targetEmployeeId, query) {
        // 1. Resolve employee
        const employee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [
                    { id: targetEmployeeId },
                    { employeeCode: targetEmployeeId },
                    { userId: targetEmployeeId },
                ],
            },
            include: {
                user: { select: { id: true, name: true, email: true } },
            },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND: Employee not found in current company.');
        }
        // 2. Fetch master document types
        const documentTypes = await prisma.documentType.findMany({
            where: {
                isActive: true,
                OR: [{ companyId }, { companyId: null }],
            },
            orderBy: { sortOrder: 'asc' },
        });
        // 3. Query documents
        const whereClause = {
            companyId,
            employeeId: employee.id,
            isDeleted: false,
        };
        if (query?.status && query.status !== 'all') {
            whereClause.status = query.status.toUpperCase();
        }
        if (query?.typeId && query.typeId !== 'all') {
            whereClause.documentTypeId = query.typeId;
        }
        const rawDocs = await prisma.employeeDocument.findMany({
            where: whereClause,
            include: {
                documentType: true,
                uploadedBy: { select: { name: true, email: true } },
                verifiedBy: { select: { name: true, email: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
        const now = new Date();
        now.setHours(0, 0, 0, 0);
        // 4. Format documents with expiry calculations
        const formattedDocs = rawDocs.map((d) => {
            let isExpired = false;
            let isExpiringSoon = false;
            let daysUntilExpiry = null;
            if (d.expiryDate) {
                const expDate = new Date(d.expiryDate);
                expDate.setHours(0, 0, 0, 0);
                const diffMs = expDate.getTime() - now.getTime();
                daysUntilExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                if (daysUntilExpiry < 0) {
                    isExpired = true;
                }
                else if (daysUntilExpiry <= 30) {
                    isExpiringSoon = true;
                }
            }
            return {
                id: d.id,
                employeeId: d.employeeId,
                employeeName: employee.user?.name || employee.employeeCode,
                employeeCode: employee.employeeCode,
                documentTypeId: d.documentTypeId,
                documentTypeName: d.documentType?.name || d.title,
                documentTypeCode: d.documentType?.code || 'other',
                title: d.title,
                documentNumber: d.documentNumber,
                issueDate: d.issueDate ? d.issueDate.toISOString().split('T')[0] : null,
                expiryDate: d.expiryDate ? d.expiryDate.toISOString().split('T')[0] : null,
                fileName: d.fileName,
                originalName: d.originalName,
                mimeType: d.mimeType,
                sizeBytes: d.sizeBytes,
                sizeFormatted: `${(d.sizeBytes / 1024).toFixed(1)} KB`,
                uploadedById: d.uploadedById,
                uploadedByRole: d.uploadedByRole,
                uploadedByName: d.uploadedBy?.name || (d.uploadedByRole === 'HR' ? 'HR Operations' : 'Employee'),
                status: d.status,
                rejectionReason: d.rejectionReason,
                verifiedById: d.verifiedById,
                verifiedByName: d.verifiedBy?.name || null,
                verifiedAt: d.verifiedAt ? d.verifiedAt.toISOString() : null,
                version: d.version,
                isExpired,
                isExpiringSoon,
                daysUntilExpiry,
                createdAt: d.createdAt.toISOString(),
                updatedAt: d.updatedAt.toISOString(),
                downloadUrl: `/api/v1/employees/${employee.id}/documents/${d.id}/download`,
                viewUrl: `/api/v1/employees/${employee.id}/documents/${d.id}/download?inline=true`,
                documentType: {
                    id: d.documentType?.id || d.documentTypeId,
                    name: d.documentType?.name || d.title,
                    code: d.documentType?.code || 'other',
                    isMandatory: d.documentType?.isMandatory ?? false,
                    hasExpiryDate: d.documentType?.hasExpiryDate ?? false,
                    hasDocumentNumber: d.documentType?.hasDocumentNumber ?? false,
                    allowedFormats: d.documentType?.allowedFormats || 'pdf,jpg,jpeg,png',
                },
            };
        });
        // Filter by expiring soon / expired if requested
        let finalDocs = formattedDocs;
        if (query?.expiring === 'true' || query?.expiring === 'expiring_soon') {
            finalDocs = formattedDocs.filter((d) => d.isExpiringSoon || d.isExpired);
        }
        else if (query?.expiring === 'expired') {
            finalDocs = formattedDocs.filter((d) => d.isExpired);
        }
        // 5. Build Mandatory Documents Checklist
        const mandatoryTypes = documentTypes.filter((dt) => dt.isMandatory);
        const mandatoryChecklist = mandatoryTypes.map((mt) => {
            const uploadedDoc = formattedDocs.find((d) => d.documentTypeId === mt.id);
            return {
                typeId: mt.id,
                name: mt.name,
                code: mt.code,
                allowedFormats: mt.allowedFormats,
                hasDocumentNumber: mt.hasDocumentNumber,
                hasExpiryDate: mt.hasExpiryDate,
                isUploaded: Boolean(uploadedDoc),
                status: uploadedDoc ? uploadedDoc.status : 'NOT_UPLOADED',
                document: uploadedDoc || null,
            };
        });
        const mandatoryUploadedCount = mandatoryChecklist.filter((c) => c.isUploaded).length;
        const mandatoryTotalCount = mandatoryTypes.length;
        const completionPercentage = mandatoryTotalCount > 0 ? Math.round((mandatoryUploadedCount / mandatoryTotalCount) * 100) : 100;
        const metrics = {
            totalDocuments: formattedDocs.length,
            verifiedDocuments: formattedDocs.filter((d) => d.status === 'VERIFIED').length,
            pendingDocuments: formattedDocs.filter((d) => d.status === 'PENDING').length,
            rejectedDocuments: formattedDocs.filter((d) => d.status === 'REJECTED').length,
            expiredDocuments: formattedDocs.filter((d) => d.isExpired).length,
            expiringSoonDocuments: formattedDocs.filter((d) => d.isExpiringSoon).length,
            mandatoryUploaded: mandatoryUploadedCount,
            mandatoryTotal: mandatoryTotalCount,
            completionPercentage,
        };
        return {
            employee: {
                id: employee.id,
                employeeCode: employee.employeeCode,
                name: employee.user?.name || employee.employeeCode,
                department: employee.department,
                designation: employee.designation,
            },
            documents: finalDocs,
            mandatoryChecklist,
            metrics,
        };
    }
    /**
     * Upload a new document with strict magic number validation and size checking
     */
    static async uploadDocument(companyId, targetEmployeeId, uploaderUser, file, body, ipAddress) {
        if (!file) {
            throw new Error('FILE_REQUIRED: No document file was attached.');
        }
        const filePath = file.path;
        try {
            // 1. Resolve employee
            const employee = await prisma.employee.findFirst({
                where: {
                    companyId,
                    OR: [
                        { id: targetEmployeeId },
                        { employeeCode: targetEmployeeId },
                        { userId: targetEmployeeId },
                    ],
                },
                include: { user: true },
            });
            if (!employee) {
                throw new Error('EMPLOYEE_NOT_FOUND: Target employee record does not exist.');
            }
            // Regular employees cannot upload to other employees' accounts
            const isElevatedUser = this.isElevated(uploaderUser);
            if (!isElevatedUser && uploaderUser.employee?.id !== employee.id) {
                throw new Error('FORBIDDEN: You cannot upload documents for another employee.');
            }
            // 2. Resolve Document Type
            const docType = await prisma.documentType.findFirst({
                where: {
                    id: body.documentTypeId,
                    isActive: true,
                    OR: [{ companyId }, { companyId: null }],
                },
            });
            if (!docType) {
                throw new Error('INVALID_DOCUMENT_TYPE: Selected document category is invalid or disabled.');
            }
            // 3. Verify magic bytes / file signature
            const sigCheck = verifyFileSignature(filePath, file.originalname);
            if (!sigCheck.valid) {
                throw new Error(sigCheck.error || 'INVALID_FILE_SIGNATURE: File header verification failed.');
            }
            // 4. Verify allowed formats for this document type
            const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
            const allowedExts = docType.allowedFormats.split(',').map((s) => s.trim().toLowerCase());
            if (!allowedExts.includes(ext)) {
                throw new Error(`DISALLOWED_FORMAT: This document type only permits [${docType.allowedFormats}]. Provided .${ext}`);
            }
            // 5. Sanitize original filename
            const sanitizedOriginalName = sanitizeFileName(file.originalname);
            const relativeStoragePath = path.join('private/documents', file.filename);
            // Determine uploaded role
            const uploadedByRole = isElevatedUser && uploaderUser.employee?.id !== employee.id ? 'HR' : 'EMPLOYEE';
            const issueDate = body.issueDate ? new Date(body.issueDate) : null;
            const expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
            // 6. Save in database
            const doc = await prisma.employeeDocument.create({
                data: {
                    companyId,
                    employeeId: employee.id,
                    documentTypeId: docType.id,
                    title: (body.title || docType.name).trim(),
                    documentNumber: body.documentNumber ? body.documentNumber.trim() : null,
                    issueDate,
                    expiryDate,
                    fileName: file.filename,
                    originalName: sanitizedOriginalName,
                    mimeType: sigCheck.detectedMime || file.mimetype,
                    sizeBytes: file.size,
                    storagePath: relativeStoragePath,
                    uploadedById: uploaderUser.id,
                    uploadedByRole,
                    status: 'PENDING',
                    version: 1,
                    isDeleted: false,
                },
                include: {
                    documentType: true,
                },
            });
            // 7. Audit log
            await AuditService.record({
                companyId,
                actorId: uploaderUser.id,
                actorRole: uploaderUser.role,
                category: 'employee',
                action: 'upload',
                event: 'employee.document_uploaded',
                targetType: 'employee_document',
                targetId: doc.id,
                targetName: doc.title,
                summary: `${uploaderUser.name || uploaderUser.email} uploaded document "${doc.title}" for employee ${employee.user?.name || employee.employeeCode}`,
                result: 'success',
                ipAddress,
                metadata: {
                    documentTypeId: docType.id,
                    documentTypeName: docType.name,
                    employeeId: employee.id,
                    fileSize: file.size,
                    mimeType: doc.mimeType,
                },
            });
            // 8. Notifications
            if (uploadedByRole === 'EMPLOYEE') {
                // Notify HR and Admins
                const hrAdmins = await prisma.user.findMany({
                    where: {
                        companyId,
                        role: { name: { in: ['super_admin', 'hr_manager'] } },
                        status: 'active',
                    },
                    select: { id: true },
                });
                const hrIds = hrAdmins.map((u) => u.id).filter((id) => id !== uploaderUser.id);
                if (hrIds.length > 0) {
                    NotificationService.createForUsers(companyId, hrIds, {
                        type: 'document_uploaded',
                        title: 'New Document Uploaded 📄',
                        body: `${employee.user?.name || employee.employeeCode} uploaded ${docType.name} for verification.`,
                        entityType: 'document',
                        entityId: doc.id,
                        actorName: employee.user?.name || employee.employeeCode,
                    }).catch((err) => console.warn('[DocNotification] HR notify error:', err.message));
                }
            }
            else {
                // Uploaded by HR on behalf of employee -> Notify employee
                if (employee.userId) {
                    NotificationService.createForUsers(companyId, [employee.userId], {
                        type: 'document_uploaded_by_hr',
                        title: 'New Document Added to Dossier 📁',
                        body: `HR uploaded ${docType.name} to your official master profile dossier.`,
                        entityType: 'document',
                        entityId: doc.id,
                        actorName: uploaderUser.name,
                    }).catch((err) => console.warn('[DocNotification] Employee notify error:', err.message));
                }
            }
            return doc;
        }
        catch (err) {
            // Clean up uploaded file from disk on failure
            if (fs.existsSync(filePath)) {
                try {
                    fs.unlinkSync(filePath);
                }
                catch { }
            }
            throw err;
        }
    }
    /**
     * Replace document file or edit metadata
     */
    static async replaceDocument(companyId, targetEmployeeId, docId, uploaderUser, file, body, ipAddress) {
        const doc = await prisma.employeeDocument.findFirst({
            where: { id: docId, companyId, isDeleted: false },
            include: { documentType: true, employee: { include: { user: true } } },
        });
        if (!doc) {
            if (file && fs.existsSync(file.path))
                fs.unlinkSync(file.path);
            throw new Error('DOCUMENT_NOT_FOUND: The requested document was not found.');
        }
        const isElevatedUser = this.isElevated(uploaderUser);
        const isOwner = doc.employeeId === uploaderUser.employee?.id;
        if (!isElevatedUser && !isOwner) {
            if (file && fs.existsSync(file.path))
                fs.unlinkSync(file.path);
            throw new Error('FORBIDDEN: You do not have permission to modify this document.');
        }
        // Permission check: regular employee cannot replace verified document
        if (!isElevatedUser && doc.status === 'VERIFIED') {
            if (file && fs.existsSync(file.path))
                fs.unlinkSync(file.path);
            throw new Error('FORBIDDEN: Verified documents cannot be replaced or modified by employees. Please contact HR.');
        }
        const updateData = {
            updatedAt: new Date(),
        };
        if (body?.title)
            updateData.title = body.title.trim();
        if (body?.documentNumber !== undefined)
            updateData.documentNumber = body.documentNumber ? body.documentNumber.trim() : null;
        if (body?.issueDate !== undefined)
            updateData.issueDate = body.issueDate ? new Date(body.issueDate) : null;
        if (body?.expiryDate !== undefined)
            updateData.expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
        let fileReplaced = false;
        if (file) {
            const sigCheck = verifyFileSignature(file.path, file.originalname);
            if (!sigCheck.valid) {
                if (fs.existsSync(file.path))
                    fs.unlinkSync(file.path);
                throw new Error(sigCheck.error || 'INVALID_FILE_SIGNATURE: File header verification failed.');
            }
            // Verify format
            if (doc.documentType) {
                const ext = path.extname(file.originalname).toLowerCase().replace('.', '');
                const allowedExts = doc.documentType.allowedFormats.split(',').map((s) => s.trim().toLowerCase());
                if (!allowedExts.includes(ext)) {
                    if (fs.existsSync(file.path))
                        fs.unlinkSync(file.path);
                    throw new Error(`DISALLOWED_FORMAT: This document type only permits [${doc.documentType.allowedFormats}]. Provided .${ext}`);
                }
            }
            // Remove previous physical file if it exists
            const oldFullPath = path.resolve(env.STORAGE_PATH || 'uploads', doc.storagePath);
            if (fs.existsSync(oldFullPath)) {
                try {
                    fs.unlinkSync(oldFullPath);
                }
                catch { }
            }
            const relativeStoragePath = path.join('private/documents', file.filename);
            updateData.fileName = file.filename;
            updateData.originalName = sanitizeFileName(file.originalname);
            updateData.mimeType = sigCheck.detectedMime || file.mimetype;
            updateData.sizeBytes = file.size;
            updateData.storagePath = relativeStoragePath;
            // Reset status to PENDING and bump version
            updateData.status = 'PENDING';
            updateData.rejectionReason = null;
            updateData.version = doc.version + 1;
            updateData.uploadedById = uploaderUser.id;
            updateData.uploadedByRole = isElevatedUser && !isOwner ? 'HR' : 'EMPLOYEE';
            fileReplaced = true;
        }
        const updated = await prisma.employeeDocument.update({
            where: { id: docId },
            data: updateData,
            include: { documentType: true },
        });
        // Audit log
        await AuditService.record({
            companyId,
            actorId: uploaderUser.id,
            actorRole: uploaderUser.role,
            category: 'employee',
            action: 'update',
            event: fileReplaced ? 'employee.document_replaced' : 'employee.document_metadata_updated',
            targetType: 'employee_document',
            targetId: updated.id,
            targetName: updated.title,
            summary: `${uploaderUser.name || uploaderUser.email} ${fileReplaced ? `replaced file for document (v${updated.version})` : 'updated metadata for'} "${updated.title}"`,
            result: 'success',
            ipAddress,
            metadata: { version: updated.version, fileReplaced },
        });
        // Notify HR if employee replaced a rejected/pending file
        if (fileReplaced && !isElevatedUser) {
            const hrAdmins = await prisma.user.findMany({
                where: {
                    companyId,
                    role: { name: { in: ['super_admin', 'hr_manager'] } },
                    status: 'active',
                },
                select: { id: true },
            });
            const hrIds = hrAdmins.map((u) => u.id);
            if (hrIds.length > 0) {
                NotificationService.createForUsers(companyId, hrIds, {
                    type: 'document_replaced',
                    title: 'Document Re-uploaded 🔄',
                    body: `${doc.employee?.user?.name || doc.employee?.employeeCode} re-uploaded ${doc.documentType?.name || doc.title} for review.`,
                    entityType: 'document',
                    entityId: updated.id,
                }).catch(() => { });
            }
        }
        return updated;
    }
    /**
     * Soft delete a document
     */
    static async softDeleteDocument(companyId, targetEmployeeId, docId, callerUser, ipAddress) {
        const doc = await prisma.employeeDocument.findFirst({
            where: { id: docId, companyId, isDeleted: false },
        });
        if (!doc) {
            throw new Error('DOCUMENT_NOT_FOUND: The requested document does not exist.');
        }
        const isElevatedUser = this.isElevated(callerUser);
        const isOwner = doc.employeeId === callerUser.employee?.id;
        if (!isElevatedUser && !isOwner) {
            throw new Error('FORBIDDEN: You do not have permission to delete this document.');
        }
        // Permission rule: regular employees cannot delete verified documents
        if (!isElevatedUser && doc.status === 'VERIFIED') {
            throw new Error('FORBIDDEN: Verified compliance documents cannot be deleted. Contact HR.');
        }
        await prisma.employeeDocument.update({
            where: { id: docId },
            data: {
                isDeleted: true,
                deletedAt: new Date(),
            },
        });
        // Audit log
        await AuditService.record({
            companyId,
            actorId: callerUser.id,
            actorRole: callerUser.role,
            category: 'employee',
            action: 'delete',
            event: 'employee.document_deleted',
            targetType: 'employee_document',
            targetId: doc.id,
            targetName: doc.title,
            summary: `${callerUser.name || callerUser.email} deleted document "${doc.title}"`,
            result: 'success',
            ipAddress,
        });
        return { success: true, message: 'Document removed successfully' };
    }
    /**
     * Get document stream for authenticated download or inline preview
     */
    static async getDocumentForDownload(companyId, callerUser, docId, targetEmployeeId, ipAddress) {
        const doc = await prisma.employeeDocument.findFirst({
            where: { id: docId, companyId, isDeleted: false },
            include: { employee: true },
        });
        if (!doc) {
            throw new Error('DOCUMENT_NOT_FOUND');
        }
        const isElevatedUser = this.isElevated(callerUser);
        const isOwner = doc.employeeId === callerUser.employee?.id;
        // Strict ownership enforcement
        if (!isElevatedUser && !isOwner) {
            throw new Error('FORBIDDEN: You are not authorized to download this employee document.');
        }
        const fullPath = path.resolve(env.STORAGE_PATH || 'uploads', doc.storagePath);
        if (!fs.existsSync(fullPath)) {
            throw new Error('FILE_NOT_FOUND_ON_DISK: The document file is missing on storage disk.');
        }
        // Log audit trail for download
        AuditService.record({
            companyId,
            actorId: callerUser.id,
            actorRole: callerUser.role,
            category: 'employee',
            action: 'download',
            event: 'employee.document_downloaded',
            targetType: 'employee_document',
            targetId: doc.id,
            targetName: doc.title,
            summary: `${callerUser.name || callerUser.email} downloaded document "${doc.title}"`,
            result: 'success',
            ipAddress,
        }).catch((err) => console.warn('[DocAudit] download log error:', err.message));
        return { doc, fullPath };
    }
    /**
     * Verify or reject a document (HR Only)
     */
    static async verifyDocument(companyId, docId, verifierUser, body, ipAddress) {
        if (!this.isElevated(verifierUser)) {
            throw new Error('FORBIDDEN: Only HR administrators can verify or reject employee documents.');
        }
        const doc = await prisma.employeeDocument.findFirst({
            where: { id: docId, companyId, isDeleted: false },
            include: { documentType: true, employee: { include: { user: true } } },
        });
        if (!doc) {
            throw new Error('DOCUMENT_NOT_FOUND');
        }
        if (!['VERIFIED', 'REJECTED'].includes(body.status)) {
            throw new Error('INVALID_STATUS: Status must be either VERIFIED or REJECTED.');
        }
        if (body.status === 'REJECTED' && (!body.rejectionReason || !body.rejectionReason.trim())) {
            throw new Error('REASON_REQUIRED: A rejection reason must be provided when rejecting a document.');
        }
        const updated = await prisma.employeeDocument.update({
            where: { id: docId },
            data: {
                status: body.status,
                rejectionReason: body.status === 'REJECTED' ? body.rejectionReason.trim() : null,
                verifiedById: verifierUser.id,
                verifiedAt: new Date(),
            },
            include: { documentType: true },
        });
        // Audit log
        await AuditService.record({
            companyId,
            actorId: verifierUser.id,
            actorRole: verifierUser.role,
            category: 'employee',
            action: body.status === 'VERIFIED' ? 'approve' : 'reject',
            event: `employee.document_${body.status.toLowerCase()}`,
            targetType: 'employee_document',
            targetId: updated.id,
            targetName: updated.title,
            summary: `${verifierUser.name || verifierUser.email} marked document "${updated.title}" as ${body.status}${body.rejectionReason ? ` (Reason: ${body.rejectionReason})` : ''}`,
            result: 'success',
            ipAddress,
            reason: body.rejectionReason || null,
        });
        // Notify employee
        if (doc.employee?.userId) {
            const typeName = doc.documentType?.name || doc.title;
            const isVerified = body.status === 'VERIFIED';
            NotificationService.createForUsers(companyId, [doc.employee.userId], {
                type: isVerified ? 'document_verified' : 'document_rejected',
                title: isVerified ? 'Document Verified ✅' : 'Document Rejected ⚠️',
                body: isVerified
                    ? `Your ${typeName} has been successfully verified by HR.`
                    : `Your ${typeName} was rejected. Reason: ${body.rejectionReason}`,
                entityType: 'document',
                entityId: updated.id,
                actorName: verifierUser.name,
            }).catch((err) => console.warn('[DocNotification] verify notify error:', err.message));
        }
        return updated;
    }
    /**
     * Get all active Document Types
     */
    static async listDocumentTypes(companyId) {
        return prisma.documentType.findMany({
            where: {
                isActive: true,
                OR: companyId ? [{ companyId }, { companyId: null }] : undefined,
            },
            orderBy: { sortOrder: 'asc' },
        });
    }
    /**
     * Create new Document Type (HR Only)
     */
    static async createDocumentType(companyId, creatorUser, data) {
        if (!this.isElevated(creatorUser)) {
            throw new Error('FORBIDDEN: Only HR administrators can manage document types.');
        }
        const code = data.code.toLowerCase().trim().replace(/[^a-z0-9_]/g, '_');
        const created = await prisma.documentType.create({
            data: {
                companyId,
                name: data.name.trim(),
                code,
                description: data.description || null,
                isMandatory: Boolean(data.isMandatory),
                hasExpiryDate: Boolean(data.hasExpiryDate),
                hasDocumentNumber: Boolean(data.hasDocumentNumber),
                allowedFormats: data.allowedFormats || 'pdf,jpg,jpeg,png',
                sortOrder: data.sortOrder || 0,
                isActive: true,
            },
        });
        return created;
    }
    /**
     * Update Document Type (HR Only)
     */
    static async updateDocumentType(companyId, typeId, updaterUser, data) {
        if (!this.isElevated(updaterUser)) {
            throw new Error('FORBIDDEN: Only HR administrators can manage document types.');
        }
        const updated = await prisma.documentType.update({
            where: { id: typeId },
            data: {
                name: data.name ? data.name.trim() : undefined,
                description: data.description !== undefined ? data.description : undefined,
                isMandatory: data.isMandatory !== undefined ? Boolean(data.isMandatory) : undefined,
                hasExpiryDate: data.hasExpiryDate !== undefined ? Boolean(data.hasExpiryDate) : undefined,
                hasDocumentNumber: data.hasDocumentNumber !== undefined ? Boolean(data.hasDocumentNumber) : undefined,
                allowedFormats: data.allowedFormats !== undefined ? data.allowedFormats : undefined,
                isActive: data.isActive !== undefined ? Boolean(data.isActive) : undefined,
                sortOrder: data.sortOrder !== undefined ? data.sortOrder : undefined,
            },
        });
        return updated;
    }
}
