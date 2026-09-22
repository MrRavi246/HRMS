import { Request, Response } from 'express';
export declare class ExpenseController {
    static getClaims(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static submit(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
