import { Request, Response } from 'express';
export declare class HolidayController {
    static getHolidays(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createHoliday(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static deleteHoliday(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static bulkImport(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
