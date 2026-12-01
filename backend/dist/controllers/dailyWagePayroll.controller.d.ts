import { Request, Response } from 'express';
export declare class DailyWagePayrollController {
    static getPolicy(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updatePolicy(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static syncPayType(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static preview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static setRate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static bulkSetRate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static copyPreviousWages(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateOptions(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static bulkUpdateOptions(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static downloadBulkWageTemplate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static scanBulkWageUpload(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static applyBulkWageUpload(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
