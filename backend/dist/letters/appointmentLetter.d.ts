import PDFDocument from 'pdfkit';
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
export declare function renderAppointmentLetter(doc: typeof PDFDocument.prototype, fields: AppointmentLetterFields): void;
