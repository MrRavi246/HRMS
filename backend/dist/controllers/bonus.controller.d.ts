import { Request, Response } from 'express';
export declare class BonusController {
    /**
     * Endpoint: POST /payroll/bonus/scan
     * Upload and scan Excel file for bonus preview & changes reconciliation
     */
    static scanBonus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint: POST /payroll/bonus/apply
     * Confirm and commit scanned bonus changes
     */
    static applyBonus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint: GET /payroll/bonus/template
     * Download standard Excel template matching 26 BONUS.xlsx
     */
    static downloadTemplate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Endpoint: GET /payroll/bonus/list
     * Get all active bonus records for the year
     */
    static getBonusList(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
