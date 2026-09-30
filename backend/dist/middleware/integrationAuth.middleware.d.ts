import { Request, Response, NextFunction } from 'express';
export interface AuthenticatedIntegrationDevice {
    id: string;
    companyId: string;
    deviceId: string;
    deviceName: string;
    status: string;
    syncRequested: boolean;
}
declare global {
    namespace Express {
        interface Request {
            integrationDevice?: AuthenticatedIntegrationDevice;
            companyId?: string;
        }
    }
}
/**
 * Hash an integration token using SHA-256 for secure database lookup
 */
export declare function hashIntegrationKey(plainKey: string): string;
/**
 * Generate a cryptographically secure integration key
 */
export declare function generateIntegrationKey(): {
    plainKey: string;
    keyHash: string;
    keyPrefix: string;
};
/**
 * Middleware: Authenticate Local Biometric Sync Agent via X-Integration-Key or Authorization Bearer header
 */
export declare function authenticateIntegration(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
