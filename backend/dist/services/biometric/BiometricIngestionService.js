import { prisma } from '../../config/prisma.js';
import { AttendanceService } from '../attendance.service.js';
import { isEmployedOn } from '../../utils/employmentWindow.js';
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
            include: { lifecycleEvents: true },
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
                if (!existingRecord || !existingRecord.punchIn) {
                    // First punch of the day -> Clock In (or first punch after unpunched/absent row was seeded)
                    let status = AttendanceService.determineStatusFromShift(punchTimeFormatted, emp.shift);
                    if (status === 'late') {
                        const approvedPerm = await prisma.attendancePermission.findFirst({
                            where: {
                                employeeId: emp.id,
                                date: dayNormalized,
                                type: 'late_coming',
                                status: 'approved',
                            },
                        });
                        if (approvedPerm)
                            status = 'present';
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
                        const workingHours = AttendanceService.calculateWorkingDuration(existingRecord.punchIn, punchTimeFormatted).durationStr;
                        let resolvedStatus = existingRecord.status;
                        if (!resolvedStatus || resolvedStatus === 'absent' || resolvedStatus === 'not_punched') {
                            resolvedStatus = AttendanceService.determineStatusFromShift(existingRecord.punchIn, emp.shift);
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
                        const workingHours = AttendanceService.calculateWorkingDuration(existingRecord.punchIn, punchTimeFormatted).durationStr;
                        let resolvedStatus = existingRecord.status;
                        if (!resolvedStatus || resolvedStatus === 'absent' || resolvedStatus === 'not_punched') {
                            resolvedStatus = AttendanceService.determineStatusFromShift(existingRecord.punchIn, emp.shift);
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
