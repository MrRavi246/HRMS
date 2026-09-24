import { Request, Response } from 'express';
export declare class DocumentController {
    static upload(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static download(req: Request, res: Response): Promise<void | Response<any, Record<string, any>>>;
    static view(req: Request, res: Response): Promise<void | Response<any, Record<string, any>>>;
    static verify(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static destroy(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static generateLetter(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
