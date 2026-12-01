import { prisma } from '../../config/prisma.js';
import { AttendanceService } from '../attendance.service.js';
import { isEmployedOn } from '../../utils/employmentWindow.js';
import { evaluatePunchStatus, isAlwaysPresentEmployee, resolveEmployeeShift } from '../../utils/attendanceResolver.js';
export class BiometricIngestionService {
    /**
     * Ingest raw punch records from any biometric device or webhook payload
     * Features:
     * 1. Employee resolution by corporate employeeCode
     * 2. IST (Asia/Kolkata) date normalization
     * 3. 5-minute rapid duplicate punch protection
     * 4. Automatic first-punch-as-in and last-punch-as-out resolution
     */
    static async ingestLogs(companyId, logs) {
        const result = {
            totalReceived: logs.length,
            successfullyIngested: 0,
            duplicatePunchesSkipped: 0,
            unrecognizedEmployees: [],
            errors: [],
        };
        if (!logs || logs.length === 0) {
            return result;
        }
        // Pre-fetch employees for fast in-memory code mapping
        const employees = await prisma.employee.findMany({
            where: { companyId },
            include: { lifecycleEvents: true, shiftRel: true },
        });
        const empMap = new Map(employees.map((e) => [e.employeeCode.toUpperCase(), e]));
        for (const log of logs) {
            try {
                const emp = empMap.get(log.employeeCode.toUpperCase().trim());
                if (!emp) {
                    result.unrecognizedEmployees.push(log.employeeCode);
                    continue;
                }
                const logDate = new Date(log.timestamp);
                if (isNaN(logDate.getTime())) {
                    result.errors.push(`Invalid timestamp format for log ${log.deviceLogId}: ${log.timestamp}`);
                    continue;
                }
                // IST Normalized Day Boundary (Asia/Kolkata)
                const istDateString = logDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                const [year, month, day] = istDateString.split('-').map(Number);
                const dayNormalized = new Date(Date.UTC(year, month - 1, day));
                if (!isEmployedOn(emp, dayNormalized)) {
                    result.errors.push(`Punch rejected for exited employee ${log.employeeCode} on ${istDateString}: Employee has exited the company`);
                    continue;
                }
                const punchTimeFormatted = logDate.toLocaleTimeString('en-US', {
                    timeZone: 'Asia/Kolkata',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                });
                // Find or initialize today's attendance record
                const existingRecord = await prisma.attendance.findUnique({
                    where: {
                        employeeId_date: {
                            employeeId: emp.id,
                            date: dayNormalized,
                        },
                    },
                });
                const terminalLocation = log.terminalLocation || 'Realtime PRO1100B Terminal';
                const resolvedShift = resolveEmployeeShift(emp.shiftRel, emp.shift);
                const approvedPerms = isAlwaysPresentEmployee(emp)
                    ? []
                    : await prisma.attendancePermission.findMany({
                        where: {
                            employeeId: emp.id,
                            date: dayNormalized,
                            status: 'approved',
                        },
                        select: { type: true, durationMinutes: true, status: true },
                    });
                if (!existingRecord || !existingRecord.punchIn) {
                    // First punch of the day -> Clock In (or first punch after unpunched/absent row was seeded)
                    let status = existingRecord?.status || 'present';
                    if (!existingRecord?.isManualOverride &&
                        status !== 'on_leave' &&
                        status !== 'weekly_off' &&
                        status !== 'holiday') {
                        status = isAlwaysPresentEmployee(emp)
                            ? 'present'
                            : evaluatePunchStatus({
                                punchIn: punchTimeFormatted,
                                punchOut: null,
                                shift: resolvedShift,
                                approvedPermissions: approvedPerms,
                            }).status;
                    }
                    if (!existingRecord) {
                        await prisma.attendance.create({
                            data: {
                                companyId,
                                employeeId: emp.id,
                                date: dayNormalized,
                                punchIn: punchTimeFormatted,
                                status,
                                location: terminalLocation,
                                geofenceValid: true,
                            },
                        });
                    }
                    else {
                        await prisma.attendance.update({
                            where: { id: existingRecord.id },
                            data: {
                                punchIn: punchTimeFormatted,
                                status,
                                location: terminalLocation,
                                geofenceValid: true,
                            },
                        });
                    }
                    result.successfullyIngested++;
                }
                else {
                    // If already punched in, check for 5-minute debounce
                    if (existingRecord.punchIn && !existingRecord.punchOut) {
                        const isTooSoon = AttendanceService.isWithinMinutes(existingRecord.punchIn, punchTimeFormatted, 5);
                        if (isTooSoon) {
                            result.duplicatePunchesSkipped++;
                            continue;
                        }
                        // Valid punch out
                        const { durationStr: workingHours, totalMinutes } = AttendanceService.calculateWorkingDuration(existingRecord.punchIn, punchTimeFormatted);
                        let resolvedStatus = existingRecord.status;
                        if (!existingRecord.isManualOverride &&
                            resolvedStatus !== 'on_leave' &&
                            resolvedStatus !== 'weekly_off' &&
                            resolvedStatus !== 'holiday') {
                            resolvedStatus = isAlwaysPresentEmployee(emp)
                                ? 'present'
                                : evaluatePunchStatus({
                                    punchIn: existingRecord.punchIn,
                                    punchOut: punchTimeFormatted,
                                    shift: resolvedShift,
                                    approvedPermissions: approvedPerms,
                                    totalProductiveMinutes: totalMinutes,
                                }).status;
                        }
                        await prisma.attendance.update({
                            where: { id: existingRecord.id },
                            data: {
                                punchOut: punchTimeFormatted,
                                workingHours,
                                status: resolvedStatus,
                                missedPunchOut: false,
                                missedPunchOutAt: null,
                            },
                        });
                        result.successfullyIngested++;
                    }
                    else if (existingRecord.punchOut) {
                        // Subsequent punch extends punch out time if later
                        const { durationStr: workingHours, totalMinutes } = AttendanceService.calculateWorkingDuration(existingRecord.punchIn, punchTimeFormatted);
                        let resolvedStatus = existingRecord.status;
                        if (!existingRecord.isManualOverride &&
                            resolvedStatus !== 'on_leave' &&
                            resolvedStatus !== 'weekly_off' &&
                            resolvedStatus !== 'holiday') {
                            resolvedStatus = isAlwaysPresentEmployee(emp)
                                ? 'present'
                                : evaluatePunchStatus({
                                    punchIn: existingRecord.punchIn,
                                    punchOut: punchTimeFormatted,
                                    shift: resolvedShift,
                                    approvedPermissions: approvedPerms,
                                    totalProductiveMinutes: totalMinutes,
                                }).status;
                        }
                        await prisma.attendance.update({
                            where: { id: existingRecord.id },
                            data: {
                                punchOut: punchTimeFormatted,
                                workingHours,
                                status: resolvedStatus,
                                missedPunchOut: false,
                                missedPunchOutAt: null,
                            },
                        });
                        result.successfullyIngested++;
                    }
                }
            }
            catch (err) {
                result.errors.push(`Error ingesting log ${log.deviceLogId}: ${err.message}`);
            }
        }
        return result;
    }
}
