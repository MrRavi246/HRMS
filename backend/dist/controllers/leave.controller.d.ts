import { Request, Response } from 'express';
export declare class LeaveController {
    static getBalances(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getRequests(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static apply(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
