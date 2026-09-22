import { Request, Response } from 'express';
export declare class PreferenceController {
    static getPreferences(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updatePreferences(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
