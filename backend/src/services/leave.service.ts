import { prisma } from '../config/prisma.js';

export class LeaveService {
  static async getBalances(companyId: string, employeeId: string) {
    const balances = await prisma.leaveBalance.findMany({
      where: { companyId, employeeId },
    });

    if (balances.length === 0) {
      // Return standard default balances if none allocated yet
      return [
        { type: 'CL', name: 'Casual Leave', allocated: 12, used: 3, pending: 1, remaining: 8 },
        { type: 'SL', name: 'Sick Leave', allocated: 10, used: 2, pending: 0, remaining: 8 },
        { type: 'PL', name: 'Privilege Leave', allocated: 18, used: 4, pending: 0, remaining: 14 },
        { type: 'Comp-Off', name: 'Compensatory Off', allocated: 4, used: 1, pending: 0, remaining: 3 },
      ];
    }

    return balances.map((b) => ({
      type: b.type,
      name: b.name,
      allocated: b.allocated,
      used: b.used,
      pending: b.pending,
      remaining: b.remaining,
    }));
  }

  static async getRequests(companyId: string, employeeId?: string, isManager = false) {
    const where: any = { companyId };
    if (employeeId && !isManager) {
      where.employeeId = employeeId;
    }

    const requests = await prisma.leaveRequest.findMany({
      where,
      include: {
        employee: {
          include: { user: true },
        },
      },
      orderBy: { appliedOn: 'desc' },
    });

    return requests.map((r) => ({
      id: r.id,
      employeeId: r.employeeId,
      employeeName: r.employee.user.name,
      avatar: r.employee.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      department: r.employee.department,
      type: r.type,
      startDate: r.startDate.toISOString().split('T')[0],
      endDate: r.endDate.toISOString().split('T')[0],
      days: r.days,
      reason: r.reason,
      status: r.status,
      appliedOn: r.appliedOn.toISOString().split('T')[0],
    }));
  }

  static async applyLeave(
    companyId: string,
    employeeId: string,
    payload: { type: string; startDate: string; endDate: string; days: number; reason: string }
  ) {
    const newLeave = await prisma.leaveRequest.create({
      data: {
        companyId,
        employeeId,
        type: payload.type,
        startDate: new Date(payload.startDate),
        endDate: new Date(payload.endDate),
        days: payload.days,
        reason: payload.reason,
        status: 'pending',
      },
    });

    return newLeave;
  }

  static async updateStatus(
    companyId: string,
    leaveId: string,
    status: 'approved' | 'rejected',
    approverId: string,
    rejectionReason?: string
  ) {
    const updated = await prisma.leaveRequest.update({
      where: { id: leaveId },
      data: {
        status,
        approvedById: approverId,
        rejectionReason: rejectionReason || null,
      },
    });

    return updated;
  }
}
