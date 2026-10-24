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

export interface TerminationLetterFields {
  refNo?: string;
  date: string;
  salutation?: string;
  name: string;
  designation: string;
  effectiveDate: string;
  reasonParagraph: string;
  exitFormalitiesParagraph?: string;
  signatory?: string;
}

export function renderTerminationLetter(doc: typeof PDFDocument.prototype, fields: TerminationLetterFields) {
  const { fontRegular, fontBold } = setupDocFonts(doc);
  const signatory = fields.signatory || 'Authorized Signatory';
  const effectiveDate = fields.effectiveDate || 'immediate effect';
  const salutation = fields.salutation || 'Mr./Ms.';

  const defaultExit =
    'You are requested to complete all exit formalities and hand over any company property, access credentials, equipment, and company documentation immediately to the HR department.';
  const exitFormalities =
    fields.exitFormalitiesParagraph && fields.exitFormalitiesParagraph.trim()
      ? fields.exitFormalitiesParagraph.trim()
      : defaultExit;

  drawHeaderBanner(doc);
  drawFooterBanner(doc);

  let y = 126;

  // Title
  doc.font(fontBold).fontSize(14).fillColor('#991b1b').text('TERMINATION LETTER', MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'center',
    underline: true,
  });
  y += 24;

  // Ref No (if present) & Date bar
  doc.font(fontBold).fontSize(9.5).fillColor('#111827');
  if (fields.refNo) {
    doc.text(`Ref No.: ${fields.refNo}`, MARGIN_LEFT, y);
  }
  doc.text(`Date: ${fields.date}`, MARGIN_LEFT, y, { width: CONTENT_WIDTH, align: 'right' });
  y += 20;

  // Recipient Block
  doc.font(fontRegular).fontSize(9.5).fillColor('#111827');
  doc.text('To,', MARGIN_LEFT, y);
  y += 14;
  doc.font(fontBold).text(`${salutation} ${fields.name}`, MARGIN_LEFT, y);
  y += 14;
  doc.font(fontRegular).text(`Designation: ${fields.designation}`, MARGIN_LEFT, y);
  y += 20;

  // Subject line
  doc.font(fontBold).fontSize(10).fillColor('#991b1b');
  doc.text('Subject: Termination of Employment', MARGIN_LEFT, y);
  y += 18;

  // Salutation
  doc.font(fontBold).fontSize(10).fillColor('#111827');
  doc.text(`Dear ${fields.name},`, MARGIN_LEFT, y);
  y += 16;

  // Body Paragraphs
  doc.font(fontRegular).fontSize(9.5).fillColor('#1f2937');

  // Paragraph 1: Formal Notification
  doc.text(
    `This letter is to inform you that your employment with CMK Electro Power Pvt. Ltd., Rajkot is terminated with ${effectiveDate}.`,
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 3 }
  );
  y = doc.y + 14;

  // Paragraph 2: Reason for Termination (Mandatory free text provided by HR)
  doc.text(fields.reasonParagraph.trim(), MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'justify',
    lineGap: 3,
  });
  y = doc.y + 14;

  // Paragraph 3: Exit Formalities
  doc.text(exitFormalities, MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'justify',
    lineGap: 3,
  });
  y = doc.y + 14;

  // Paragraph 4: Well wishes
  doc.text('We wish you all the best for your future.', MARGIN_LEFT, y);
  y = doc.y + 24;

  // Sign-off
  doc.font(fontBold).fontSize(9.5).fillColor('#0f2b48');
  doc.text('For CMK Electro Power Pvt. Ltd.', MARGIN_LEFT, y);
  y += 14;
  doc.text(signatory, MARGIN_LEFT, y);
  y += 12;
  doc.font(fontRegular).fontSize(8.5).fillColor('#6b7280');
  doc.text('An ISO 9001:2015 Certified Company', MARGIN_LEFT, y);
  y += 6;

  // Stamp
  drawStamp(doc, MARGIN_LEFT + 25, y, 82);
}
