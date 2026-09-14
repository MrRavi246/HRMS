import { Request, Response, NextFunction } from 'express';
import { sendForbidden, sendUnauthorized } from '../utils/response.js';

export const authorize = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendUnauthorized(res, 'Authentication required');
    }

    if (!allowedRoles.includes(req.user.role) && req.user.role !== 'super_admin') {
      return sendForbidden(res, `Access denied for role: ${req.user.role}`);
    }

    next();
  };
};

/**
 * Ensures regular employees can only access or mutate their own records.
 * Super Admin and HR Manager retain global organizational access.
 */
export const authorizeSelfOrRoles = (
  allowedElevatedRoles: string[],
  getTargetEmployeeId: (req: Request) => string | undefined | null
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendUnauthorized(res, 'Authentication required');
    }

    // Super Admin and elevated roles bypass ownership check
    if (req.user.role === 'super_admin' || allowedElevatedRoles.includes(req.user.role)) {
      return next();
    }

    const targetEmployeeId = getTargetEmployeeId(req);
    const callerEmployeeId = req.user.employee?.id;

    if (!callerEmployeeId || callerEmployeeId !== targetEmployeeId) {
      return sendForbidden(res, 'Access denied: You are not authorized to access this employee resource');
    }

    next();
  };
};

