import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendValidation } from '../utils/response.js';

type RequestPart = 'body' | 'query' | 'params';

export const validate = (schema: ZodSchema, part: RequestPart = 'body') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = await schema.parseAsync(req[part]);
      req[part] = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string[]> = {};
        error.errors.forEach((err) => {
          const field = err.path.join('.') || 'general';
          if (!errors[field]) {
            errors[field] = [];
          }
          errors[field].push(err.message);
        });
        return sendValidation(res, 'Request validation failed', errors);
      }
      next(error);
    }
  };
};
