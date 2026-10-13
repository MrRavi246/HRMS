import { Request, Response, NextFunction } from 'express';
import { sendForbidden, sendNotFound, sendError } from '../utils/response.js';
import { prisma } from '../config/prisma.js';

export const TASK_STATUS_FLOW = ['todo', 'in_progress', 'under_review', 'completed', 'closed'] as const;
export type TaskStatus = typeof TASK_STATUS_FLOW[number];

export const normalizeRole = (role?: string): string => {
  if (!role) return 'employee';
  const lower = role.toLowerCase().replace(/[\s-]/g, '_');
  if (lower === 'superadmin' || lower === 'super_admin' || lower === 'admin') return 'super_admin';
  if (lower === 'hr' || lower === 'hr_manager' || lower === 'hrmanager') return 'hr_manager';
  if (lower === 'departmentmanager' || lower === 'department_manager' || lower === 'manager' || lower === 'dept_manager') return 'department_manager';
  return 'employee';
};

/**
 * Validate whether creatorRole can assign a task to targetRole with given departments
 */
export const isAssignmentAllowed = (
  creatorRoleNorm: string,
  creatorDept: string | undefined,
  targetRoleNorm: string,
  targetDept: string | undefined
): { allowed: boolean; reason?: string } => {
  if (creatorRoleNorm === 'employee') {
    return { allowed: false, reason: 'Employees are not permitted to create or assign tasks.' };
  }

  if (creatorRoleNorm === 'department_manager') {
    if (targetRoleNorm === 'super_admin' || targetRoleNorm === 'hr_manager') {
      return { allowed: false, reason: 'Department Managers cannot assign tasks to Super Admins or HR.' };
    }
    if (targetRoleNorm === 'department_manager') {
      return { allowed: false, reason: 'Department Managers cannot assign tasks to other Department Managers.' };
    }
    // Must be employee in own department
    if (creatorDept && targetDept && creatorDept.trim().toLowerCase() !== targetDept.trim().toLowerCase()) {
      return { allowed: false, reason: `Department Managers can only assign tasks to employees in their own department (${creatorDept}).` };
    }
    return { allowed: true };
  }

  if (creatorRoleNorm === 'hr_manager') {
    if (targetRoleNorm === 'super_admin') {
      return { allowed: false, reason: 'HR cannot assign tasks to Super Admin.' };
    }
    return { allowed: true };
  }

  if (creatorRoleNorm === 'super_admin') {
    return { allowed: true };
  }

  return { allowed: false, reason: 'Unauthorized assignment.' };
};

/**
 * Middleware checking if user is allowed to create tasks
 */
export const requireTaskCreationPermission = (req: Request, res: Response, next: NextFunction) => {
  const role = normalizeRole(req.user?.role);
  if (role === 'employee') {
    return sendForbidden(res, 'Employees are not permitted to create tasks.');
  }
  next();
};

/**
 * Validate status transition order and user permissions
 */
export const isStatusTransitionAllowed = (
  userRoleNorm: string,
  isAssignee: boolean,
  currentStatus: string,
  newStatus: string
): { allowed: boolean; reason?: string } => {
  if (!TASK_STATUS_FLOW.includes(newStatus as TaskStatus)) {
    return { allowed: false, reason: `Invalid status. Allowed values: ${TASK_STATUS_FLOW.join(', ')}` };
  }

  const currentIndex = TASK_STATUS_FLOW.indexOf(currentStatus as TaskStatus);
  const nextIndex = TASK_STATUS_FLOW.indexOf(newStatus as TaskStatus);

  if (currentIndex === -1 || nextIndex === -1) {
    return { allowed: true };
  }

  // Super admin and HR can move forward or backward
  if (userRoleNorm === 'super_admin' || userRoleNorm === 'hr_manager') {
    return { allowed: true };
  }

  // Department manager can move forward or backward on tasks in their department
  if (userRoleNorm === 'department_manager') {
    return { allowed: true };
  }

  // Employee can only update status on assigned tasks, and only forward up to
  // "under_review". Completion/closure requires a reviewer sign-off.
  if (userRoleNorm === 'employee') {
    if (!isAssignee) {
      return { allowed: false, reason: 'Employees can only update status on tasks assigned to them.' };
    }
    if (nextIndex <= currentIndex) {
      return { allowed: false, reason: 'Employees can only advance task status forward.' };
    }
    if (newStatus === 'completed' || newStatus === 'closed') {
      return {
        allowed: false,
        reason: 'Submit the task for review — only a reviewer can mark it completed.',
      };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'Permission denied.' };
};
