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
}
