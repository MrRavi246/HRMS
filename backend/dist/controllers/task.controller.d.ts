import { Request, Response } from 'express';
export declare class TaskController {
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static create(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static toggle(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateReview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static toggleSubtask(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
