import { prisma } from '../config/prisma.js';
import { AttendanceService } from './attendance.service.js';
import { SocketService } from './socket.service.js';
import { generateIntegrationKey } from '../middleware/integrationAuth.middleware.js';
import { logger } from '../utils/logger.js';
import { evaluatePunchStatus, isAlwaysPresentEmployee, resolveEmployeeShift } from '../utils/attendanceResolver.js';
export class IntegrationService {
    /**
     * Register a new Local Sync Device and generate an integration API key
     */
    static async registerDevice(companyId, deviceId, deviceName) {
        const cleanDeviceId = deviceId.trim().toUpperCase();
        const cleanDeviceName = deviceName.trim();
        const { plainKey, keyHash, keyPrefix } = generateIntegrationKey();
        const device = await prisma.attendanceIntegrationDevice.upsert({
            where: {
                companyId_deviceId: {
                    companyId,
                    deviceId: cleanDeviceId,
                },
            },
            update: {
                deviceName: cleanDeviceName,
                apiKeyHash: keyHash,
                apiKeyPrefix: keyPrefix,
                status: 'active',
                updatedAt: new Date(),
            },
            create: {
                companyId,
                deviceId: cleanDeviceId,
                deviceName: cleanDeviceName,
                apiKeyHash: keyHash,
                apiKeyPrefix: keyPrefix,
                status: 'active',
            },
        });
        return {
            id: device.id,
            companyId: device.companyId,
            deviceId: device.deviceId,
            deviceName: device.deviceName,
            apiKeyPrefix: device.apiKeyPrefix,
            status: device.status,
            // Plain key is only returned ONCE during registration/regeneration
            apiKey: plainKey,
            createdAt: device.createdAt,
        };
    }
    /**
     * Regenerate integration key for an existing device
     */
    static async regenerateKey(companyId, idOrDeviceId) {
        const device = await prisma.attendanceIntegrationDevice.findFirst({
            where: {
                companyId,
                OR: [{ id: idOrDeviceId }, { deviceId: idOrDeviceId }],
            },
        });
        if (!device) {
            throw new Error(`Device '${idOrDeviceId}' not found.`);
        }
        const { plainKey, keyHash, keyPrefix } = generateIntegrationKey();
        await prisma.attendanceIntegrationDevice.update({
            where: { id: device.id },
            data: {
                apiKeyHash: keyHash,
                apiKeyPrefix: keyPrefix,
                updatedAt: new Date(),
            },
        });
        return {
            deviceId: device.deviceId,
            apiKey: plainKey,
            apiKeyPrefix: keyPrefix,
            message: 'New integration key generated. Update SYNC_TOKEN in your local agent .env file immediately.',
        };
    }
    /**
     * Process heartbeat from local agent
     */
    static async handleHeartbeat(device, payload) {
        const now = new Date();
        // Check if a manual sync was requested by admin
        const syncRequested = Boolean(device.syncRequested);
        // Update heartbeat metadata and reset syncRequested flag if acknowledged
        await prisma.attendanceIntegrationDevice.update({
            where: { id: device.id },
            data: {
                lastSeenAt: now,
                agentVersion: payload.agentVersion || undefined,
                hostname: payload.hostname || undefined,
                osInfo: payload.osInfo || undefined,
                pendingRecords: typeof payload.pendingRecords === 'number' ? payload.pendingRecords : undefined,
                syncRequested: false, // Reset flag once delivered to agent
            },
        });
        return {
            success: true,
            serverTime: now.toISOString(),
            syncRequested,
            deviceId: device.deviceId,
        };
    }
    /**
     * Process an incremental batch of attendance logs from local SQL Server
     */
    static async processSyncBatch(device, payload) {
        const companyId = device.companyId;
        const records = Array.isArray(payload.records) ? payload.records : [];
        const requestId = payload.requestId || `req_${Date.now()}`;
        const startTime = new Date();
        // Create a sync log run entry
        const syncLog = await prisma.attendanceSyncLog.create({
            data: {
                companyId,
                deviceId: device.deviceId,
                integrationDeviceId: device.id,
                requestId,
                cursorBefore: payload.cursor ? String(payload.cursor) : null,
                recordsReceived: records.length,
                startedAt: startTime,
                status: 'SUCCESS',
            },
        });
        let inserted = 0;
        let duplicates = 0;
        let rejected = 0;
        const errors = [];
        // Pre-fetch active employees for O(1) in-memory resolution
        const employees = await prisma.employee.findMany({
            where: { companyId },
            select: {
                id: true,
                employeeCode: true,
                shift: true,
                shiftRel: true,
                alwaysPresent: true,
                user: { select: { name: true } },
            },
        });
        // Build lookup maps: exact code & trimmed/stripped leading zeros
        const empExactMap = new Map();
        const empStrippedMap = new Map();
        for (const emp of employees) {
            const code = emp.employeeCode.trim().toUpperCase();
            empExactMap.set(code, emp);
            const stripped = code.replace(/^0+/, '');
            if (stripped) {
                empStrippedMap.set(stripped, emp);
            }
        }
        const resolveEmployee = (rawCode) => {
            if (!rawCode)
                return null;
            const clean = String(rawCode).trim().toUpperCase();
            // 1. Exact match
            const exact = empExactMap.get(clean);
            if (exact)
                return exact;
            // 2. Strip leading zeroes match (e.g. source has "00000100" and HRMS has "100")
            const stripped = clean.replace(/^0+/, '');
            if (stripped && empStrippedMap.has(stripped)) {
                return empStrippedMap.get(stripped);
            }
            return null;
        };
        for (const item of records) {
            try {
                const sourceRecordId = String(item.sourceRecordId || '').trim();
                if (!sourceRecordId) {
                    rejected++;
                    await prisma.attendanceSyncError.create({
                        data: {
                            companyId,
                            deviceId: device.deviceId,
                            integrationDeviceId: device.id,
                            syncLogId: syncLog.id,
                            errorCode: 'MISSING_SOURCE_RECORD_ID',
                            errorMessage: 'Record does not have a unique sourceRecordId identifier',
                            rawData: JSON.stringify(item),
                        },
                    });
                    continue;
                }
                // Idempotency check: see if this exact source record was already ingested
                const existingPunch = await prisma.attendancePunchLog.findUnique({
                    where: {
                        companyId_sourceRecordId: {
                            companyId,
                            sourceRecordId,
                        },
                    },
                });
                if (existingPunch) {
                    duplicates++;
                    continue;
                }
                // Validate timestamp
                const parsedDate = new Date(item.logDateTime);
                if (isNaN(parsedDate.getTime())) {
                    rejected++;
                    await prisma.attendanceSyncError.create({
                        data: {
                            companyId,
                            deviceId: device.deviceId,
                            integrationDeviceId: device.id,
                            syncLogId: syncLog.id,
                            sourceRecordId,
                            employeeCode: item.employeeCode,
                            errorCode: 'INVALID_TIMESTAMP',
                            errorMessage: `Invalid timestamp format: "${item.logDateTime}"`,
                            rawData: JSON.stringify(item),
                        },
                    });
                    continue;
                }
                // Map employee
                const emp = resolveEmployee(item.employeeCode);
                if (!emp) {
                    rejected++;
                    await prisma.attendanceSyncError.create({
                        data: {
                            companyId,
                            deviceId: device.deviceId,
                            integrationDeviceId: device.id,
                            syncLogId: syncLog.id,
                            sourceRecordId,
                            employeeCode: String(item.employeeCode || 'UNKNOWN'),
                            errorCode: 'UNMAPPED_EMPLOYEE',
                            errorMessage: `Employee code "${item.employeeCode}" does not match any registered employee in company`,
                            rawData: JSON.stringify(item),
                        },
                    });
                    continue;
                }
                // Calculate IST day boundary (Asia/Kolkata)
                const istDateStr = parsedDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                const [year, month, day] = istDateStr.split('-').map(Number);
                const dayNormalized = new Date(Date.UTC(year, month - 1, day));
                // Format 12-hour time string (e.g. "09:30 AM")
                const timeFormatted = parsedDate.toLocaleTimeString('en-US', {
                    timeZone: 'Asia/Kolkata',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                });
                // Determine punch direction ("In", "Out", or inferred)
                const rawDir = String(item.direction || '').trim().toLowerCase();
                let isClockIn = rawDir === 'in' || rawDir === '1';
                let isClockOut = rawDir === 'out' || rawDir === '2';
                const locationLabel = `Biometric Machine: ${device.deviceName} (${item.deviceSerialNumber || device.deviceId})`;
                // Find or create daily attendance record
                let attRecord = await prisma.attendance.findUnique({
                    where: {
                        employeeId_date: {
                            employeeId: emp.id,
                            date: dayNormalized,
                        },
                    },
                });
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
                if (!attRecord) {
                    // First punch of the day: create attendance record
                    const status = isAlwaysPresentEmployee(emp)
                        ? 'present'
                        : evaluatePunchStatus({
                            punchIn: timeFormatted,
                            punchOut: null,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                        }).status;
                    const meta = {
                        source: 'biometric',
                        deviceId: device.deviceId,
                        deviceName: device.deviceName,
                        sessions: [{ in: timeFormatted }],
                        breaks: [],
                    };
                    attRecord = await prisma.attendance.create({
                        data: {
                            companyId,
                            employeeId: emp.id,
                            date: dayNormalized,
                            punchIn: timeFormatted,
                            status,
                            location: locationLabel,
                            geofenceValid: true,
                            regularizationReason: JSON.stringify(meta),
                        },
                    });
                }
                else {
                    // Existing record: evaluate multi-punch or punch-out
                    const punchMin = AttendanceService.parseTimeToMinutes(timeFormatted);
                    const inMin = attRecord.punchIn ? AttendanceService.parseTimeToMinutes(attRecord.punchIn) : null;
                    const outMin = attRecord.punchOut ? AttendanceService.parseTimeToMinutes(attRecord.punchOut) : null;
                    if (isClockIn && (inMin === null || punchMin < inMin)) {
                        // Earlier punch in or first punch in on existing row
                        let status = attRecord.status;
                        if (!attRecord.isManualOverride &&
                            status !== 'on_leave' &&
                            status !== 'weekly_off' &&
                            status !== 'holiday') {
                            status = isAlwaysPresentEmployee(emp)
                                ? 'present'
                                : evaluatePunchStatus({
                                    punchIn: timeFormatted,
                                    punchOut: attRecord.punchOut,
                                    shift: resolvedShift,
                                    approvedPermissions: approvedPerms,
                                }).status;
                        }
                        attRecord = await prisma.attendance.update({
                            where: { id: attRecord.id },
                            data: {
                                punchIn: timeFormatted,
                                status,
                            },
                        });
                    }
                    else if (isClockOut || (!isClockIn && (inMin === null || punchMin > inMin))) {
                        // Valid punch out or later punch
                        if (outMin === null || punchMin > outMin) {
                            const currentIn = attRecord.punchIn || timeFormatted;
                            const { durationStr, totalMinutes } = AttendanceService.calculateWorkingDuration(currentIn, timeFormatted);
                            let evaluatedStatus = attRecord.status;
                            if (!attRecord.isManualOverride &&
                                attRecord.status !== 'on_leave' &&
                                attRecord.status !== 'weekly_off' &&
                                attRecord.status !== 'holiday') {
                                evaluatedStatus = isAlwaysPresentEmployee(emp)
                                    ? 'present'
                                    : evaluatePunchStatus({
                                        punchIn: currentIn,
                                        punchOut: timeFormatted,
                                        shift: resolvedShift,
                                        approvedPermissions: approvedPerms,
                                        totalProductiveMinutes: totalMinutes,
                                    }).status;
                            }
                            const meta = AttendanceService.parseMetadata(attRecord.regularizationReason);
                            meta.source = 'biometric';
                            meta.deviceId = device.deviceId;
                            meta.deviceName = device.deviceName;
                            if (!meta.sessions)
                                meta.sessions = [];
                            const lastSession = meta.sessions[meta.sessions.length - 1];
                            if (lastSession && !lastSession.out) {
                                lastSession.out = timeFormatted;
                            }
                            else {
                                meta.sessions.push({ in: currentIn, out: timeFormatted });
                            }
                            meta.totalProductiveMinutes = totalMinutes;
                            attRecord = await prisma.attendance.update({
                                where: { id: attRecord.id },
                                data: {
                                    punchOut: timeFormatted,
                                    workingHours: durationStr,
                                    status: evaluatedStatus,
                                    regularizationReason: AttendanceService.serializeMetadata(meta),
                                },
                            });
                        }
                    }
                }
                // Create punch log for idempotency and audit trail
                await prisma.attendancePunchLog.create({
                    data: {
                        companyId,
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        deviceId: device.deviceId,
                        integrationDeviceId: device.id,
                        sourceRecordId,
                        punchDateTime: parsedDate,
                        direction: isClockOut ? 'Out' : 'In',
                        deviceSerialNumber: item.deviceSerialNumber || null,
                        deviceIpAddress: item.deviceIpAddress || null,
                        rawPayload: item.raw ? JSON.stringify(item.raw) : null,
                        attendanceId: attRecord.id,
                    },
                });
                // Broadcast real-time punch event to web dashboards
                SocketService.emitPunch(companyId, attRecord);
                inserted++;
            }
            catch (itemErr) {
                rejected++;
                errors.push(itemErr.message);
                logger.error(`[BiometricSync] Error processing item ${item.sourceRecordId}: ${itemErr.message}`);
            }
        }
        // Determine batch status
        let batchStatus = 'SUCCESS';
        if (rejected > 0) {
            batchStatus = inserted > 0 ? 'PARTIAL' : 'FAILED';
        }
        // Finalize sync log
        await prisma.attendanceSyncLog.update({
            where: { id: syncLog.id },
            data: {
                completedAt: new Date(),
                recordsInserted: inserted,
                recordsDuplicate: duplicates,
                recordsRejected: rejected,
                errorCount: rejected,
                cursorAfter: payload.cursor ? String(payload.cursor) : null,
                status: batchStatus,
                errorMessage: errors.length > 0 ? errors.slice(0, 5).join('; ') : null,
            },
        });
        if (inserted > 0) {
            AttendanceService.broadcastStatsUpdate(companyId);
        }
        // Update device cumulative stats
        await prisma.attendanceIntegrationDevice.update({
            where: { id: device.id },
            data: {
                lastSeenAt: new Date(),
                lastSuccessfulSyncAt: inserted > 0 ? new Date() : undefined,
                recordsSynced: { increment: inserted },
                lastError: errors.length > 0 ? errors[0] : null,
            },
        });
        return {
            success: true,
            requestId,
            received: records.length,
            inserted,
            duplicates,
            rejected,
            nextSyncCursor: payload.cursor || null,
        };
    }
    /**
     * List all registered devices for a tenant company
     */
    static async listDevices(companyId) {
        const devices = await prisma.attendanceIntegrationDevice.findMany({
            where: { companyId },
            include: {
                _count: {
                    select: {
                        syncLogs: true,
                        syncErrors: { where: { resolved: false } },
                        punchLogs: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        const now = Date.now();
        // Device is considered online if heartbeat was within the last 180 seconds (3 mins)
        return devices.map((d) => {
            const isOnline = d.lastSeenAt ? now - d.lastSeenAt.getTime() < 180000 : false;
            return {
                id: d.id,
                deviceId: d.deviceId,
                deviceName: d.deviceName,
                apiKeyPrefix: d.apiKeyPrefix,
                status: d.status,
                connectionState: isOnline ? 'online' : 'offline',
                agentVersion: d.agentVersion || 'Unknown',
                hostname: d.hostname || '--',
                osInfo: d.osInfo || '--',
                ipAddress: d.ipAddress || '--',
                lastSeenAt: d.lastSeenAt,
                lastSuccessfulSyncAt: d.lastSuccessfulSyncAt,
                recordsSynced: d.recordsSynced,
                pendingRecords: d.pendingRecords,
                unresolvedErrors: d._count.syncErrors,
                totalRuns: d._count.syncLogs,
                syncRequested: d.syncRequested,
                createdAt: d.createdAt,
            };
        });
    }
    /**
     * Get single device details
     */
    static async getDevice(companyId, id) {
        const device = await prisma.attendanceIntegrationDevice.findFirst({
            where: { id, companyId },
            include: {
                syncLogs: {
                    orderBy: { startedAt: 'desc' },
                    take: 10,
                },
                syncErrors: {
                    where: { resolved: false },
                    orderBy: { receivedAt: 'desc' },
                    take: 10,
                },
            },
        });
        if (!device)
            throw new Error('Integration device not found');
        const isOnline = device.lastSeenAt ? Date.now() - device.lastSeenAt.getTime() < 180000 : false;
        return {
            ...device,
            connectionState: isOnline ? 'online' : 'offline',
        };
    }
    /**
     * Update device configuration
     */
    static async updateDevice(companyId, id, data) {
        return prisma.attendanceIntegrationDevice.update({
            where: { id, companyId },
            data: {
                deviceName: data.deviceName?.trim(),
                status: data.status,
            },
        });
    }
    /**
     * Delete integration device
     */
    static async deleteDevice(companyId, id) {
        return prisma.attendanceIntegrationDevice.delete({
            where: { id, companyId },
        });
    }
    /**
     * Signal device to execute sync immediately on next heartbeat
     */
    static async requestSync(companyId, id) {
        return prisma.attendanceIntegrationDevice.update({
            where: { id, companyId },
            data: {
                syncRequested: true,
                syncRequestedAt: new Date(),
            },
        });
    }
    /**
     * Get sync logs with pagination and filters
     */
    static async getSyncLogs(companyId, filters) {
        const where = { companyId };
        if (filters?.deviceId)
            where.deviceId = filters.deviceId;
        if (filters?.status)
            where.status = filters.status;
        const [total, logs] = await Promise.all([
            prisma.attendanceSyncLog.count({ where }),
            prisma.attendanceSyncLog.findMany({
                where,
                orderBy: { startedAt: 'desc' },
                take: filters?.take || 50,
                skip: filters?.skip || 0,
            }),
        ]);
        return { total, logs };
    }
    /**
     * Get unmapped employee codes & failed sync records
     */
    static async getSyncErrors(companyId, filters) {
        const where = { companyId };
        if (filters?.deviceId)
            where.deviceId = filters.deviceId;
        if (typeof filters?.resolved === 'boolean')
            where.resolved = filters.resolved;
        const [total, errors] = await Promise.all([
            prisma.attendanceSyncError.count({ where }),
            prisma.attendanceSyncError.findMany({
                where,
                orderBy: { receivedAt: 'desc' },
                take: filters?.take || 50,
                skip: filters?.skip || 0,
            }),
        ]);
        return { total, errors };
    }
    /**
     * Mark sync error as resolved
     */
    static async resolveSyncError(companyId, id, notes) {
        return prisma.attendanceSyncError.update({
            where: { id, companyId },
            data: {
                resolved: true,
                resolvedAt: new Date(),
                resolvedNotes: notes || 'Resolved by administrator',
            },
        });
    }
}
