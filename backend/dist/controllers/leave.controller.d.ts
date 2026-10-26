import { Request, Response } from 'express';
export declare class LeaveController {
    static getBalances(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getRequests(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static validate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static apply(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static downloadTemplate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static scanBulkUpload(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static applyBulkUpload(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static adjustSingle(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getAdjustments(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
