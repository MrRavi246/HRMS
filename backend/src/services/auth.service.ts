import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { signToken } from '../utils/jwt.js';

export class AuthService {
  static async login(credentials: { email: string; password: string; remember_me?: boolean }, meta: { ipAddress?: string; userAgent?: string }) {
    const user = await prisma.user.findUnique({
      where: { email: credentials.email.toLowerCase().trim() },
      include: {
        role: true,
        company: true,
        employee: true,
      },
    });

    if (!user) {
      throw new Error('INVALID_CREDENTIALS');
    }

    if (user.status !== 'active') {
      throw new Error('ACCOUNT_SUSPENDED');
    }

    const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
    if (!isPasswordValid) {
      throw new Error('INVALID_CREDENTIALS');
    }

    // Update last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Create Audit Log
    await prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        userId: user.id,
        event: 'auth.login_success',
        ipAddress: meta.ipAddress || '127.0.0.1',
        userAgent: meta.userAgent || 'Unknown',
        payload: { email: user.email, role: user.role.name },
      },
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role.name,
      companyId: user.companyId,
    });

    const sanitizedUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role.name,
      avatar: user.avatar,
      phone: user.phone,
      employeeCode: user.employee?.employeeCode || 'EMP-000',
      department: user.employee?.department || 'Executive Leadership',
      designation: user.employee?.designation || user.role.displayName,
      branch: user.employee?.branch || 'Bengaluru Tech Park (HQ)',
      reportingManager: user.employee?.reportingManagerName || 'Executive Board',
      joiningDate: user.employee?.joiningDate ? user.employee.joiningDate.toISOString().split('T')[0] : '2024-01-01',
      shift: user.employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
      company: {
        id: user.company.id,
        name: user.company.name,
      },
    };

    return {
      token,
      token_type: 'Bearer',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      user: sanitizedUser,
    };
  }

  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: true,
        company: true,
        employee: true,
      },
    });

    if (!user) {
      throw new Error('USER_NOT_FOUND');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role.name,
      avatar: user.avatar,
      phone: user.phone,
      employeeCode: user.employee?.employeeCode || 'EMP-000',
      department: user.employee?.department || 'Executive Leadership',
      designation: user.employee?.designation || user.role.displayName,
      branch: user.employee?.branch || 'Bengaluru Tech Park (HQ)',
      reportingManager: user.employee?.reportingManagerName || 'Executive Board',
      joiningDate: user.employee?.joiningDate ? user.employee.joiningDate.toISOString().split('T')[0] : '2024-01-01',
      shift: user.employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
      company: {
        id: user.company.id,
        name: user.company.name,
      },
    };
  }

  static async logout(userId: string, meta: { ipAddress?: string; userAgent?: string }) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      await prisma.auditLog.create({
        data: {
          companyId: user.companyId,
          userId: user.id,
          event: 'auth.logout',
          ipAddress: meta.ipAddress || '127.0.0.1',
          userAgent: meta.userAgent || 'Unknown',
        },
      });
    }
    return true;
  }
}
