import { Response } from 'express';
export interface ApiResponse<T = any> {
    success: boolean;
    message: string;
    data: T;
    error?: string | null;
    errors?: Record<string, string[]>;
}
export declare const sendSuccess: <T>(res: Response, data: T, message?: string, statusCode?: number) => Response<any, Record<string, any>>;
export declare const sendError: (res: Response, message?: string, statusCode?: number, error?: any) => Response<any, Record<string, any>>;
export declare const sendNotFound: (res: Response, message?: string) => Response<any, Record<string, any>>;
export declare const sendUnauthorized: (res: Response, message?: string) => Response<any, Record<string, any>>;
export declare const sendForbidden: (res: Response, message?: string) => Response<any, Record<string, any>>;
export declare const sendValidation: (res: Response, message?: string, errors?: Record<string, string[]>) => Response<any, Record<string, any>>;
