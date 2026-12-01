import { Request, Response } from 'express';
export declare class LoanController {
    static getLoans(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getLoanById(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getInstallments(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static apply(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateEmi(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static deleteLoan(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static manualRepayment(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
