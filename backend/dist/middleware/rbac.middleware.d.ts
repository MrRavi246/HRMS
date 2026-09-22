import { Request, Response, NextFunction } from 'express';
export declare const authorize: (allowedRoles: string[]) => (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Ensures regular employees can only access or mutate their own records.
 * Super Admin and HR Manager retain global organizational access.
 */
export declare const authorizeSelfOrRoles: (allowedElevatedRoles: string[], getTargetEmployeeId: (req: Request) => string | undefined | null) => (req: Request, res: Response, next: NextFunction) => void | Response<any, Record<string, any>>;
