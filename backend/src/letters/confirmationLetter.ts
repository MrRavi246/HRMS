import PDFDocument from 'pdfkit';
import {
  PAGE_WIDTH,
  PAGE_HEIGHT,
  MARGIN_LEFT,
  CONTENT_WIDTH,
  setupDocFonts,
  drawHeaderBanner,
  drawFooterBanner,
  drawStamp,
} from './common.js';

export interface ConfirmationLetterFields {
  refNo: string;
  date: string;
  salutation: string;
  name: string;
  employeeId: string;
  designationAtJoining: string;
  department: string;
  joiningDate: string;
  probationMonths?: number;
  probationEndDate: string;
  designationAtConfirmation: string;
  effectiveConfirmationDate: string;
  termsChanges?: string;
  signatory?: string;
}

export function renderConfirmationLetter(doc: typeof PDFDocument.prototype, fields: ConfirmationLetterFields) {
  const { fontRegular, fontBold } = setupDocFonts(doc);
  const probationMonths = fields.probationMonths || 3;
  const signatory = fields.signatory || 'Sr. Executive – HR';
  const termsChanges =
    fields.termsChanges && fields.termsChanges.trim()
      ? fields.termsChanges.trim()
      : 'all existing terms of employment, including basic salary, allowances, benefits, and working hours';

  drawHeaderBanner(doc);
  drawFooterBanner(doc);

  let y = 126;

  // Ref No & Date bar
  doc.font(fontBold).fontSize(9.5).fillColor('#111827');
  doc.text(`Ref No.: ${fields.refNo}`, MARGIN_LEFT, y);
  doc.text(`Date: ${fields.date}`, MARGIN_LEFT, y, { width: CONTENT_WIDTH, align: 'right' });
  y += 20;

  // Title
  doc.font(fontBold).fontSize(14).fillColor('#0f2b48').text('Confirmation Letter', MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'center',
    underline: true,
  });
  y += 22;

  // Recipient Block
  doc.font(fontRegular).fontSize(9.5).fillColor('#111827');
  doc.text('To,', MARGIN_LEFT, y);
  y += 14;
  doc.font(fontBold).text(`${fields.salutation} ${fields.name}`, MARGIN_LEFT, y);
  y += 14;
  doc.font(fontRegular).text(`Employee ID: ${fields.employeeId}`, MARGIN_LEFT, y);
  y += 14;
  doc.text(`Designation: ${fields.designationAtJoining}`, MARGIN_LEFT, y);
  y += 14;
  doc.text(`Department: ${fields.department}`, MARGIN_LEFT, y);
  y += 18;

  // Subject line
  doc.font(fontBold).fontSize(10).fillColor('#0f2b48');
  doc.text(
    'Subject: Confirmation of Employment after Successful Completion of Probation Period',
    MARGIN_LEFT,
    y
  );
  y += 18;

  // Salutation
  doc.font(fontBold).fontSize(10).fillColor('#111827');
  doc.text(`Dear ${fields.salutation} ${fields.name},`, MARGIN_LEFT, y);
  y += 16;

  // Body Paragraphs
  doc.font(fontRegular).fontSize(9.5).fillColor('#1f2937');

  // Paragraph 1: Joining & probation duration
  doc.text(
    `This is to inform you that you joined CMK Electro Power Pvt. Ltd. on ${fields.joiningDate} as ${fields.designationAtJoining} on a probationary basis. As per the terms of your appointment, your probationary period was ${probationMonths} months and ended on ${fields.probationEndDate}.`,
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 3 }
  );
  y = doc.y + 12;

  // Paragraph 2: Evaluation
  doc.text(
    'After reviewing your performance, conduct, and overall contribution during the probationary period, we are pleased to confirm that you have successfully completed your probation.',
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 3 }
  );
  y = doc.y + 12;

  // Paragraph 3: Confirmation role & effective date
  doc.text(
    `Accordingly, your services are hereby confirmed as a ${fields.designationAtConfirmation} of CMK Electro Power Pvt. Ltd., effective from ${fields.effectiveConfirmationDate}.`,
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 3 }
  );
  y = doc.y + 12;

  // Paragraph 4: Terms
  doc.text(
    `Your current terms of employment, including ${termsChanges}, shall continue as per the company policy.`,
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 3 }
  );
  y = doc.y + 12;

  // Paragraph 5: Appreciation
  doc.text(
    'We appreciate your sincere efforts and commitment during the probation period and look forward to your continued contribution towards the growth and success of the organization.',
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 3 }
  );
  y = doc.y + 12;

  // Paragraph 6: Well wishes
  doc.text('Wishing you all the best in your future endeavors with us.', MARGIN_LEFT, y);
  y = doc.y + 24;

  // Sign-off
  doc.font(fontBold).fontSize(9.5).fillColor('#0f2b48');
  doc.text('Yours faithfully,', MARGIN_LEFT, y);
  y += 13;
  doc.text(signatory, MARGIN_LEFT, y);
  y += 13;
  doc.font(fontRegular).text('CMK Electro Power Pvt. Ltd.', MARGIN_LEFT, y);
  y += 6;

  // Stamp
  drawStamp(doc, MARGIN_LEFT + 25, y, 82);
}
