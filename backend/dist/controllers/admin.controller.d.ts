import { Request, Response } from 'express';
export declare class AdminController {
    static getUsers(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createUser(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createBulkUsers(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createDepartment(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static toggleUserStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getRoles(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateUserRoleAndPermissions(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getDepartments(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getOrgHierarchy(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getAuditLogs(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getAuditLogDetail(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static exportAuditLogs(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getAuditStats(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getBranches(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createBranch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateBranch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static deleteBranch(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getBranchEmployees(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getDesignations(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createDesignation(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getSettings(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateSettings(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
