import { Request, Response } from 'express';
export declare class HolidayController {
    static getHolidays(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createHoliday(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static deleteHoliday(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static bulkImport(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Scan uploaded holiday Excel/CSV file with changes comparison diff
     */
    static scanBulk(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Confirm and commit scanned holidays to database
     */
    static applyBulk(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Download standard multi-sheet Excel template matching holidays data (1).xlsx
     */
    static downloadTemplate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
