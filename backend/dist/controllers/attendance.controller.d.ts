import { Request, Response } from 'express';
export declare class AttendanceController {
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getMonthlySummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static punch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static regularize(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateRegularization(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static modifyAttendance(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static modifyAttendanceBatch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getToday(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getStats(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getMyStats(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static biometricSync(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static biometricWebhook(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static autoCloseDay(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/v1/attendance/missed-punch-outs
     * HR / Department Manager: list all unresolved missed punch-outs.
     * Department managers automatically scoped to their own department.
     */
    static getMissedPunchOuts(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
