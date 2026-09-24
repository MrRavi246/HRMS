import { Request, Response } from 'express';
export declare class ShiftController {
    static getShifts(req: Request, res: Response): Promise<void>;
    static createShift(req: Request, res: Response): Promise<void>;
    static updateShift(req: Request, res: Response): Promise<void>;
    static deleteShift(req: Request, res: Response): Promise<void>;
}
