import { Request, Response, NextFunction } from 'express';
export interface AuthenticatedUser {
    id: string;
    name: string;
    email: string;
    role: string;
    companyId: string;
    avatar?: string | null;
    phone?: string | null;
    status: string;
    customPermissions?: Record<string, boolean> | any;
    employee?: {
        id: string;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        branchId?: string | null;
        reportingManagerId?: string | null;
        reportingManagerName?: string | null;
        shift: string;
    } | null;
}
declare global {
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
        }
    }
}
export declare const authenticate: (req: Request, res: Response, next: NextFunction) => Promise<Response<any, Record<string, any>> | undefined>;
