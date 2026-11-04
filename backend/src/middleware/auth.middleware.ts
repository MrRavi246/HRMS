import { Request, Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/jwt.js';
import { sendUnauthorized } from '../utils/response.js';
import { prisma } from '../config/prisma.js';

import { env } from '../config/env.js';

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

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query?.token && typeof req.query.token === 'string') {
      token = req.query.token;
    }

    if (!token) {
      return sendUnauthorized(res, 'Authentication token required (Bearer header or token query parameter)');
    }

    // Strictly verify cryptographic JWT signature on all incoming requests
    let payload: TokenPayload;
    try {
      payload = verifyToken(token) as TokenPayload;
    } catch (tokenErr: any) {
      return sendUnauthorized(res, 'Session expired or invalid authentication token');
    }

    let user;
    try {
      user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: {
          role: true,
          employee: true,
        },
      });
    } catch (dbErr: any) {
      console.error('[AUTH_MIDDLEWARE] Database error resolving user from token:', dbErr);
      return sendUnauthorized(res, 'Authentication service temporarily unavailable');
    }

    if (
      !user ||
      user.status !== 'active' ||
      (user.employee && (user.employee.status === 'terminated' || user.employee.status === 'resigned'))
    ) {
      return sendUnauthorized(res, 'User not found or account has been deactivated / exited');
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role.name,
      companyId: user.companyId,
      avatar: user.avatar,
      phone: user.phone,
      status: user.status,
      customPermissions: (user as any).customPermissions || null,
      employee: user.employee
        ? {
            id: user.employee.id,
            employeeCode: user.employee.employeeCode,
            department: user.employee.department,
            designation: user.employee.designation,
            branch: user.employee.branch,
            branchId: user.employee.branchId,
            reportingManagerId: user.employee.reportingManagerId,
            reportingManagerName: user.employee.reportingManagerName,
            shift: user.employee.shift,
          }
        : null,
    };

    next();
  } catch (error: any) {
    return sendUnauthorized(res, 'Session expired or invalid authentication token');
  }
};
