import { Request, Response, NextFunction } from 'express';
export interface KioskDeviceContext {
    deviceId: string;
    companyId: string;
    deviceName?: string;
    location?: string;
}
declare global {
    namespace Express {
        interface Request {
            companyId?: string;
            kiosk?: KioskDeviceContext;
        }
    }
}
/**
 * Dual authentication middleware for Face API endpoints:
 * Supports BOTH:
 * 1. Dedicated Kiosk Device Tokens (signed JWT with role: 'kiosk_device', deviceId, companyId)
 * 2. Standard HRMS User Bearer Tokens (signed JWT with userId, email, role, companyId)
 *
 * Guarantees that `req.companyId` is authenticated cryptographically and verified
 * against an active Company record in MySQL.
 */
export declare const authenticateFaceClient: (req: Request, res: Response, next: NextFunction) => Promise<void | Response<any, Record<string, any>>>;
/**
 * Role authorization guard for Face API routes
 */
export declare const authorizeFaceRoles: (...allowedRoles: string[]) => (req: Request, res: Response, next: NextFunction) => void | Response<any, Record<string, any>>;
