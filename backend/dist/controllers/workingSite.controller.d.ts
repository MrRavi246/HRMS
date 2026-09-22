import { Request, Response } from 'express';
export declare class WorkingSiteController {
    static getWorkingSites(req: Request, res: Response): Promise<void>;
    static createWorkingSite(req: Request, res: Response): Promise<void>;
}
