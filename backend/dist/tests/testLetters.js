import { LetterService } from '../services/letter.service.js';
import { prisma } from '../config/prisma.js';
import fs from 'fs';
async function testLetterGeneration() {
    console.log('Testing PDF letter generation for all 4 letter types...');
    const comp = await prisma.company.findFirst();
    const companyId = comp?.id || 'comp-cmk-01';
    const user = await prisma.user.findFirst({ where: { companyId } });
    const userId = user?.id || 'user-admin';
    const meta = { ipAddress: '127.0.0.1', userAgent: 'LetterTest/1.0' };
    // 1. Offer Letter
    console.log('1. Generating Offer Letter...');
    const offerLetter = await LetterService.generateLetter(companyId, {
        type: 'offer',
        fields: {
            refNo: 'CMK/HR/Rjk/1',
            date: '24-Oct-2026',
            salutation: 'Mr.',
            candidateName: 'Test Candidate',
            designation: 'Design Engineer',
            department: 'NPD',
            workLocation: 'Rajkot',
            commencementDate: '01-Nov-2026',
            annualCtc: 480400,
            probationMonths: 3,
            signatoryText: 'CMK ELECTRO POWER PRIVATE LIMITED',
            wefDate: '01-Nov-2026',
            monthlyCtc: 40000,
            basic: 24000,
            hra: 14050,
            gross: 38050,
            pf: 1800,
            pt: 200,
            totalDeduction: 2000,
            netSalary: 36050,
            employerPf: 1950,
            bonus: 0,
            totalEmployerContrib: 1950,
        },
    }, userId, meta);
    console.log('Offer Letter created:', offerLetter.id, offerLetter.fileName, fs.statSync(offerLetter.fileUrl).size, 'bytes');
    // 2. Appointment Letter
    console.log('2. Generating Appointment Letter...');
    const apptLetter = await LetterService.generateLetter(companyId, {
        type: 'appointment',
        fields: {
            refNo: 'CMK/HR/Rjk/2',
            date: '01-Nov-2026',
            salutation: 'Mr.',
            name: 'Test Candidate',
            employeeId: 'EMP-1001',
            designation: 'Design Engineer',
            department: 'NPD',
            effectiveDate: '01-Nov-2026',
            placeOfWork: 'our Rajkot office/works',
            probationMonths: 3,
            annualCtc: 480400,
            monthlyCtc: 40000,
            noticeDuringProbation: 15,
            noticeAfterConfirmation: 90,
            signatory: 'HR Manager',
            useLetterhead: true,
        },
    }, userId, meta);
    console.log('Appointment Letter created:', apptLetter.id, apptLetter.fileName, fs.statSync(apptLetter.fileUrl).size, 'bytes');
    // 3. Confirmation Letter
    console.log('3. Generating Confirmation Letter...');
    const confLetter = await LetterService.generateLetter(companyId, {
        type: 'confirmation',
        fields: {
            refNo: 'CMK/HR/Rjk/3',
            date: '01-Feb-2027',
            salutation: 'Mr.',
            name: 'Test Candidate',
            employeeId: 'EMP-1001',
            designationAtJoining: 'Design Engineer',
            department: 'NPD',
            joiningDate: '01-Nov-2026',
            probationMonths: 3,
            probationEndDate: '31-Jan-2027',
            designationAtConfirmation: 'Design Engineer',
            effectiveConfirmationDate: '01-Feb-2027',
            termsChanges: 'basic salary revised to ₹ 28,000 with corresponding HRA and statutory allowances',
            signatory: 'Sr. Executive – HR',
        },
    }, userId, meta);
    console.log('Confirmation Letter created:', confLetter.id, confLetter.fileName, fs.statSync(confLetter.fileUrl).size, 'bytes');
    // 4. Termination Letter
    console.log('4. Generating Termination Letter...');
    const termLetter = await LetterService.generateLetter(companyId, {
        type: 'termination',
        fields: {
            refNo: 'CMK/HR/Rjk/4',
            date: '24-Oct-2026',
            name: 'Test Staff',
            designation: 'Field Technician',
            effectiveDate: 'immediate effect',
            reasonParagraph: 'Following formal performance reviews and managerial evaluations, the management has determined that current role deliverables do not align with operational standards.',
            exitFormalitiesParagraph: 'You are requested to complete all exit formalities, return all company property, equipment, identification cards, and keys immediately.',
            signatory: 'Authorized Signatory',
        },
    }, userId, meta);
    console.log('Termination Letter created:', termLetter.id, termLetter.fileName, fs.statSync(termLetter.fileUrl).size, 'bytes');
    console.log('All 4 letters successfully generated and verified on disk!');
}
testLetterGeneration().then(() => process.exit(0)).catch((err) => {
    console.error('Test error:', err);
    process.exit(1);
});
