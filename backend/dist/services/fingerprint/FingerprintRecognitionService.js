import { prisma } from '../../config/prisma.js';
import { encryptBiometricTemplate, decryptBiometricTemplate } from '../../utils/crypto.js';
import { AttendanceService } from '../attendance.service.js';
import { SocketService } from '../socket.service.js';
import { evaluateKioskToggleDecision, getISTTimeString, resolveAttendanceDate, resolveEmployeeShift, getPunchRulesConfig, parseTimeToMinutesTolerant, getISTMinutesFromMidnight, formatWorkingDuration, } from '../../utils/facePunchRules.js';
import { logger } from '../../utils/logger.js';
import { isEmployedOn } from '../../utils/employmentWindow.js';
import { evaluatePunchStatus, isAlwaysPresentEmployee } from '../../utils/attendanceResolver.js';
export class FingerprintRecognitionService {
    static MATCH_THRESHOLD = 0.65; // 65% minutiae match threshold for ISO 19794-2
    static DUPLICATE_THRESHOLD = 0.85; // 85% duplicate check threshold
    /**
     * Parse an ISO/IEC 19794-2 or ANSI-378 binary/base64 minutiae template into structured points.
     */
    static parseTemplate(rawTemplate) {
        // 1. Direct JSON string check if string input starts with '{'
        if (typeof rawTemplate === 'string') {
            const trimmed = rawTemplate.trim();
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed.minutiae)) {
                        return {
                            width: parsed.width || 300,
                            height: parsed.height || 400,
                            minutiae: parsed.minutiae,
                        };
                    }
                }
                catch (_) { }
            }
        }
        // 2. Decode string to Buffer (prefer base64; only use hex if strictly valid hex)
        let buffer;
        if (Buffer.isBuffer(rawTemplate)) {
            buffer = rawTemplate;
        }
        else {
            const trimmed = rawTemplate.trim();
            const isStrictHex = /^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length % 2 === 0 && trimmed.length >= 48;
            buffer = Buffer.from(trimmed, isStrictHex ? 'hex' : 'base64');
        }
        // 3. Check if decoded buffer contains UTF-8 JSON text (e.g. base64-encoded JSON)
        try {
            const text = buffer.toString('utf8').trim();
            if (text.startsWith('{') && text.endsWith('}')) {
                const parsed = JSON.parse(text);
                if (Array.isArray(parsed.minutiae)) {
                    return {
                        width: parsed.width || 300,
                        height: parsed.height || 400,
                        minutiae: parsed.minutiae,
                    };
                }
            }
        }
        catch (_) { }
        // 4. Binary template parsing (ISO/IEC 19794-2 or ANSI-378)
        if (buffer.length < 24) {
            return { width: 300, height: 400, minutiae: [] };
        }
        const minutiae = [];
        let width = 300;
        let height = 400;
        try {
            const isFMR = buffer[0] === 0x46 && buffer[1] === 0x4d && buffer[2] === 0x52; // 'FMR'
            let offset = 24;
            if (isFMR && buffer.length >= 30) {
                width = (buffer[14] << 8) | buffer[15] || 300;
                height = (buffer[16] << 8) | buffer[17] || 400;
                offset = 28;
            }
            while (offset + 6 <= buffer.length) {
                const b0 = buffer[offset];
                const b1 = buffer[offset + 1];
                const b2 = buffer[offset + 2];
                const b3 = buffer[offset + 3];
                const theta = buffer[offset + 4];
                const quality = buffer[offset + 5];
                const type = (b0 >> 6) & 0x03;
                const x = ((b0 & 0x3f) << 8) | b1;
                const y = ((b2 & 0x3f) << 8) | b3;
                if (x > 0 && y > 0 && x <= 1000 && y <= 1000) {
                    minutiae.push({ x, y, theta, type, quality });
                }
                offset += 6;
            }
        }
        catch (e) {
            logger.warn('[FingerprintRecognitionService] Minutiae parse warning:', e.message);
        }
        return { width, height, minutiae };
    }
    /**
     * Compute minutiae matching score between candidate template and enrolled template.
     */
    static compareMinutiae(t1, t2) {
        const m1 = t1.minutiae;
        const m2 = t2.minutiae;
        if (!m1.length || !m2.length) {
            return 0;
        }
        const SPATIAL_TOLERANCE = 22; // pixels
        const ANGLE_TOLERANCE = 35; // degrees out of 256
        let matches = 0;
        const paired = new Set();
        for (const p1 of m1) {
            for (let j = 0; j < m2.length; j++) {
                if (paired.has(j))
                    continue;
                const p2 = m2[j];
                const dx = Math.abs(p1.x - p2.x);
                const dy = Math.abs(p1.y - p2.y);
                if (dx <= SPATIAL_TOLERANCE && dy <= SPATIAL_TOLERANCE) {
                    const dTheta = Math.abs(p1.theta - p2.theta);
                    const angleDiff = Math.min(dTheta, 256 - dTheta);
                    if (angleDiff <= ANGLE_TOLERANCE) {
                        matches++;
                        paired.add(j);
                        break;
                    }
                }
            }
        }
        return (2 * matches) / (m1.length + m2.length);
    }
    /**
     * 1:N Matching: Match a captured template against all company enrolled fingerprints.
     */
    static async matchFingerprint(companyId, candidateTemplateRaw) {
        const candidateTemplate = this.parseTemplate(candidateTemplateRaw);
        const enrollments = await prisma.fingerprintEnrollment.findMany({
            where: { companyId },
            include: {
                employee: {
                    select: {
                        id: true,
                        employeeCode: true,
                        department: true,
                        designation: true,
                        status: true,
                        user: { select: { name: true } },
                    },
                },
            },
        });
        if (enrollments.length === 0) {
            return {
                matched: false,
                score: 0,
                threshold: this.MATCH_THRESHOLD,
                message: 'No fingerprint records enrolled in the system.',
            };
        }
        let bestMatch = null;
        let highestScore = 0;
        for (const record of enrollments) {
            if (!record.employee || record.employee.status === 'terminated' || record.employee.status === 'resigned') {
                continue;
            }
            try {
                const decryptedRaw = decryptBiometricTemplate(record.encryptedTemplate);
                const enrolledTemplate = this.parseTemplate(decryptedRaw);
                const score = this.compareMinutiae(candidateTemplate, enrolledTemplate);
                if (score > highestScore) {
                    highestScore = score;
                    bestMatch = {
                        employeeId: record.employeeId,
                        employeeCode: record.employee.employeeCode,
                        name: record.employee.user?.name || record.employee.employeeCode,
                        fingerIndex: record.fingerIndex,
                        fingerName: record.fingerName,
                        score,
                    };
                }
            }
            catch (err) {
                logger.error(`[Fingerprint] Error comparing template for employee ${record.employeeId}:`, err.message);
            }
        }
        if (bestMatch && highestScore >= this.MATCH_THRESHOLD) {
            const emp = enrollments.find((e) => e.employeeId === bestMatch.employeeId)?.employee;
            return {
                matched: true,
                score: Math.round(highestScore * 100) / 100,
                threshold: this.MATCH_THRESHOLD,
                employee: {
                    id: bestMatch.employeeId,
                    employeeCode: bestMatch.employeeCode,
                    name: bestMatch.name,
                    department: emp?.department,
                    designation: emp?.designation,
                },
                finger: {
                    index: bestMatch.fingerIndex,
                    name: bestMatch.fingerName,
                },
                message: `Verified: ${bestMatch.name}`,
            };
        }
        return {
            matched: false,
            score: Math.round(highestScore * 100) / 100,
            threshold: this.MATCH_THRESHOLD,
            message: 'Fingerprint not recognized.',
        };
    }
    /**
     * Match & Punch: Matches candidate template 1:N and automatically marks attendance punch.
     */
    static async matchAndPunch(payload) {
        const { companyId, template, employeeId: targetEmployeeId, deviceId = 'kiosk_usb', deviceName = 'Kiosk Terminal', location = 'Office Entrance' } = payload;
        const punchSource = payload.source || 'fingerprint_usb';
        let match;
        if (targetEmployeeId) {
            const emp = await prisma.employee.findFirst({
                where: { id: targetEmployeeId, companyId },
                include: { user: { select: { name: true } }, lifecycleEvents: true },
            });
            if (!emp || !isEmployedOn(emp, new Date())) {
                return {
                    success: false,
                    matched: false,
                    message: 'Employee has exited the company',
                };
            }
            match = {
                matched: true,
                score: 1.0,
                threshold: this.MATCH_THRESHOLD,
                employee: {
                    id: emp.id,
                    employeeCode: emp.employeeCode,
                    name: emp.user?.name || emp.employeeCode,
                    department: emp.department || undefined,
                    designation: emp.designation || undefined,
                },
                finger: {
                    index: 1,
                    name: 'Device Sensor',
                },
                message: `Verified: ${emp.user?.name || emp.employeeCode}`,
            };
        }
        else if (template) {
            match = await this.matchFingerprint(companyId, template);
        }
        else {
            return {
                success: false,
                matched: false,
                message: 'Fingerprint template or Employee ID is required',
            };
        }
        if (!match.matched || !match.employee) {
            await prisma.biometricAuditLog.create({
                data: {
                    companyId,
                    action: 'MATCH_FAIL',
                    modality: punchSource === 'fingerprint_phone' ? 'FINGERPRINT_PHONE' : 'FINGERPRINT_USB',
                    deviceId,
                    status: 'FAILED',
                    details: `Score: ${match.score}, Threshold: ${match.threshold}`,
                },
            });
            return {
                success: false,
                matched: false,
                message: match.message,
                score: match.score,
            };
        }
        const employeeId = match.employee.id;
        const now = new Date();
        const nowDisplay = getISTTimeString(now);
        const punchRecord = await prisma.$transaction(async (tx) => {
            const emp = await tx.employee.findUnique({
                where: { id: employeeId },
                include: { user: true, shiftRel: true, lifecycleEvents: true },
            });
            if (!emp)
                throw new Error('Employee not found');
            const resolvedShift = resolveEmployeeShift(emp.shiftRel, emp.shift);
            const { normalizedDate } = resolveAttendanceDate(now, resolvedShift);
            if (!isEmployedOn(emp, normalizedDate)) {
                throw new Error('Employee has exited the company');
            }
            const startOfDay = new Date(normalizedDate.getTime() - 12 * 60 * 60 * 1000);
            const endOfDay = new Date(normalizedDate.getTime() + 36 * 60 * 60 * 1000);
            const existingLogs = await tx.attendancePunchLog.findMany({
                where: {
                    employeeId,
                    punchDateTime: { gte: startOfDay, lte: endOfDay },
                },
                orderBy: { punchDateTime: 'asc' },
            });
            const todayPunches = existingLogs.map((log) => ({
                type: log.punchType,
                time: getISTTimeString(log.punchDateTime),
                timestamp: log.punchDateTime,
                punchNumber: log.punchNumber || undefined,
            }));
            const currentAtt = await tx.attendance.findUnique({
                where: {
                    employeeId_date: {
                        employeeId,
                        date: normalizedDate,
                    },
                },
            });
            const rulesConfig = getPunchRulesConfig();
            const decision = evaluateKioskToggleDecision({
                currentAtt,
                existingLogs,
                now,
                shift: resolvedShift,
                config: rulesConfig,
            });
            if (!decision.shouldRecord) {
                return {
                    recorded: false,
                    decision,
                    attendance: currentAtt,
                    todayPunches,
                    employee: emp,
                };
            }
            const punchType = decision.punchType;
            const punchNumber = decision.punchNumber;
            let updatedAtt;
            if (decision.action === 'PUNCH_OUT') {
                const meta = AttendanceService.parseMetadata(currentAtt?.regularizationReason);
                meta.sessions = meta.sessions || [];
                const activeSession = meta.sessions.length > 0 ? meta.sessions[meta.sessions.length - 1] : null;
                if (activeSession && !activeSession.out) {
                    activeSession.out = nowDisplay;
                }
                else {
                    meta.sessions.push({ in: currentAtt?.punchIn || nowDisplay, out: nowDisplay });
                }
                let totalProductiveMinutes = 0;
                for (const s of meta.sessions) {
                    if (s.in && s.out) {
                        const sIn = parseTimeToMinutesTolerant(s.in);
                        let sOut = parseTimeToMinutesTolerant(s.out);
                        if (sIn !== null && sOut !== null) {
                            if (sOut < sIn)
                                sOut += 1440;
                            totalProductiveMinutes += Math.max(0, sOut - sIn);
                        }
                    }
                }
                if (totalProductiveMinutes === 0 && currentAtt?.punchIn) {
                    const inM = parseTimeToMinutesTolerant(currentAtt.punchIn) ?? getISTMinutesFromMidnight(now);
                    const outM = parseTimeToMinutesTolerant(nowDisplay) ?? getISTMinutesFromMidnight(now);
                    let elapsedMins = outM - inM;
                    if (elapsedMins < 0)
                        elapsedMins += 1440;
                    totalProductiveMinutes = Math.max(0, elapsedMins - (currentAtt?.lunchMinutes || 0));
                }
                const durationStr = formatWorkingDuration(totalProductiveMinutes);
                let finalStatus = currentAtt?.status || 'present';
                if (finalStatus !== 'on_leave' &&
                    finalStatus !== 'weekly_off' &&
                    finalStatus !== 'holiday' &&
                    !currentAtt?.isManualOverride) {
                    if (isAlwaysPresentEmployee(emp)) {
                        finalStatus = 'present';
                    }
                    else {
                        const approvedPerms = await tx.attendancePermission.findMany({
                            where: { employeeId, date: normalizedDate, status: 'approved' },
                            select: { type: true, durationMinutes: true, status: true },
                        });
                        finalStatus = evaluatePunchStatus({
                            punchIn: currentAtt?.punchIn || nowDisplay,
                            punchOut: nowDisplay,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                            totalProductiveMinutes,
                        }).status;
                    }
                }
                meta.totalProductiveMinutes = totalProductiveMinutes;
                updatedAtt = await tx.attendance.upsert({
                    where: {
                        employeeId_date: {
                            employeeId,
                            date: normalizedDate,
                        },
                    },
                    create: {
                        companyId,
                        employeeId,
                        date: normalizedDate,
                        punchIn: currentAtt?.punchIn || nowDisplay,
                        punchOut: nowDisplay,
                        workingHours: durationStr,
                        status: finalStatus,
                        location,
                        geofenceValid: true,
                        regularizationReason: AttendanceService.serializeMetadata(meta),
                    },
                    update: {
                        punchOut: nowDisplay,
                        workingHours: durationStr,
                        status: finalStatus,
                        location,
                        regularizationReason: AttendanceService.serializeMetadata(meta),
                        // Clear missed punch-out flag when a real punch-out is recorded
                        missedPunchOut: false,
                        missedPunchOutAt: null,
                    },
                });
            }
            else {
                // action === 'PUNCH_IN'
                if (decision.isResumingShift && currentAtt) {
                    const meta = AttendanceService.parseMetadata(currentAtt.regularizationReason);
                    const prevOut = currentAtt.punchOut;
                    let breakMins = 0;
                    if (prevOut) {
                        const prevOutM = parseTimeToMinutesTolerant(prevOut);
                        const nowM = parseTimeToMinutesTolerant(nowDisplay);
                        if (prevOutM !== null && nowM !== null) {
                            breakMins = nowM - prevOutM;
                            if (breakMins < 0)
                                breakMins += 1440;
                        }
                        if (!meta.breaks)
                            meta.breaks = [];
                        meta.breaks.push({
                            out: prevOut,
                            in: nowDisplay,
                            durationMinutes: breakMins,
                            type: breakMins >= 35 ? 'lunch' : 'tea',
                        });
                    }
                    if (!meta.sessions)
                        meta.sessions = [];
                    meta.sessions.push({ in: nowDisplay });
                    let resumedStatus = currentAtt.status || 'present';
                    if (resumedStatus !== 'on_leave' &&
                        resumedStatus !== 'weekly_off' &&
                        resumedStatus !== 'holiday' &&
                        !currentAtt.isManualOverride) {
                        if (isAlwaysPresentEmployee(emp)) {
                            resumedStatus = 'present';
                        }
                        else {
                            const approvedPerms = await tx.attendancePermission.findMany({
                                where: { employeeId, date: normalizedDate, status: 'approved' },
                                select: { type: true, durationMinutes: true, status: true },
                            });
                            resumedStatus = evaluatePunchStatus({
                                punchIn: currentAtt.punchIn,
                                punchOut: null,
                                shift: resolvedShift,
                                approvedPermissions: approvedPerms,
                            }).status;
                        }
                    }
                    updatedAtt = await tx.attendance.update({
                        where: { id: currentAtt.id },
                        data: {
                            punchOut: null,
                            status: resumedStatus,
                            location,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                    });
                }
                else {
                    let punchStatus = 'present';
                    if (!isAlwaysPresentEmployee(emp)) {
                        const approvedPerms = await tx.attendancePermission.findMany({
                            where: { employeeId, date: normalizedDate, status: 'approved' },
                            select: { type: true, durationMinutes: true, status: true },
                        });
                        punchStatus = evaluatePunchStatus({
                            punchIn: nowDisplay,
                            punchOut: null,
                            shift: resolvedShift,
                            approvedPermissions: approvedPerms,
                        }).status;
                    }
                    const meta = {
                        source: punchSource,
                        deviceId,
                        deviceName,
                        sessions: [{ in: nowDisplay }],
                        breaks: [],
                    };
                    updatedAtt = await tx.attendance.upsert({
                        where: {
                            employeeId_date: {
                                employeeId,
                                date: normalizedDate,
                            },
                        },
                        create: {
                            companyId,
                            employeeId,
                            date: normalizedDate,
                            punchIn: nowDisplay,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: punchStatus,
                            location,
                            geofenceValid: true,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                        update: {
                            punchIn: nowDisplay,
                            punchOut: null,
                            status: punchStatus,
                            location,
                            regularizationReason: AttendanceService.serializeMetadata(meta),
                        },
                    });
                }
            }
            const direction = decision.type === 'in' ? 'In' : 'Out';
            const sourceRecordId = `fp-${deviceId}-${employeeId}-${now.getTime()}`;
            await tx.attendancePunchLog.create({
                data: {
                    companyId,
                    employeeId,
                    employeeCode: emp.employeeCode,
                    deviceId,
                    sourceRecordId,
                    punchDateTime: now,
                    direction,
                    punchType,
                    punchNumber,
                    source: punchSource,
                    attendanceId: updatedAtt?.id || null,
                    rawPayload: JSON.stringify({
                        matchScore: match.score,
                        finger: match.finger,
                        deviceId,
                        deviceName,
                        location,
                    }),
                },
            });
            if (match.finger) {
                await tx.fingerprintEnrollment.updateMany({
                    where: {
                        companyId,
                        employeeId,
                        fingerIndex: match.finger.index,
                    },
                    data: {
                        totalPunches: { increment: 1 },
                        lastPunchAt: now,
                    },
                });
            }
            await tx.biometricAuditLog.create({
                data: {
                    companyId,
                    employeeId,
                    action: 'MATCH_SUCCESS',
                    modality: punchSource === 'fingerprint_phone' ? 'FINGERPRINT_PHONE' : 'FINGERPRINT_USB',
                    deviceId,
                    status: 'SUCCESS',
                    details: `Punch: ${punchType}, Score: ${match.score}`,
                },
            });
            return {
                recorded: true,
                decision,
                attendance: updatedAtt,
                todayPunches: [
                    ...todayPunches,
                    { type: punchType, time: nowDisplay, timestamp: now, punchNumber },
                ],
                employee: emp,
            };
        });
        if (!punchRecord.recorded) {
            return {
                success: true,
                matched: true,
                isCooldown: punchRecord.decision.isCooldown ?? false,
                type: punchRecord.decision.punchType === 'CHECK_IN' ? 'in' : 'out',
                punchType: punchRecord.decision.punchType,
                punchNumber: punchRecord.decision.punchNumber,
                punchTime: nowDisplay,
                punchTimeDisplay: nowDisplay,
                employee: {
                    id: punchRecord.employee.id,
                    employeeCode: punchRecord.employee.employeeCode,
                    name: punchRecord.employee.user?.name || punchRecord.employee.employeeCode,
                    department: punchRecord.employee.department,
                    designation: punchRecord.employee.designation,
                },
                todayPunches: (punchRecord.todayPunches || []).map((p) => ({ type: p.type, time: p.time })),
                confidence: match.score,
                message: punchRecord.decision.message || `Already punched recently`,
            };
        }
        if (punchRecord.attendance) {
            SocketService.emitPunch(companyId, {
                ...punchRecord.attendance,
                employeeId: punchRecord.employee.id,
                employeeName: punchRecord.employee.user?.name,
                punchType: punchRecord.decision.punchType,
                punchNumber: punchRecord.decision.punchNumber,
                punchTime: nowDisplay,
                source: punchSource,
            });
            AttendanceService.broadcastStatsUpdate(companyId);
        }
        return {
            success: true,
            matched: true,
            type: punchRecord.decision.punchType === 'CHECK_IN' ? 'in' : 'out',
            punchType: punchRecord.decision.punchType,
            punchNumber: punchRecord.decision.punchNumber,
            punchTime: nowDisplay,
            punchTimeDisplay: nowDisplay,
            employee: {
                id: punchRecord.employee.id,
                employeeCode: punchRecord.employee.employeeCode,
                name: punchRecord.employee.user?.name || punchRecord.employee.employeeCode,
                department: punchRecord.employee.department,
                designation: punchRecord.employee.designation,
            },
            todayPunches: punchRecord.todayPunches.map((p) => ({ type: p.type, time: p.time })),
            confidence: match.score,
            message: punchRecord.decision.message || `Punch recorded successfully for ${punchRecord.employee.user?.name}`,
        };
    }
    /**
     * Enroll Fingerprint: Encrypts and stores finger template with duplicate check.
     */
    static async enrollFingerprint(payload) {
        if (!payload.consentGiven) {
            throw new Error('Explicit biometric consent is required before enrolling fingerprint.');
        }
        const { companyId, employeeId, fingerIndex, fingerName, template, qualityScore = 0.80, enrolledBy } = payload;
        const templateString = Buffer.isBuffer(template) ? template.toString('base64') : template;
        const candidateParsed = this.parseTemplate(template);
        const existingOtherEnrollments = await prisma.fingerprintEnrollment.findMany({
            where: {
                companyId,
                employeeId: { not: employeeId },
            },
            include: { employee: true },
        });
        for (const other of existingOtherEnrollments) {
            try {
                const decrypted = decryptBiometricTemplate(other.encryptedTemplate);
                const score = this.compareMinutiae(candidateParsed, this.parseTemplate(decrypted));
                if (score >= this.DUPLICATE_THRESHOLD) {
                    throw new Error(`Fingerprint conflict: This fingerprint matches existing employee ${other.employee.employeeCode} (${Math.round(score * 100)}% similarity).`);
                }
            }
            catch (err) {
                if (err.message.includes('Fingerprint conflict'))
                    throw err;
            }
        }
        const encryptedTemplate = encryptBiometricTemplate(templateString);
        const enrollment = await prisma.fingerprintEnrollment.upsert({
            where: {
                companyId_employeeId_fingerIndex: {
                    companyId,
                    employeeId,
                    fingerIndex,
                },
            },
            create: {
                companyId,
                employeeId,
                fingerIndex,
                fingerName,
                encryptedTemplate,
                templateFormat: 'ISO_19794_2',
                qualityScore,
                enrolledBy,
            },
            update: {
                fingerName,
                encryptedTemplate,
                qualityScore,
                enrolledBy,
                updatedAt: new Date(),
            },
        });
        await prisma.biometricAuditLog.create({
            data: {
                companyId,
                employeeId,
                action: 'ENROLL',
                modality: 'FINGERPRINT_USB',
                performedBy: enrolledBy,
                status: 'SUCCESS',
                details: `Enrolled finger: ${fingerName} (Index ${fingerIndex}), Quality: ${qualityScore}`,
            },
        });
        return {
            success: true,
            enrollmentId: enrollment.id,
            employeeId: enrollment.employeeId,
            fingerIndex: enrollment.fingerIndex,
            fingerName: enrollment.fingerName,
            message: `Fingerprint ${fingerName} successfully enrolled`,
        };
    }
    /**
     * Delete enrollment for an employee (one finger or all fingers).
     */
    static async deleteEnrollment(companyId, employeeId, fingerIndex, deletedBy) {
        const whereClause = { companyId, employeeId };
        if (fingerIndex !== undefined) {
            whereClause.fingerIndex = fingerIndex;
        }
        const deleted = await prisma.fingerprintEnrollment.deleteMany({
            where: whereClause,
        });
        await prisma.biometricAuditLog.create({
            data: {
                companyId,
                employeeId,
                action: 'DELETE',
                modality: 'FINGERPRINT_USB',
                performedBy: deletedBy,
                status: 'SUCCESS',
                details: `Deleted ${deleted.count} finger enrollment records`,
            },
        });
        return {
            success: true,
            deletedCount: deleted.count,
            message: `Successfully removed ${deleted.count} fingerprint record(s)`,
        };
    }
    /**
     * List all enrolled employees with finger counts (never exposes biometric templates).
     */
    static async getEnrolledList(companyId) {
        const records = await prisma.fingerprintEnrollment.findMany({
            where: { companyId },
            include: {
                employee: {
                    select: {
                        id: true,
                        employeeCode: true,
                        department: true,
                        designation: true,
                        user: {
                            select: {
                                name: true,
                                avatar: true,
                                email: true,
                            },
                        },
                    },
                },
            },
            orderBy: { enrolledAt: 'desc' },
        });
        const grouped = new Map();
        for (const r of records) {
            if (!grouped.has(r.employeeId)) {
                grouped.set(r.employeeId, {
                    employeeId: r.employeeId,
                    employeeCode: r.employee.employeeCode,
                    name: r.employee.user?.name || r.employee.employeeCode,
                    email: r.employee.user?.email,
                    avatar: r.employee.user?.avatar,
                    department: r.employee.department,
                    designation: r.employee.designation,
                    totalPunches: 0,
                    lastPunchAt: null,
                    enrolledFingers: [],
                    enrolledAt: r.enrolledAt,
                });
            }
            const item = grouped.get(r.employeeId);
            item.totalPunches += r.totalPunches;
            if (r.lastPunchAt && (!item.lastPunchAt || new Date(r.lastPunchAt) > new Date(item.lastPunchAt))) {
                item.lastPunchAt = r.lastPunchAt;
            }
            item.enrolledFingers.push({
                index: r.fingerIndex,
                name: r.fingerName,
                quality: r.qualityScore,
                enrolledAt: r.enrolledAt,
            });
        }
        return Array.from(grouped.values());
    }
    /**
     * Aggregated fingerprint metrics for HR Dashboard.
     */
    static async getSummary(companyId) {
        const [totalEmployees, enrolledEmployees, totalPunchesAgg] = await Promise.all([
            prisma.employee.count({ where: { companyId, status: 'active' } }),
            prisma.fingerprintEnrollment.groupBy({
                by: ['employeeId'],
                where: { companyId },
            }),
            prisma.fingerprintEnrollment.aggregate({
                where: { companyId },
                _sum: { totalPunches: true },
            }),
        ]);
        const enrolledCount = enrolledEmployees.length;
        return {
            totalEmployees,
            enrolledCount,
            unenrolledCount: Math.max(0, totalEmployees - enrolledCount),
            coveragePercentage: totalEmployees > 0 ? Math.round((enrolledCount / totalEmployees) * 100) : 0,
            totalPunches: totalPunchesAgg._sum.totalPunches || 0,
        };
    }
}
