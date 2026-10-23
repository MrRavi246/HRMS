import { Request, Response } from 'express';
export declare class EventController {
    static getEvents(req: Request, res: Response): Promise<void>;
    static createEvent(req: Request, res: Response): Promise<void>;
    static updateEvent(req: Request, res: Response): Promise<void>;
    static deleteEvent(req: Request, res: Response): Promise<void>;
    static rsvpEvent(req: Request, res: Response): Promise<void>;
    static getAchievements(req: Request, res: Response): Promise<void>;
    static createAchievement(req: Request, res: Response): Promise<void>;
    static getCelebrationsSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
