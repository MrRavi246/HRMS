import { prisma } from '../config/prisma.js';

export class EmployeeService {
  static async getEmployees(companyId: string, filters: { department?: string; status?: string; search?: string }) {
    const where: any = { companyId };

    if (filters.department && filters.department !== 'all') {
      where.department = filters.department;
    }

    if (filters.status && filters.status !== 'all') {
      where.status = filters.status;
    }

    if (filters.search) {
      const s = filters.search.trim();
      where.OR = [
        { employeeCode: { contains: s } },
        { department: { contains: s } },
        { designation: { contains: s } },
        { user: { name: { contains: s } } },
        { user: { email: { contains: s } } },
      ];
    }

    const employees = await prisma.employee.findMany({
      where,
      include: {
        user: {
          include: {
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return employees.map((emp) => ({
      id: emp.id,
      employee_code: emp.employeeCode,
      name: emp.user.name,
      email: emp.user.email,
      avatar: emp.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      department: emp.department,
      designation: emp.designation,
      branch: emp.branch,
      reporting_manager: emp.reportingManagerName || 'Executive Team',
      joining_date: emp.joiningDate.toISOString().split('T')[0],
      phone: emp.phone || emp.user.phone || '+91 98765 43210',
      shift: emp.shift,
      status: emp.status,
      role: emp.user.role.name,
    }));
  }

  static async getEmployeeById(companyId: string, id: string) {
    const emp = await prisma.employee.findFirst({
      where: { id, companyId },
      include: {
        user: {
          include: {
            role: true,
          },
        },
        attendances: { take: 5, orderBy: { date: 'desc' } },
        leaveBalances: true,
        payslips: { take: 3, orderBy: { year: 'desc' } },
        assets: true,
      },
    });

    if (!emp) {
      throw new Error('EMPLOYEE_NOT_FOUND');
    }

    return {
      id: emp.id,
      employee_code: emp.employeeCode,
      name: emp.user.name,
      email: emp.user.email,
      avatar: emp.user.avatar,
      department: emp.department,
      designation: emp.designation,
      branch: emp.branch,
      reporting_manager: emp.reportingManagerName || 'Executive Team',
      joining_date: emp.joiningDate.toISOString().split('T')[0],
      phone: emp.phone || emp.user.phone,
      shift: emp.shift,
      status: emp.status,
      role: emp.user.role.name,
      attendances: emp.attendances,
      leaveBalances: emp.leaveBalances,
      payslips: emp.payslips,
      assets: emp.assets,
    };
  }

  static async updateEmployee(companyId: string, id: string, data: any) {
    const emp = await prisma.employee.findFirst({
      where: { id, companyId },
    });
    if (!emp) throw new Error('EMPLOYEE_NOT_FOUND');

    if (data.name || data.phone) {
      await prisma.user.update({
        where: { id: emp.userId },
        data: {
          name: data.name || undefined,
          phone: data.phone || undefined,
        },
      });
    }

    const updated = await prisma.employee.update({
      where: { id },
      data: {
        department: data.department || undefined,
        designation: data.designation || undefined,
        branch: data.branch || undefined,
        shift: data.shift || undefined,
        status: data.status || undefined,
        reportingManagerName: data.reporting_manager || data.reportingManagerName || undefined,
      },
    });

    return updated;
  }

  static async deleteEmployee(companyId: string, id: string) {
    return await prisma.employee.update({
      where: { id },
      data: { status: 'terminated' },
    });
  }
}
