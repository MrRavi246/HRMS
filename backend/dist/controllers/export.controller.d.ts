import { Request, Response } from 'express';
export declare class ExportController {
    static exportEmployees(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static exportPayrollRegister(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static exportNeftBatch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static exportAttendance(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static exportCtcStructure(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
