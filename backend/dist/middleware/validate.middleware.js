import { ZodError } from 'zod';
import { sendValidation } from '../utils/response.js';
export const validate = (schema, part = 'body') => {
    return async (req, res, next) => {
        try {
            const validated = await schema.parseAsync(req[part]);
            req[part] = validated;
            next();
        }
        catch (error) {
            if (error instanceof ZodError) {
                const errors = {};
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
