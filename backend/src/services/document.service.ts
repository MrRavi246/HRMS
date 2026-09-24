import { prisma } from '../config/prisma.js';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env.js';

export interface UploadDocumentParams {
  employeeId?: string;
  title: string;
  category: string; // offer_letter, appointment_letter, relieving_letter, experience_letter, kyc, policy, receipt, tax
  subCategory?: string; // pan_proof, aadhar_proof, uan_proof, esic_proof, bank_proof, other
  expiryDate?: string;
  verificationStatus?: string;
}

export class DocumentService {
  /**
   * Register an uploaded document into the database
   */
  static async uploadDocument(
    companyId: string,
    file: Express.Multer.File,
    params: UploadDocumentParams,
    uploaderId?: string
  ) {
    const doc = await prisma.document.create({
      data: {
        companyId,
        employeeId: params.employeeId || null,
        title: params.title.trim(),
        category: params.category || 'general',
        subCategory: params.subCategory || null,
        filePath: file.filename, // Store safe generated filename
        fileName: file.originalname, // Store human-readable display name
        fileType: file.mimetype,
        fileSize: file.size,
        uploadedById: uploaderId || null,
        expiryDate: params.expiryDate ? new Date(params.expiryDate) : null,
        verificationStatus: params.verificationStatus || 'verified',
        status: 'active',
      },
    });

    return doc;
  }

  /**
   * Get documents filtered by company, employee, or category
   */
  static async getDocuments(companyId: string, employeeId?: string, category?: string) {
    const where: any = { companyId, status: 'active' };
    if (employeeId) {
      where.employeeId = employeeId;
    }
    if (category && category !== 'all') {
      where.category = category;
    }

    const docs = await prisma.document.findMany({
      where,
      include: {
        employee: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return docs.map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      subCategory: d.subCategory,
      fileName: d.fileName,
      filePath: d.filePath,
      fileUrl: `/uploads/${d.filePath}`,
      fileType: d.fileType,
      fileSizeFormatted: `${(d.fileSize / 1024).toFixed(1)} KB`,
      employeeId: d.employeeId,
      employeeName: d.employee?.user?.name || 'Company Wide',
      employeeCode: d.employee?.employeeCode || 'N/A',
      verificationStatus: d.verificationStatus || 'pending',
      verifiedAt: d.verifiedAt ? d.verifiedAt.toISOString().split('T')[0] : null,
      verifiedBy: d.verifiedBy,
      expiryDate: d.expiryDate ? d.expiryDate.toISOString().split('T')[0] : null,
      createdAt: d.createdAt.toISOString().split('T')[0],
    }));
  }

  /**
   * Delete a document and its physical file
   */
  static async deleteDocument(companyId: string, id: string) {
    const doc = await prisma.document.findFirst({
      where: { id, companyId },
    });
    if (!doc) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    const fullPath = path.resolve(env.STORAGE_PATH || 'uploads', doc.filePath);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {}
    }

    await prisma.document.delete({
      where: { id },
    });
    return { success: true };
  }

  /**
   * Verify or reject a compliance document
   */
  static async verifyDocument(
    companyId: string,
    id: string,
    status: 'verified' | 'rejected' | 'pending',
    verifierName?: string
  ) {
    const doc = await prisma.document.findFirst({
      where: { id, companyId },
    });
    if (!doc) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    return await prisma.document.update({
      where: { id },
      data: {
        verificationStatus: status,
        verifiedAt: status === 'verified' ? new Date() : null,
        verifiedBy: status === 'verified' ? (verifierName || 'HR Compliance') : null,
      },
    });
  }

  /**
   * Get document for download
   */
  static async getDocumentForDownload(companyId: string, id: string) {
    const doc = await prisma.document.findFirst({
      where: { id, companyId },
    });

    if (!doc) {
      throw new Error('DOCUMENT_NOT_FOUND');
    }

    const fullPath = path.resolve(env.STORAGE_PATH || 'uploads', doc.filePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error('FILE_NOT_FOUND_ON_DISK');
    }

    return {
      doc,
      fullPath,
    };
  }

  /**
   * Dynamic Corporate HR Document Template Generator
   * Generates official HTML documents for Offer, Appointment, Relieving, and Experience Letters
   */
  static generateLetterTemplate(
    templateType: 'offer' | 'appointment' | 'relieving' | 'experience',
    vars: {
      employeeName: string;
      designation: string;
      department?: string;
      joiningDate?: string;
      relievingDate?: string;
      ctcAmount?: string;
      companyName?: string;
    }
  ): string {
    const company = vars.companyName || 'CMK HRMS Technologies India Pvt. Ltd.';
    const dateStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });

    let body = '';

    switch (templateType) {
      case 'offer':
        body = `
          <p>Dear <strong>${vars.employeeName}</strong>,</p>
          <p>We are delighted to offer you the position of <strong>${vars.designation}</strong> in our <strong>${vars.department || 'Operations'}</strong> team at ${company}.</p>
          <p>Your annual Cost to Company (CTC) will be <strong>${vars.ctcAmount || '₹5,40,000/-'}</strong> per annum, subject to statutory deductions as applicable under Indian Law.</p>
          <p>We expect you to join us on or before <strong>${vars.joiningDate || dateStr}</strong> at our corporate headquarters.</p>
        `;
        break;

      case 'appointment':
        body = `
          <p>Dear <strong>${vars.employeeName}</strong>,</p>
          <p>Consequent to your acceptance of our offer letter, we are pleased to confirm your formal appointment as <strong>${vars.designation}</strong> at ${company}, effective from <strong>${vars.joiningDate || dateStr}</strong>.</p>
          <p>You will be on probation for a period of six months from your date of joining. Upon satisfactory completion, your employment will be confirmed in writing.</p>
        `;
        break;

      case 'relieving':
        body = `
          <p>TO WHOMSOEVER IT MAY CONCERN</p>
          <p>This is to certify that <strong>${vars.employeeName}</strong> was employed with ${company} as <strong>${vars.designation}</strong> from <strong>${vars.joiningDate || '01 January 2024'}</strong> to <strong>${vars.relievingDate || dateStr}</strong>.</p>
          <p>They have been relieved from all their duties and responsibilities at the close of working hours on <strong>${vars.relievingDate || dateStr}</strong>. All company equipment and assets assigned to them have been duly handed over.</p>
        `;
        break;

      case 'experience':
        body = `
          <p>TO WHOMSOEVER IT MAY CONCERN</p>
          <p>This is to certify that <strong>${vars.employeeName}</strong> worked with ${company} as <strong>${vars.designation}</strong> in the <strong>${vars.department || 'Production'}</strong> Department.</p>
          <p>During their tenure, we found them to be sincere, hardworking, and dedicated to their responsibilities. Their conduct and character were exemplary throughout.</p>
          <p>We wish them all success in their future endeavors.</p>
        `;
        break;
    }

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${templateType.toUpperCase()} LETTER - ${vars.employeeName}</title>
  <style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #1e293b; padding: 40px; max-width: 800px; margin: 0 auto; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: center; }
    .company-title { font-size: 20px; font-weight: bold; color: #0f172a; }
    .doc-date { font-size: 13px; color: #64748b; }
    .content { font-size: 14px; min-height: 400px; }
    .footer { margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 12px; color: #64748b; }
    .signature { margin-top: 60px; font-size: 14px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="company-title">${company}</div>
      <div style="font-size: 12px; color: #64748b;">Industrial Area, Corporate Campus, India</div>
    </div>
    <div class="doc-date">Date: ${dateStr}</div>
  </div>

  <div class="content">
    ${body}

    <div class="signature">
      <p>For ${company}</p>
      <br><br>
      <p>Authorized Signatory</p>
      <p style="font-weight: normal; font-size: 12px; color: #64748b;">Human Resources & Talent Management</p>
    </div>
  </div>

  <div class="footer">
    <p>This is a computer-generated official document issued by CMK Enterprise HRMS.</p>
  </div>
</body>
</html>
    `;
  }
}
