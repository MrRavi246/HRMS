import { Request, Response } from 'express';
export declare class EmployeeController {
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static show(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getEligibleManagers(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static update(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static delete(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static resetPassword(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static exitEmployee(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateCompensation(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateWorkingSite(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getPhoto(req: Request, res: Response): Promise<void | Response<any, Record<string, any>>>;
    static getProbation(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static confirm(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static extendProbation(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getIdCard(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static bulkUpdateMobilePunch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
