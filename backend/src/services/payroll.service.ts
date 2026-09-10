import { prisma } from '../config/prisma.js';

export class PayrollService {
  static async getPayslips(companyId: string, employeeId?: string) {
    const where: any = { companyId };
    if (employeeId) {
      where.employeeId = employeeId;
    }

    const payslips = await prisma.payslip.findMany({
      where,
      include: {
        employee: {
          include: { user: true },
        },
      },
      orderBy: { year: 'desc' },
      take: 20,
    });

    return payslips.map((p) => ({
      id: p.id,
      employeeId: p.employeeId,
      employeeName: p.employee.user.name,
      month: p.month,
      year: p.year,
      grossSalary: p.grossSalary,
      basicSalary: p.basicSalary,
      hra: p.hra,
      conveyance: p.conveyance,
      specialAllowance: p.specialAllowance,
      pf: p.pf,
      pt: p.pt,
      tds: p.tds,
      loanEmi: p.loanEmi,
      netSalary: p.netSalary,
      status: p.status,
      paidOn: p.paidOn || '2026-08-31',
    }));
  }
}
