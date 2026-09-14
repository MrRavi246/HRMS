import { prisma } from '../config/prisma.js';

export class AttendanceService {
  static async getAttendanceLogs(companyId: string, employeeId?: string) {
    const where: any = { companyId };
    if (employeeId) {
      where.employeeId = employeeId;
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          include: { user: true },
        },
      },
      orderBy: { date: 'desc' },
      take: 30,
    });

    return records.map((r) => ({
      id: r.id,
      date: r.date.toISOString().split('T')[0],
      punchIn: r.punchIn || '--:--',
      punchOut: r.punchOut || '--:--',
      workingHours: r.workingHours || '0 hrs',
      status: r.status,
      location: r.location,
      geofenceValid: r.geofenceValid,
      regularizationStatus: r.regularizationStatus,
      regularizationReason: r.regularizationReason,
      employeeName: r.employee.user.name,
      employeeCode: r.employee.employeeCode,
      department: r.employee.department || 'GENERAL',
      avatar: r.employee.user.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    }));
  }

  static async punch(companyId: string, employeeId: string, type: 'in' | 'out', location?: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const nowTimeStr = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    let record = await prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId,
          date: today,
        },
      },
    });

    if (type === 'in') {
      if (!record) {
        record = await prisma.attendance.create({
          data: {
            companyId,
            employeeId,
            date: today,
            punchIn: nowTimeStr,
            status: 'present',
            location: location || 'Bengaluru HQ (Office Floor 4)',
            geofenceValid: true,
          },
        });
      }
    } else {
      if (record) {
        record = await prisma.attendance.update({
          where: { id: record.id },
          data: {
            punchOut: nowTimeStr,
            workingHours: '8 hrs 45 mins',
          },
        });
      } else {
        record = await prisma.attendance.create({
          data: {
            companyId,
            employeeId,
            date: today,
            punchOut: nowTimeStr,
            status: 'present',
            workingHours: '8 hrs 00 mins',
            location: location || 'Bengaluru HQ (Office Floor 4)',
          },
        });
      }
    }

    return record;
  }

  static async regularize(
    companyId: string,
    employeeId: string,
    payload: { date: string; punchIn: string; punchOut: string; reason: string }
  ) {
    const targetDate = new Date(payload.date);
    targetDate.setHours(0, 0, 0, 0);

    const record = await prisma.attendance.upsert({
      where: {
        employeeId_date: {
          employeeId,
          date: targetDate,
        },
      },
      update: {
        regularizationStatus: 'pending',
        regularizationReason: payload.reason,
        punchIn: payload.punchIn,
        punchOut: payload.punchOut,
      },
      create: {
        companyId,
        employeeId,
        date: targetDate,
        punchIn: payload.punchIn,
        punchOut: payload.punchOut,
        workingHours: '8 hrs 30 mins',
        status: 'present',
        regularizationStatus: 'pending',
        regularizationReason: payload.reason,
      },
    });

    return record;
  }

  static async updateRegularizationStatus(
    companyId: string,
    recordId: string,
    status: 'approved' | 'rejected'
  ) {
    return await prisma.attendance.update({
      where: { id: recordId },
      data: {
        regularizationStatus: status,
        status: status === 'approved' ? 'present' : undefined,
      },
    });
  }

  static async getTodayStatus(companyId: string, employeeId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const record = await prisma.attendance.findUnique({
      where: {
        employeeId_date: {
          employeeId,
          date: today,
        },
      },
    });

    return {
      isCheckedIn: !!record && !record.punchOut,
      punchIn: record?.punchIn || null,
      punchOut: record?.punchOut || null,
      workingHours: record?.workingHours || '0 hrs',
      status: record?.status || 'not_punched',
    };
  }

  static async getStats(companyId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalEmployees = await prisma.employee.count({
      where: { companyId, status: 'active' },
    });

    const presentCount = await prisma.attendance.count({
      where: { companyId, date: today, status: 'present' },
    });

    const lateCount = await prisma.attendance.count({
      where: { companyId, date: today, status: 'late' },
    });

    const onLeaveCount = await prisma.attendance.count({
      where: { companyId, date: today, status: 'on_leave' },
    });

    const pendingRegularizations = await prisma.attendance.count({
      where: { companyId, regularizationStatus: 'pending' },
    });

    return {
      totalEmployees,
      presentCount,
      lateCount,
      onLeaveCount,
      absentCount: Math.max(0, totalEmployees - presentCount - onLeaveCount),
      pendingRegularizations,
    };
  }
}
