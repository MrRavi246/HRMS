import { Request, Response, NextFunction } from 'express';
export declare const errorHandler: (err: any, req: Request, res: Response, next: NextFunction) => void | Response<any, Record<string, any>>;
export declare const notFoundHandler: (req: Request, res: Response) => void;
