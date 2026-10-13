import { Request, Response } from 'express';
export declare class ProjectController {
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static show(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static create(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static update(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static delete(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static addMembers(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static removeMember(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
