import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { prisma } from '../config/prisma.js';
import { PayrollConfigService } from './payrollConfig.service.js';
import { renderOfferLetter } from '../letters/offerLetter.js';
import { renderAppointmentLetter } from '../letters/appointmentLetter.js';
import { renderConfirmationLetter } from '../letters/confirmationLetter.js';
import { renderTerminationLetter } from '../letters/terminationLetter.js';
export class LetterService {
    /**
     * Resolve private letters storage directory
     */
    static getStorageDir() {
        const basePath = process.env.STORAGE_PATH || path.resolve(process.cwd(), 'uploads');
        const privateDir = path.join(basePath, 'private', 'letters');
        if (!fs.existsSync(privateDir)) {
            fs.mkdirSync(privateDir, { recursive: true });
        }
        return privateDir;
    }
    /**
     * Generates the next sequential reference number atomically
     */
    static async getNextRefNo(companyId, letterType) {
        return await prisma.$transaction(async (tx) => {
            let seq = await tx.letterSequence.findUnique({
                where: {
                    companyId_letterType: { companyId, letterType },
                },
            });
            if (!seq) {
                seq = await tx.letterSequence.create({
                    data: {
                        companyId,
                        letterType,
                        lastNumber: 1,
                    },
                });
                return `CMK/HR/Rjk/1`;
            }
            const nextNum = seq.lastNumber + 1;
            await tx.letterSequence.update({
                where: { id: seq.id },
                data: { lastNumber: nextNum },
            });
            return `CMK/HR/Rjk/${nextNum}`;
        });
    }
    /**
     * Prefills letter fields from database records (Application, Candidate, Employee, Payroll helpers)
     */
    static async getPrefill(companyId, letterType, applicationId, employeeId) {
        const todayIST = new Date().toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Kolkata',
        }).replace(/ /g, '-'); // e.g. 24-Oct-2026
        const fields = {
            date: todayIST,
            salutation: 'Mr.',
        };
        const missingRequired = [];
        // Peek at next reference number (without committing increment until generation)
        const existingSeq = await prisma.letterSequence.findUnique({
            where: {
                companyId_letterType: { companyId, letterType },
            },
        });
        const nextSeqNum = (existingSeq?.lastNumber || 0) + 1;
        const defaultRefNo = `CMK/HR/Rjk/${nextSeqNum}`;
        fields.refNo = defaultRefNo;
        if (letterType === 'offer') {
            let candidate = null;
            let job = null;
            if (applicationId) {
                const app = await prisma.jobApplication.findUnique({
                    where: { id: applicationId },
                    include: { candidate: true, jobOpening: true },
                });
                if (app) {
                    candidate = app.candidate;
                    job = app.jobOpening;
                }
            }
            const candidateName = candidate?.name || '';
            const designation = job?.title || candidate?.currentRole || '';
            const department = job?.department || 'Engineering';
            const annualCtc = Number(candidate?.expectedCtc) || 480400;
            const monthlyCtc = Math.round(annualCtc / 12);
            // CTC Annexure prefill using PayrollConfigService
            const basic = Math.round(monthlyCtc * 0.6); // 60% of monthly CTC as basic
            const hra = Math.round(monthlyCtc * 0.35); // 35% as HRA
            const pf = PayrollConfigService.calculatePF(basic, true);
            const pt = 200;
            const gross = basic + hra;
            const totalDeduction = pf + pt;
            const netSalary = gross - totalDeduction;
            const employerPf = PayrollConfigService.calculateEmployerPF(basic, true);
            const bonus = 0;
            const totalEmployerContrib = employerPf + bonus;
            fields.candidateName = candidateName;
            fields.designation = designation;
            fields.department = department;
            fields.workLocation = 'Rajkot';
            fields.commencementDate = todayIST;
            fields.annualCtc = annualCtc;
            fields.probationMonths = 3;
            fields.signatoryText = 'CMK ELECTRO POWER PRIVATE LIMITED';
            // Annexure
            fields.wefDate = todayIST;
            fields.monthlyCtc = monthlyCtc;
            fields.basic = basic;
            fields.hra = hra;
            fields.gross = gross;
            fields.pf = pf;
            fields.pt = pt;
            fields.totalDeduction = totalDeduction;
            fields.netSalary = netSalary;
            fields.employerPf = employerPf;
            fields.bonus = bonus;
            fields.totalEmployerContrib = totalEmployerContrib;
            if (!candidateName)
                missingRequired.push('candidateName');
            if (!designation)
                missingRequired.push('designation');
            if (!department)
                missingRequired.push('department');
            if (!fields.commencementDate)
                missingRequired.push('commencementDate');
            if (!annualCtc)
                missingRequired.push('annualCtc');
        }
        else if (letterType === 'appointment') {
            let emp = null;
            if (employeeId) {
                emp = await prisma.employee.findUnique({
                    where: { id: employeeId },
                    include: { user: true, salaryStructure: true },
                });
            }
            else if (applicationId) {
                const app = await prisma.jobApplication.findUnique({
                    where: { id: applicationId },
                    include: { candidate: true, jobOpening: true },
                });
                if (app?.candidate?.employeeId) {
                    emp = await prisma.employee.findUnique({
                        where: { id: app.candidate.employeeId },
                        include: { user: true, salaryStructure: true },
                    });
                }
            }
            const name = emp?.user?.name || '';
            const employeeCode = emp?.employeeCode || '';
            const designation = emp?.designation || '';
            const department = emp?.department || '';
            const joiningDate = emp?.joiningDate
                ? new Date(emp.joiningDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    timeZone: 'Asia/Kolkata',
                }).replace(/ /g, '-')
                : todayIST;
            const annualCtc = Number(emp?.salaryStructure?.ctc) || 480400;
            const monthlyCtc = Math.round(annualCtc / 12);
            fields.name = name;
            fields.employeeId = employeeCode;
            fields.designation = designation;
            fields.department = department;
            fields.effectiveDate = joiningDate;
            fields.placeOfWork = 'our Rajkot office/works';
            fields.probationMonths = emp?.probationMonths || 3;
            fields.annualCtc = annualCtc;
            fields.monthlyCtc = monthlyCtc;
            fields.noticeDuringProbation = 15;
            fields.noticeAfterConfirmation = 90;
            fields.signatory = 'HR Manager';
            fields.useLetterhead = true;
            if (!name)
                missingRequired.push('name');
            if (!employeeCode)
                missingRequired.push('employeeId');
            if (!designation)
                missingRequired.push('designation');
            if (!department)
                missingRequired.push('department');
            if (!fields.effectiveDate)
                missingRequired.push('effectiveDate');
        }
        else if (letterType === 'confirmation') {
            let emp = null;
            if (employeeId) {
                emp = await prisma.employee.findUnique({
                    where: { id: employeeId },
                    include: { user: true },
                });
            }
            const name = emp?.user?.name || '';
            const employeeCode = emp?.employeeCode || '';
            const designation = emp?.designation || '';
            const department = emp?.department || '';
            const joiningDate = emp?.joiningDate
                ? new Date(emp.joiningDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    timeZone: 'Asia/Kolkata',
                }).replace(/ /g, '-')
                : todayIST;
            const probationEndDate = emp?.probationEndDate
                ? new Date(emp.probationEndDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    timeZone: 'Asia/Kolkata',
                }).replace(/ /g, '-')
                : todayIST;
            fields.name = name;
            fields.employeeId = employeeCode;
            fields.designationAtJoining = designation;
            fields.department = department;
            fields.joiningDate = joiningDate;
            fields.probationMonths = emp?.probationMonths || 3;
            fields.probationEndDate = probationEndDate;
            fields.designationAtConfirmation = designation;
            fields.effectiveConfirmationDate = todayIST;
            fields.termsChanges = '';
            fields.signatory = 'Sr. Executive – HR';
            if (!name)
                missingRequired.push('name');
            if (!employeeCode)
                missingRequired.push('employeeId');
            if (!designation)
                missingRequired.push('designationAtJoining');
            if (!fields.joiningDate)
                missingRequired.push('joiningDate');
            if (!fields.probationEndDate)
                missingRequired.push('probationEndDate');
            if (!fields.designationAtConfirmation)
                missingRequired.push('designationAtConfirmation');
            if (!fields.effectiveConfirmationDate)
                missingRequired.push('effectiveConfirmationDate');
        }
        else if (letterType === 'termination') {
            let emp = null;
            if (employeeId) {
                emp = await prisma.employee.findUnique({
                    where: { id: employeeId },
                    include: { user: true },
                });
            }
            const name = emp?.user?.name || '';
            const designation = emp?.designation || '';
            fields.name = name;
            fields.designation = designation;
            fields.effectiveDate = 'immediate effect';
            // Neutral starter prompt; never real incident text
            fields.reasonParagraph = '';
            fields.exitFormalitiesParagraph =
                'You are requested to complete all exit formalities and hand over any company property, access credentials, equipment, and company documentation immediately to the HR department.';
            fields.signatory = 'Authorized Signatory';
            if (!name)
                missingRequired.push('name');
            if (!designation)
                missingRequired.push('designation');
            if (!fields.effectiveDate)
                missingRequired.push('effectiveDate');
            missingRequired.push('reasonParagraph'); // Always required free text for termination
        }
        return {
            letterType,
            refNo: defaultRefNo,
            fields,
            missingRequired,
        };
    }
    /**
     * Generates PDF letter on disk, stores GeneratedLetter row, and logs audit trail
     */
    static async generateLetter(companyId, params, userId, meta = {}) {
        const { type, applicationId, employeeId, fields } = params;
        // 1. Mandatory field validation & auto-defaults
        if (!fields.date) {
            fields.date = new Date().toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                timeZone: 'Asia/Kolkata',
            }).replace(/ /g, '-');
        }
        if (!fields.refNo) {
            fields.refNo = await this.getNextRefNo(companyId, type);
        }
        if (type === 'offer') {
            if (!fields.candidateName)
                throw new Error('MISSING_FIELD: Candidate name is required.');
            if (!fields.designation)
                throw new Error('MISSING_FIELD: Designation is required.');
            if (!fields.commencementDate)
                throw new Error('MISSING_FIELD: Date of commencement is required.');
            if (!fields.annualCtc)
                throw new Error('MISSING_FIELD: Annual CTC is required.');
            if (!fields.monthlyCtc)
                throw new Error('MISSING_FIELD: Monthly CTC is required.');
            if (!fields.basic)
                throw new Error('MISSING_FIELD: Basic salary is required in annexure.');
            if (!fields.hra)
                throw new Error('MISSING_FIELD: HRA is required in annexure.');
        }
        else if (type === 'appointment') {
            if (!fields.name)
                throw new Error('MISSING_FIELD: Employee name is required.');
            if (!fields.employeeId)
                throw new Error('MISSING_FIELD: Employee ID is required.');
            if (!fields.designation)
                throw new Error('MISSING_FIELD: Designation is required.');
            if (!fields.effectiveDate)
                throw new Error('MISSING_FIELD: Effective date is required.');
            if (!fields.annualCtc)
                throw new Error('MISSING_FIELD: Annual CTC is required.');
        }
        else if (type === 'confirmation') {
            if (!fields.name)
                throw new Error('MISSING_FIELD: Employee name is required.');
            if (!fields.employeeId)
                throw new Error('MISSING_FIELD: Employee ID is required.');
            if (!fields.joiningDate)
                throw new Error('MISSING_FIELD: Joining date is required.');
            if (!fields.probationEndDate)
                throw new Error('MISSING_FIELD: Probation end date is required.');
            if (!fields.designationAtConfirmation)
                throw new Error('MISSING_FIELD: Designation at confirmation is required.');
            if (!fields.effectiveConfirmationDate)
                throw new Error('MISSING_FIELD: Effective confirmation date is required.');
        }
        else if (type === 'termination') {
            if (!fields.name)
                throw new Error('MISSING_FIELD: Employee name is required.');
            if (!fields.designation)
                throw new Error('MISSING_FIELD: Designation is required.');
            if (!fields.effectiveDate)
                throw new Error('MISSING_FIELD: Effective date is required.');
            if (!fields.reasonParagraph || !fields.reasonParagraph.trim()) {
                throw new Error('MISSING_FIELD: Reason paragraph is required for termination letters.');
            }
        }
        // 2. Commit sequence increment if refNo was generated automatically
        const existingSeq = await prisma.letterSequence.findUnique({
            where: { companyId_letterType: { companyId, letterType: type } },
        });
        const matchSeq = fields.refNo.match(/CMK\/HR\/Rjk\/(\d+)/);
        if (matchSeq) {
            const num = parseInt(matchSeq[1], 10);
            if (!isNaN(num) && (!existingSeq || num > existingSeq.lastNumber)) {
                await prisma.letterSequence.upsert({
                    where: { companyId_letterType: { companyId, letterType: type } },
                    update: { lastNumber: num },
                    create: { companyId, letterType: type, lastNumber: num },
                });
            }
        }
        // 3. Determine output file path
        const storageDir = this.getStorageDir();
        const recipientName = (fields.candidateName || fields.name || 'document').replace(/[^a-zA-Z0-9_-]/g, '_');
        const fileName = `${type}_${recipientName}_${Date.now()}.pdf`;
        const filePath = path.join(storageDir, fileName);
        // 4. Generate PDF using PDFKit
        await new Promise((resolve, reject) => {
            const doc = new PDFDocument({
                size: 'A4',
                margin: 0,
                autoFirstPage: true,
            });
            const writeStream = fs.createWriteStream(filePath);
            doc.pipe(writeStream);
            try {
                if (type === 'offer') {
                    renderOfferLetter(doc, fields);
                }
                else if (type === 'appointment') {
                    renderAppointmentLetter(doc, fields);
                }
                else if (type === 'confirmation') {
                    renderConfirmationLetter(doc, fields);
                }
                else if (type === 'termination') {
                    renderTerminationLetter(doc, fields);
                }
                doc.end();
            }
            catch (err) {
                doc.end();
                reject(err);
            }
            writeStream.on('finish', () => resolve());
            writeStream.on('error', (err) => reject(err));
        });
        // 5. Check if regenerating to increment version
        const existingLetter = await prisma.generatedLetter.findFirst({
            where: {
                companyId,
                letterType: type,
                ...(applicationId ? { applicationId } : {}),
                ...(employeeId ? { employeeId } : {}),
            },
            orderBy: { version: 'desc' },
        });
        const version = existingLetter ? existingLetter.version + 1 : 1;
        // 6. Save GeneratedLetter record
        const letter = await prisma.generatedLetter.create({
            data: {
                companyId,
                letterType: type,
                refNo: fields.refNo,
                applicationId: applicationId || null,
                employeeId: employeeId || null,
                payload: fields,
                fileUrl: filePath,
                fileName,
                version,
                generatedById: userId,
            },
        });
        // 7. Lifecycle transitions on Offer generation
        if (type === 'offer' && applicationId) {
            const app = await prisma.jobApplication.findUnique({ where: { id: applicationId } });
            if (app) {
                await prisma.jobApplication.update({
                    where: { id: applicationId },
                    data: { stage: 'offer_sent' },
                });
                await prisma.candidateActivity.create({
                    data: {
                        companyId,
                        candidateId: app.candidateId,
                        applicationId,
                        type: 'offer_sent',
                        fromStage: app.stage || 'selected',
                        toStage: 'offer_sent',
                        note: `Offer letter ${fields.refNo} generated with annual CTC of ${fields.annualCtc}. Ref: ${fields.refNo}`,
                        performedById: userId,
                    },
                }).catch(() => { });
            }
        }
        // 8. Write AuditLog
        await prisma.auditLog.create({
            data: {
                companyId,
                userId,
                event: 'letter.generated',
                ipAddress: meta.ipAddress || '127.0.0.1',
                userAgent: meta.userAgent || 'Unknown',
                payload: {
                    letterId: letter.id,
                    letterType: type,
                    refNo: fields.refNo,
                    applicationId,
                    employeeId,
                    version,
                },
            },
        });
        return letter;
    }
    /**
     * Retrieves letter generation history for an application or employee
     */
    static async getLetters(companyId, filter) {
        const where = { companyId };
        if (filter.applicationId)
            where.applicationId = filter.applicationId;
        if (filter.employeeId)
            where.employeeId = filter.employeeId;
        if (filter.letterType)
            where.letterType = filter.letterType;
        return await prisma.generatedLetter.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                application: {
                    include: { candidate: true, jobOpening: true },
                },
                employee: {
                    include: { user: true },
                },
            },
        });
    }
    /**
     * Authorizes and serves letter download
     */
    static async getLetterForDownload(companyId, letterId, caller, meta = {}) {
        const letter = await prisma.generatedLetter.findFirst({
            where: { id: letterId, companyId },
        });
        if (!letter) {
            throw new Error('NOT_FOUND: Letter record not found.');
        }
        const isHrOrAdmin = caller.role === 'super_admin' || caller.role === 'hr_manager';
        // Non-HR users can only download their OWN Appointment or Confirmation letters
        if (!isHrOrAdmin) {
            const allowedTypes = ['appointment', 'confirmation'];
            const isOwnLetter = caller.employeeId && letter.employeeId === caller.employeeId;
            if (!isOwnLetter || !allowedTypes.includes(letter.letterType)) {
                throw new Error('FORBIDDEN: You do not have permission to download this letter.');
            }
        }
        if (!fs.existsSync(letter.fileUrl)) {
            throw new Error('FILE_NOT_FOUND: Letter PDF file is missing on server storage.');
        }
        // Write download audit log
        await prisma.auditLog.create({
            data: {
                companyId,
                userId: caller.id,
                event: 'letter.downloaded',
                ipAddress: meta.ipAddress || '127.0.0.1',
                userAgent: meta.userAgent || 'Unknown',
                payload: {
                    letterId: letter.id,
                    letterType: letter.letterType,
                    refNo: letter.refNo,
                    downloadedByRole: caller.role,
                },
            },
        }).catch(() => { });
        return { letter, filePath: letter.fileUrl };
    }
}
