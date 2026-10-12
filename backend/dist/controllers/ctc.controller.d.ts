import { Request, Response } from 'express';
export declare class CtcController {
    /**
     * Endpoint 1: POST /ctc/bulk-upload/scan
     * Uploads multipart excel/csv, parses, reconciles, returns scan payload with temporary token.
     */
    static scanBulkCtc(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint 2: POST /ctc/bulk-upload/apply
     * Applies the scanned token batch in ONE atomic database transaction.
     */
    static applyBulkCtc(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint 3: GET /ctc/bulk-upload/template
     * Downloads clean, standard formatted Excel template with instructions sheet.
     */
    static downloadTemplate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
