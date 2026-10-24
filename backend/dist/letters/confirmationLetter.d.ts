import PDFDocument from 'pdfkit';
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
export declare function renderConfirmationLetter(doc: typeof PDFDocument.prototype, fields: ConfirmationLetterFields): void;
