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
  currSymbol,
} from './common.js';
import { formatIndianNumber } from '../utils/numberToWords.js';

export interface OfferLetterFields {
  refNo: string;
  date: string;
  salutation: string;
  candidateName: string;
  designation: string;
  department: string;
  workLocation?: string;
  commencementDate: string;
  annualCtc: number;
  probationMonths?: number;
  documentsList?: string[];
  signatoryText?: string;

  // Annexure
  wefDate: string;
  monthlyCtc: number;
  basic: number;
  hra: number;
  gross?: number;
  pf: number;
  pt?: number;
  totalDeduction?: number;
  netSalary?: number;
  employerPf: number;
  bonus?: number;
  totalEmployerContrib?: number;
}

export function renderOfferLetter(doc: typeof PDFDocument.prototype, fields: OfferLetterFields) {
  const { fontRegular, fontBold, hasRupee } = setupDocFonts(doc);
  const sym = currSymbol(hasRupee);
  const workLocation = fields.workLocation || 'Rajkot';
  const probationMonths = fields.probationMonths || 3;
  const signatoryText = fields.signatoryText || 'CMK ELECTRO POWER PRIVATE LIMITED';

  // Computed values with fallbacks
  const gross = fields.gross !== undefined ? fields.gross : (Number(fields.basic) + Number(fields.hra));
  const pt = fields.pt !== undefined ? fields.pt : 200;
  const totalDeduction = fields.totalDeduction !== undefined ? fields.totalDeduction : (Number(fields.pf) + pt);
  const netSalary = fields.netSalary !== undefined ? fields.netSalary : (gross - totalDeduction);
  const bonus = fields.bonus !== undefined ? fields.bonus : 0;
  const totalEmployerContrib = fields.totalEmployerContrib !== undefined ? fields.totalEmployerContrib : (Number(fields.employerPf) + bonus);

  const defaultDocs = [
    'Date of Birth proof certificate (Copy of passport / birth certificate / S.S.C) (Two Copies)',
    'Photocopy of Academic Certificates (all from 10th to Highest)',
    'Photocopy of Resignation Letter with acknowledgement – if applicable.',
    'Aadhar Card copy-1, Pan Card copy-1, driving license copy -1.',
    'Relieving letter from previous employer (Photocopy) – if applicable.',
    'Four passport size photographs (Recent)',
    'Bank Statement (six months) – if applicable.',
  ];
  const docsList = fields.documentsList && fields.documentsList.length > 0 ? fields.documentsList : defaultDocs;

  // ==========================================
  // PAGE 1: Offer Terms & Document Submission
  // ==========================================
  drawHeaderBanner(doc);
  drawFooterBanner(doc);

  let y = 126;

  // Header Title
  doc.font(fontBold).fontSize(14).fillColor('#0f2b48').text('OFFER LETTER', MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'center',
  });
  y += 22;

  // Ref No & Date bar
  doc.font(fontBold).fontSize(10).fillColor('#111827');
  doc.text(`Ref : ${fields.refNo}`, MARGIN_LEFT, y);
  doc.text(`Date : ${fields.date}`, MARGIN_LEFT, y, { width: CONTENT_WIDTH, align: 'right' });
  y += 18;

  // Salutation & Congratulations
  doc.font(fontBold).fontSize(10.5).fillColor('#1e3a8a');
  doc.text(`Dear ${fields.salutation} ${fields.candidateName},`, MARGIN_LEFT, y);
  y += 16;

  doc.font(fontBold).fontSize(10.5).fillColor('#059669');
  doc.text('Congratulations!!', MARGIN_LEFT, y);
  y += 14;

  // Preamble text
  doc.font(fontRegular).fontSize(9.5).fillColor('#1f2937');
  doc.text(
    'We are pleased to offer you an Employment with M/S CMK ELECTROPOWER PVT.LTD. based on the interview discussions you had with us and your application submitted to us. Details of the terms and conditions of offer are as under:',
    MARGIN_LEFT,
    y,
    { width: CONTENT_WIDTH, align: 'justify', lineGap: 2.5 }
  );
  y = doc.y + 10;

  // Terms Bullets
  const bulletIndent = MARGIN_LEFT + 14;
  const bulletWidth = CONTENT_WIDTH - 14;

  doc.font(fontRegular).fontSize(9.5).fillColor('#111827');

  // Bullet 1: Designation & Department
  doc.text('•', MARGIN_LEFT + 2, y);
  doc.text(
    `You will be designated as ${fields.designation} and Department will be ${fields.department} at ${workLocation}.`,
    bulletIndent,
    y,
    { width: bulletWidth }
  );
  y = doc.y + 5;

  // Bullet 2: Commencement Date
  doc.text('•', MARGIN_LEFT + 2, y);
  doc.text(`Your date of commencement of Employment will be ${fields.commencementDate}.`, bulletIndent, y, {
    width: bulletWidth,
  });
  y = doc.y + 5;

  // Bullet 3: Compensation
  doc.text('•', MARGIN_LEFT + 2, y);
  doc.text(
    `You will be entitled to receive compensation and benefits of ${sym} ${formatIndianNumber(fields.annualCtc)} PA CTC as per the enclosed Annexure (Salary Structure).`,
    bulletIndent,
    y,
    { width: bulletWidth }
  );
  y = doc.y + 5;

  // Bullet 4: Probation
  doc.text('•', MARGIN_LEFT + 2, y);
  doc.text(
    `You will be on probation for a period of ${probationMonths} months from the date of joining.`,
    bulletIndent,
    y,
    { width: bulletWidth }
  );
  y = doc.y + 10;

  // Documents Required Heading
  doc.font(fontBold).fontSize(9.5).fillColor('#111827');
  doc.text(`Please submit the below listed documents / details on your day of joining i.e. ${fields.commencementDate}:`, MARGIN_LEFT, y);
  y += 15;

  // Documents List
  doc.font(fontRegular).fontSize(8.5).fillColor('#374151');
  for (let i = 0; i < docsList.length; i++) {
    doc.text(`${i + 1}.`, MARGIN_LEFT + 8, y);
    doc.text(docsList[i], MARGIN_LEFT + 24, y, { width: CONTENT_WIDTH - 24, lineGap: 1.5 });
    y += 14;
  }

  y += 8;
  doc.font(fontRegular).fontSize(9.5).fillColor('#111827');
  doc.text('Kindly sign a copy of this letter as a token of your acceptance of this offer.', MARGIN_LEFT, y);
  y += 14;
  doc.text('Looking forward to a long and mutually beneficial career with us.', MARGIN_LEFT, y);
  y += 16;

  // Signatory & Stamp
  doc.font(fontBold).fontSize(9.5).fillColor('#0f2b48');
  doc.text(signatoryText, MARGIN_LEFT, y);
  y += 4;
  drawStamp(doc, MARGIN_LEFT + 15, y, 78);
  y += 58;
  doc.font(fontBold).fontSize(8.5).fillColor('#4b5563');
  doc.text('Authorized Signatory', MARGIN_LEFT, y);

  // ==========================================
  // PAGE 2: Annexure - CTC Salary Structure
  // ==========================================
  doc.addPage();
  drawHeaderBanner(doc);
  drawFooterBanner(doc);

  y = 126;

  // Title Box
  doc.font(fontBold).fontSize(13).fillColor('#0f2b48').text('CMK Electro Power Pvt. Ltd.', MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'center',
  });
  y += 17;
  doc.font(fontBold).fontSize(11).fillColor('#1e3a8a').text('ANNEXURE – CTC SALARY STRUCTURE', MARGIN_LEFT, y, {
    width: CONTENT_WIDTH,
    align: 'center',
  });
  y += 20;

  // Metadata Grid (2 columns x 3 rows)
  const metaLeftX = MARGIN_LEFT;
  const metaMidX = MARGIN_LEFT + CONTENT_WIDTH / 2;
  const colW = CONTENT_WIDTH / 2 - 5;
  const rowH = 15;

  doc.font(fontRegular).fontSize(8.5).fillColor('#374151');

  // Row 1
  doc.font(fontBold).text('Name of Employee:', metaLeftX, y);
  doc.font(fontRegular).text(fields.candidateName, metaLeftX + 105, y);
  doc.font(fontBold).text('Designation:', metaMidX, y);
  doc.font(fontRegular).text(fields.designation, metaMidX + 75, y);
  y += rowH;

  // Row 2
  doc.font(fontBold).text('Department:', metaLeftX, y);
  doc.font(fontRegular).text(fields.department, metaLeftX + 105, y);
  doc.font(fontBold).text('W.e.f.:', metaMidX, y);
  doc.font(fontRegular).text(fields.wefDate, metaMidX + 75, y);
  y += rowH;

  // Row 3
  doc.font(fontBold).text('CTC (Monthly):', metaLeftX, y);
  doc.font(fontBold).fillColor('#059669').text(`${sym} ${formatIndianNumber(fields.monthlyCtc)}`, metaLeftX + 105, y);
  doc.font(fontBold).fillColor('#111827').text('Work Location:', metaMidX, y);
  doc.font(fontRegular).text(workLocation, metaMidX + 75, y);
  y += rowH + 6;

  // Table 1: Particulars & Amount
  const tblX = MARGIN_LEFT;
  const tblW = CONTENT_WIDTH;
  const descW = 345;
  const valW = tblW - descW;

  const drawRow = (label: string, value: string, isHeader = false, isHighlight = false, isSubtotal = false) => {
    const h = isHeader ? 18 : 15;

    // Background
    if (isHeader) {
      doc.rect(tblX, y, tblW, h).fill('#0f2b48');
    } else if (isHighlight) {
      doc.rect(tblX, y, tblW, h).fill('#ecfdf5');
    } else if (isSubtotal) {
      doc.rect(tblX, y, tblW, h).fill('#f3f4f6');
    }

    // Border
    doc.rect(tblX, y, tblW, h).strokeColor('#d1d5db').lineWidth(0.5).stroke();
    doc.moveTo(tblX + descW, y).lineTo(tblX + descW, y + h).stroke();

    // Text
    doc.fontSize(isHeader ? 9 : 8.5);
    doc.font(isHeader || isHighlight || isSubtotal ? fontBold : fontRegular);
    doc.fillColor(isHeader ? '#ffffff' : '#111827');

    doc.text(label, tblX + 8, y + (isHeader ? 4 : 3));
    doc.text(value, tblX + descW, y + (isHeader ? 4 : 3), { width: valW - 8, align: 'right' });

    y += h;
  };

  drawRow('Particulars', `Amount (${sym} / Month)`, true);
  drawRow('Basic + DA', formatIndianNumber(fields.basic));
  drawRow('HRA (House Rent Allowance)', formatIndianNumber(fields.hra));
  drawRow('Total Gross:', formatIndianNumber(gross), false, false, true);

  drawRow('PF (Provident Fund) - Employee', formatIndianNumber(fields.pf));
  drawRow('PT (Professional Tax)', formatIndianNumber(pt));
  drawRow('Total Deduction:', formatIndianNumber(totalDeduction), false, false, true);

  drawRow('Net Take-Home Salary:', formatIndianNumber(netSalary), false, true);

  drawRow('PF Employer Contribution', formatIndianNumber(fields.employerPf));
  drawRow('Bonus (Annually / Pro-rata)', formatIndianNumber(bonus));
  drawRow('Total Employer Contribution:', formatIndianNumber(totalEmployerContrib), false, false, true);

  drawRow('Total CTC (Monthly):', `${sym} ${formatIndianNumber(fields.monthlyCtc)}`, false, true);
  drawRow('Total CTC (Yearly):', `${sym} ${formatIndianNumber(fields.annualCtc)}`, false, true);

  y += 12;

  // Table 2: Salary Bifurcation Summary
  doc.font(fontBold).fontSize(10).fillColor('#0f2b48').text('Salary Bifurcation Summary', tblX, y);
  y += 14;

  drawRow('Component', `Monthly Value (${sym})`, true);
  drawRow('Net Salary (Take Home)', formatIndianNumber(netSalary));
  drawRow('PF (Provident Fund) Employee + Employer', formatIndianNumber(Number(fields.pf) + Number(fields.employerPf)));
  drawRow('PT (Professional Tax)', formatIndianNumber(pt));
  drawRow('Bonus (Annually)', formatIndianNumber(bonus));
  drawRow('Total Monthly Cost to Company (CTC):', `${sym} ${formatIndianNumber(fields.monthlyCtc)}`, false, true);
}
