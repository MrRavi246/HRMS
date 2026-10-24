import PDFDocument from 'pdfkit';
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
export declare function renderTerminationLetter(doc: typeof PDFDocument.prototype, fields: TerminationLetterFields): void;
