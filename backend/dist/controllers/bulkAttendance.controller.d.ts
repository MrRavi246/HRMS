import { Request, Response } from 'express';
export declare class BulkAttendanceController {
    /**
     * Endpoint 1: POST /attendance/bulk-upload/scan
     * Uploads multipart excel/csv, parses, reconciles against DB records, identifies manual conflicts, returns preview with token.
     */
    static scanBulkAttendance(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint 2: POST /attendance/bulk-upload/apply
     * Applies the scanned batch in an atomic transaction with explicit manual override decisions and concurrency checks.
     */
    static applyBulkAttendance(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint 3: GET /attendance/bulk-upload/template
     * Downloads standard, long-format Excel template with instructions and guidance sheets.
     */
    static downloadTemplate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint 4: GET /attendance/bulk-upload/report/:token
     * Downloads completion or audit report in Excel or CSV format.
     */
    static downloadReport(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
