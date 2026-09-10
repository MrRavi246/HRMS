import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';

export class AdminService {
  static async getUsers(companyId: string) {
    const users = await prisma.user.findMany({
      where: { companyId },
      include: {
        role: true,
        employee: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    return users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      avatar: u.avatar,
      status: u.status,
      role: u.role.name,
      role_name: u.role.name,
      role_display: u.role.displayName,
      department: u.employee?.department || 'Administration',
      designation: u.employee?.designation || u.role.displayName,
      employee_code: u.employee?.employeeCode || 'N/A',
      created_at: u.createdAt.toISOString(),
    }));
  }

  static async createUser(
    companyId: string,
    payload: {
      name: string;
      email: string;
      password: string;
      role_name: string;
      phone?: string;
      department?: string;
      designation?: string;
      branch?: string;
      reporting_manager?: string;
    },
    adminUser: { id: string; email: string },
    meta: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.user.findUnique({
      where: { email: payload.email.toLowerCase().trim() },
    });
    if (existing) {
      throw new Error('EMAIL_ALREADY_EXISTS');
    }

    const role = await prisma.role.findFirst({
      where: { name: payload.role_name },
    });
    const roleId = role ? role.id : 4;

    const hashedPassword = await bcrypt.hash(payload.password, 10);
    const empCode = 'EMP-' + Math.floor(1000 + Math.random() * 9000);

    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          companyId,
          roleId,
          name: payload.name,
          email: payload.email.toLowerCase().trim(),
          password: hashedPassword,
          phone: payload.phone || '+91 98765 43210',
          status: 'active',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        },
      });

      const newEmp = await tx.employee.create({
        data: {
          companyId,
          userId: newUser.id,
          employeeCode: empCode,
          department: payload.department || 'Engineering & Architecture',
          designation: payload.designation || (role ? role.displayName : 'Employee'),
          branch: payload.branch || 'Bengaluru Tech Park (HQ)',
          reportingManagerName: payload.reporting_manager || 'Rohan Mehra',
          phone: payload.phone || '+91 98765 43210',
          shift: 'General Shift (09:30 AM - 06:30 PM)',
          status: 'active',
        },
      });

      await tx.auditLog.create({
        data: {
          companyId,
          userId: adminUser.id,
          event: 'user.created',
          ipAddress: meta.ipAddress || '127.0.0.1',
          userAgent: meta.userAgent || 'Unknown',
          payload: {
            created_user_id: newUser.id,
            email: newUser.email,
            role: payload.role_name,
            employee_code: empCode,
          },
        },
      });

      return { user: newUser, employee: newEmp, roleName: role?.name || 'employee' };
    });

    return result;
  }

  static async createBulkUsers(
    companyId: string,
    employees: Array<{
      name: string;
      email: string;
      password?: string;
      role_name?: string;
      phone?: string;
      department?: string;
      designation?: string;
      branch?: string;
      reporting_manager?: string;
      employee_code?: string;
    }>,
    adminUser: { id: string; email: string },
    meta: { ipAddress?: string; userAgent?: string }
  ) {
    let createdCount = 0;
    const errors: Array<{ email: string; reason: string }> = [];

    for (const emp of employees) {
      try {
        if (!emp.email || !emp.name) {
          errors.push({ email: emp.email || 'N/A', reason: 'Missing name or email' });
          continue;
        }

        const existing = await prisma.user.findUnique({
          where: { email: emp.email.toLowerCase().trim() },
        });
        if (existing) {
          errors.push({ email: emp.email, reason: 'Email already exists' });
          continue;
        }

        const role = await prisma.role.findFirst({
          where: { name: emp.role_name || 'employee' },
        });
        const roleId = role ? role.id : 4;
        const hashedPassword = await bcrypt.hash(emp.password || 'Employee@123', 10);
        const empCode = emp.employee_code || ('EMP-' + Math.floor(1000 + Math.random() * 9000));

        await prisma.$transaction(async (tx) => {
          const newUser = await tx.user.create({
            data: {
              companyId,
              roleId,
              name: emp.name,
              email: emp.email.toLowerCase().trim(),
              password: hashedPassword,
              phone: emp.phone || '+91 98765 43210',
              status: 'active',
              avatar: `https://images.unsplash.com/photo-${1534528741775 + (createdCount % 20)}?w=150&auto=format&fit=crop&q=80`,
            },
          });

          await tx.employee.create({
            data: {
              companyId,
              userId: newUser.id,
              employeeCode: empCode,
              department: emp.department || 'Engineering & Architecture',
              designation: emp.designation || (role ? role.displayName : 'Staff Specialist'),
              branch: emp.branch || 'Bengaluru Tech Park (HQ)',
              reportingManagerName: emp.reporting_manager || 'Aarav Sharma',
              phone: emp.phone || '+91 98765 43210',
              shift: 'General Shift (09:30 AM - 06:30 PM)',
              status: 'active',
            },
          });
        });

        createdCount++;
      } catch (err: any) {
        errors.push({ email: emp.email, reason: err.message });
      }
    }

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: adminUser.id,
        event: 'user.bulk_imported',
        ipAddress: meta.ipAddress || '127.0.0.1',
        userAgent: meta.userAgent || 'Unknown',
        payload: {
          imported_count: createdCount,
          total_submitted: employees.length,
          errors_count: errors.length,
        },
      },
    });

    return { createdCount, errors, total: employees.length };
  }

  static async createDepartment(
    companyId: string,
    payload: {
      name: string;
      code: string;
      hodName?: string;
      hodDesignation?: string;
      budget?: string;
      membersCount?: number;
    },
    adminUser: { id: string; email: string },
    meta: { ipAddress?: string; userAgent?: string }
  ) {
    const existing = await prisma.department.findFirst({
      where: { companyId, code: payload.code.toUpperCase().trim() },
    });
    if (existing) {
      throw new Error('DEPARTMENT_CODE_EXISTS');
    }

    const newDept = await prisma.department.create({
      data: {
        companyId,
        name: payload.name,
        code: payload.code.toUpperCase().trim(),
        hodName: payload.hodName || 'Executive Lead',
        hodDesignation: payload.hodDesignation || 'Department Head',
        budget: payload.budget || '₹30.0 Lakhs / quarter',
        membersCount: payload.membersCount || 0,
        status: 'active',
      },
    });

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: adminUser.id,
        event: 'department.created',
        ipAddress: meta.ipAddress || '127.0.0.1',
        userAgent: meta.userAgent || 'Unknown',
        payload: {
          department_id: newDept.id,
          name: newDept.name,
          code: newDept.code,
        },
      },
    });

    return newDept;
  }

  static async toggleUserStatus(
    companyId: string,
    targetUserId: string,
    adminUserId: string,
    meta: { ipAddress?: string; userAgent?: string }
  ) {
    if (targetUserId === adminUserId) {
      throw new Error('CANNOT_SUSPEND_SELF');
    }

    const targetUser = await prisma.user.findFirst({
      where: { id: targetUserId, companyId },
    });

    if (!targetUser) {
      throw new Error('USER_NOT_FOUND');
    }

    const newStatus = targetUser.status === 'active' ? 'suspended' : 'active';

    const updatedUser = await prisma.user.update({
      where: { id: targetUser.id },
      data: { status: newStatus },
      include: { role: true },
    });

    await prisma.auditLog.create({
      data: {
        companyId,
        userId: adminUserId,
        event: 'user.status_toggled',
        ipAddress: meta.ipAddress || '127.0.0.1',
        userAgent: meta.userAgent || 'Unknown',
        payload: {
          target_user_id: targetUser.id,
          target_email: targetUser.email,
          new_status: newStatus,
        },
      },
    });

    return updatedUser;
  }

  static async getDepartments(companyId: string) {
    const depts = await prisma.department.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });

    return depts.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      hod: d.hodName || 'Executive Lead',
      hodDesignation: d.hodDesignation || 'Department Head',
      membersCount: d.membersCount,
      budget: d.budget || '₹30.0 Lakhs / quarter',
      status: d.status,
    }));
  }

  static async getOrgHierarchy(companyId: string) {
    return {
      id: 'node-root',
      name: 'Aarav Sharma',
      title: 'Chief Executive & Staff Architect',
      department: 'Executive Leadership',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      teamSize: 428,
      children: [
        {
          id: 'node-eng',
          name: 'Rohan Mehra',
          title: 'Director of Engineering',
          department: 'Engineering & Architecture',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
          teamSize: 238,
          children: [
            {
              id: 'node-be',
              name: 'Vikram Roy',
              title: 'Senior Backend Lead',
              department: 'Engineering Squad Alpha',
              avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
              teamSize: 18,
            },
            {
              id: 'node-qa',
              name: 'Karthik Raja',
              title: 'Lead DevOps & Cloud Engineer',
              department: 'Infrastructure',
              avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
              teamSize: 12,
            },
          ],
        },
        {
          id: 'node-hr',
          name: 'Sneha Patel',
          title: 'Head of People & Operations',
          department: 'Human Resources',
          avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
          teamSize: 28,
          children: [
            {
              id: 'node-rec',
              name: 'Ananya Sen',
              title: 'Talent Acquisition Specialist',
              department: 'Recruitment & ATS',
              avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
              teamSize: 6,
            },
          ],
        },
        {
          id: 'node-des',
          name: 'Kamal David',
          title: 'Lead Product Designer',
          department: 'Design & Experience Studio',
          avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
          teamSize: 34,
        },
        {
          id: 'node-fin',
          name: 'Arjun Kapoor',
          title: 'Senior Financial Controller',
          department: 'Finance & Legal',
          avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
          teamSize: 22,
        },
      ],
    };
  }

  static async getAuditLogs(companyId: string) {
    const logs = await prisma.auditLog.findMany({
      where: { companyId },
      include: { user: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return logs.map((l) => ({
      id: l.id,
      event: l.event,
      user_name: l.user ? l.user.name : 'System',
      user_email: l.user ? l.user.email : 'system@cmkhrms.com',
      ip_address: l.ipAddress || '127.0.0.1',
      payload: l.payload,
      created_at: l.createdAt.toISOString(),
    }));
  }
}
