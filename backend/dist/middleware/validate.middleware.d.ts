import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
type RequestPart = 'body' | 'query' | 'params';
export declare const validate: (schema: ZodSchema, part?: RequestPart) => (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
export {};
