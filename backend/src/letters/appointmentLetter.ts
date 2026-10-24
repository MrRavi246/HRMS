import PDFDocument from 'pdfkit';
import {
  PAGE_WIDTH,
  PAGE_HEIGHT,
  MARGIN_LEFT,
  CONTENT_WIDTH,
  setupDocFonts,
  drawHeaderBanner,
  drawFooterBanner,
  currSymbol,
} from './common.js';
import { formatIndianNumber } from '../utils/numberToWords.js';

export interface AppointmentLetterFields {
  refNo: string;
  date: string;
  salutation: string;
  name: string;
  employeeId: string;
  designation: string;
  department: string;
  effectiveDate: string;
  placeOfWork?: string;
  probationMonths?: number;
  annualCtc: number;
  monthlyCtc?: number;
  noticeDuringProbation?: number;
  noticeAfterConfirmation?: number;
  signatory?: string;
  useLetterhead?: boolean;
}

export function renderAppointmentLetter(doc: typeof PDFDocument.prototype, fields: AppointmentLetterFields) {
  const { fontRegular, fontBold, hasRupee } = setupDocFonts(doc);
  const sym = currSymbol(hasRupee);
  const useLetterhead = fields.useLetterhead !== false; // default true

  const placeOfWork = fields.placeOfWork || 'our Rajkot office/works';
  const probationMonths = fields.probationMonths || 3;
  const noticeDuringProbation = fields.noticeDuringProbation || 15;
  const noticeAfterConfirmation = fields.noticeAfterConfirmation || 90;
  const signatory = fields.signatory || 'HR Manager';
  const monthlyCtc = fields.monthlyCtc || Math.round(Number(fields.annualCtc) / 12);

  // If using letterhead, draw header and footer banner
  let y = 40;
  if (useLetterhead) {
    drawHeaderBanner(doc);
    drawFooterBanner(doc);
    y = 126;
  }

  // Ref No & Date bar
  doc.font(fontBold).fontSize(9.5).fillColor('#111827');
  doc.text(`Ref No.: ${fields.refNo}`, MARGIN_LEFT, y);
  doc.text(`Date: ${fields.date}`, MARGIN_LEFT, y, { width: CONTENT_WIDTH, align: 'right' });
  y += 18;

  // Title
  doc.font(fontBold).fontSize(14).fillColor('#0f2b48').text('Appointment Letter', MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'center',
    underline: true,
  });
  y += 20;

  // Recipient Block
  doc.font(fontRegular).fontSize(9.5).fillColor('#111827');
  doc.text('To,', MARGIN_LEFT, y);
  y += 13;
  doc.font(fontBold).text(`${fields.salutation} ${fields.name}`, MARGIN_LEFT, y);
  y += 13;
  doc.font(fontRegular).text(`Employee ID: ${fields.employeeId}`, MARGIN_LEFT, y);
  y += 13;
  doc.text(`Designation: ${fields.designation}`, MARGIN_LEFT, y);
  y += 13;
  doc.text(`Department: ${fields.department}`, MARGIN_LEFT, y);
  y += 15;

  // Subject line
  doc.font(fontBold).fontSize(9.5).fillColor('#0f2b48');
  doc.text(
    `Subject: Appointment as ${fields.designation} at CMK Electro Power Pvt. Ltd.`,
    MARGIN_LEFT,
    y
  );
  y += 15;

  // Salutation & Opening
  doc.font(fontBold).fontSize(9.5).fillColor('#111827');
  doc.text(`Dear ${fields.salutation} ${fields.name},`, MARGIN_LEFT, y);
  y += 13;

  doc.font(fontRegular).fontSize(9).fillColor('#1f2937');
  doc.text(
    `With reference to your application and the subsequent interview, we are pleased to appoint you as ${fields.designation} in the ${fields.department} department of CMK Electro Power Pvt. Ltd., with effect from ${fields.effectiveDate}, on the following terms and conditions:`,
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 2 }
  );
  y = doc.y + 10;

  // 9 Numbered Clauses
  const numIndent = MARGIN_LEFT;
  const textIndent = MARGIN_LEFT + 18;
  const textW = CONTENT_WIDTH - 18;

  const clauses = [
    {
      num: '1.',
      title: 'Place of Work: ',
      text: `Your initial place of posting will be at ${placeOfWork}. The company may transfer or depute you to any other location, department or role as per business requirements.`,
    },
    {
      num: '2.',
      title: 'Probation: ',
      text: `You will be on probation for a period of ${probationMonths} months from the date of joining. Upon satisfactory performance and conduct, your services will be confirmed in writing. The company may extend the probation period if required.`,
    },
    {
      num: '3.',
      title: 'Remuneration: ',
      text: `Your CTC will be ${sym} ${formatIndianNumber(fields.annualCtc)} per annum (${sym} ${formatIndianNumber(monthlyCtc)} per month). Statutory deductions such as PF and Professional Tax will be made as applicable.`,
    },
    {
      num: '4.',
      title: 'Working Hours: ',
      text: 'Your working hours will be as per company policy, and you may be required to work additional hours or on holidays depending on business needs.',
    },
    {
      num: '5.',
      title: 'Leave & Holidays: ',
      text: 'You will be entitled to leave and holidays as per company policy in force from time to time.',
    },
    {
      num: '6.',
      title: 'Notice Period: ',
      text: `During probation, either party may terminate this employment by giving ${noticeDuringProbation} days' written notice. After confirmation, the notice period will be ${noticeAfterConfirmation} days, or salary in lieu thereof.`,
    },
    {
      num: '7.',
      title: 'Confidentiality: ',
      text: 'You shall not disclose any confidential information of the company, including customer data, pricing, drawings, and business processes, during or after your employment.',
    },
    {
      num: '8.',
      title: 'Conduct: ',
      text: 'You shall abide by the rules, policies and code of conduct of the company. Any breach may lead to disciplinary action, including termination of service.',
    },
    {
      num: '9.',
      title: 'Documents: ',
      text: 'This appointment is subject to verification of your documents and credentials submitted. Any false information will make this appointment liable to cancellation.',
    },
  ];

  for (const c of clauses) {
    doc.font(fontBold).fontSize(8.5).fillColor('#111827');
    doc.text(c.num, numIndent, y);
    doc.text(c.title, textIndent, y, { continued: true });
    doc.font(fontRegular).fillColor('#374151').text(c.text, { width: textW, lineGap: 1.5 });
    y = doc.y + 4;
  }

  y += 4;
  doc.font(fontRegular).fontSize(8.5).fillColor('#111827');
  doc.text(
    'Please sign and return the duplicate copy of this letter as a token of your acceptance of the above terms. We welcome you to the CMK family and wish you a successful career with us.',
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, lineGap: 2 }
  );
  y += 24;

  // Closing Sign-off & Acceptance split
  doc.font(fontBold).fontSize(8.5).fillColor('#0f2b48');
  doc.text('Yours faithfully,', MARGIN_LEFT, y);
  y += 11;
  doc.text(signatory, MARGIN_LEFT, y);
  y += 11;
  doc.font(fontRegular).text('CMK Electro Power Pvt. Ltd.', MARGIN_LEFT, y);
  y += 16;

  // Acceptance Box
  doc.rect(MARGIN_LEFT, y, CONTENT_WIDTH, 34).strokeColor('#d1d5db').lineWidth(0.5).stroke();
  doc.font(fontBold).fontSize(8).fillColor('#111827');
  doc.text('Acceptance: I have read and understood the above terms and accept the appointment.', MARGIN_LEFT + 8, y + 5);
  doc.font(fontRegular).fontSize(8).fillColor('#4b5563');
  doc.text('Signature: __________________________', MARGIN_LEFT + 8, y + 19);
  doc.text(`Name: ${fields.name}`, MARGIN_LEFT + 190, y + 19);
  doc.text('Date: ______________', MARGIN_LEFT + 360, y + 19);
}
