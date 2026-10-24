import PDFDocument from 'pdfkit';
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
export declare function renderOfferLetter(doc: typeof PDFDocument.prototype, fields: OfferLetterFields): void;
