import { Request, Response, NextFunction } from 'express';
export declare const TASK_STATUS_FLOW: readonly ["todo", "in_progress", "under_review", "completed", "closed"];
export type TaskStatus = typeof TASK_STATUS_FLOW[number];
export declare const normalizeRole: (role?: string) => string;
/**
 * Validate whether creatorRole can assign a task to targetRole with given departments
 */
export declare const isAssignmentAllowed: (creatorRoleNorm: string, creatorDept: string | undefined, targetRoleNorm: string, targetDept: string | undefined) => {
    allowed: boolean;
    reason?: string;
};
/**
 * Middleware checking if user is allowed to create tasks
 */
export declare const requireTaskCreationPermission: (req: Request, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
/**
 * Validate status transition order and user permissions
 */
export declare const isStatusTransitionAllowed: (userRoleNorm: string, isAssignee: boolean, currentStatus: string, newStatus: string) => {
    allowed: boolean;
    reason?: string;
};
