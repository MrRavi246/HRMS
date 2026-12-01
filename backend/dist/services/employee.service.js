import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { WorkingSiteService } from './workingSite.service.js';
import { getExitDate } from '../utils/employmentWindow.js';
import { SocketService } from './socket.service.js';
import { NotificationService } from './notification.service.js';
import { resolveEmployeeShift } from '../utils/facePunchRules.js';
import { SalaryStructureMonthService } from './salaryStructureMonth.service.js';
import { ALWAYS_PRESENT_CODES_ARRAY } from '../utils/attendanceResolver.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
import { CompanyPolicyService } from './companyPolicy.service.js';
import { calculateCtcStructure } from './ctcCalculator.service.js';
import { doesDesignationMatchWorkerRoles, getCurrentISTPeriodKey, getNextPeriodKey, resolveEffectivePayTypeForMonth, } from '../utils/workerPolicy.js';
export function isManualPhoto(avatar) {
    if (!avatar)
        return false;
    const trimmed = avatar.trim();
    if (!trimmed)
        return false;
    if (trimmed.includes('api.dicebear.com'))
        return false;
    if (/\/employees\/[^/]+\/photo/i.test(trimmed))
        return false;
    if (trimmed.includes('photo-1534528741775-53994a69daeb'))
        return false;
    return true;
}
export class EmployeeService {
    static async getEmployees(companyId, filters = {}, apiBase, scope) {
        let where = { companyId };
        if (scope && !scope.isCompanyWide) {
            where = scope.employeeWhere({ companyId });
        }
        if (filters.department && filters.department !== 'all') {
            where.department = filters.department;
        }
        if (filters.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        else if (filters.status !== 'all') {
            where.status = { notIn: ['terminated', 'resigned'] };
        }
        if (filters.search && filters.search.trim()) {
            const s = filters.search.trim();
            const searchConditions = [
                { employeeCode: { contains: s } },
                { department: { contains: s } },
                { designation: { contains: s } },
                { user: { name: { contains: s } } },
                { user: { email: { contains: s } } },
            ];
            if (where.OR) {
                // If scope already added an OR (e.g. includeSelf), combine with AND
                where.AND = [
                    ...(where.AND || []),
                    { OR: searchConditions },
                ];
            }
            else {
                where.OR = searchConditions;
            }
        }
        const isPaginated = filters.paginated === true || filters.paginated === 'true' || filters.page !== undefined || (filters.limit !== undefined && filters.limit !== 'all');
        const take = isPaginated ? Math.min(Math.max(Number(filters.limit) || 20, 1), 200) : undefined;
        const pageNum = isPaginated ? Math.max(Number(filters.page) || 1, 1) : 1;
        const skip = isPaginated ? (pageNum - 1) * take : undefined;
        const [employees, total] = await Promise.all([
            prisma.employee.findMany({
                where,
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            avatar: true,
                            phone: true,
                            role: {
                                select: {
                                    id: true,
                                    name: true,
                                    displayName: true,
                                },
                            },
                        },
                    },
                    salaryStructure: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                        take: 3,
                    },
                    dailyWageRates: {
                        orderBy: { periodKey: 'desc' },
                        take: 1,
                    },
                    shiftRel: {
                        select: {
                            id: true,
                            name: true,
                            inTime: true,
                            outTime: true,
                            workingHours: true,
                            status: true,
                        },
                    },
                    loans: {
                        where: { status: 'active', balanceAmount: { gt: 0 } },
                        take: 1,
                        select: {
                            id: true,
                            amount: true,
                            monthlyEmi: true,
                            balanceAmount: true,
                            status: true,
                        },
                    },
                    faceEnrollment: {
                        select: {
                            id: true,
                            enrolledAt: true,
                            totalPunches: true,
                            lastPunchAt: true,
                            enrolledBy: true,
                            confidenceThreshold: true,
                        },
                    },
                    lifecycleEvents: true,
                },
                orderBy: { createdAt: 'desc' },
                ...(isPaginated ? { skip, take } : {}),
            }),
            isPaginated ? prisma.employee.count({ where }) : Promise.resolve(0),
        ]);
        const defaultAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
        const base = (apiBase || '').replace(/\/$/, '') || '/api/v1';
        const currentPeriodKey = getCurrentISTPeriodKey();
        const isListCallerElevated = !scope || scope.isCompanyWide;
        const formattedList = employees.map((emp) => {
            const effectivePayType = resolveEffectivePayTypeForMonth(emp, currentPeriodKey);
            const latestWage = emp.dailyWageRates?.[0] || null;
            const showEmpFinancials = isListCallerElevated ||
                Boolean(scope && scope.isEmployeeAuthorized(emp.id, { allowSelf: true }));
            const hasFace = Boolean(emp.faceEnrollment);
            const photoEndpoint = `${base}/employees/${emp.id}/photo`;
            let profilePhoto = defaultAvatar;
            const facePhotoUrl = hasFace ? `${photoEndpoint}?source=face` : null;
            // RULE 1: Give priority to manual uploaded photo; if no manual uploaded photo, show face biometric photo
            if (emp.user.avatar && isManualPhoto(emp.user.avatar)) {
                const av = emp.user.avatar;
                if (av.startsWith('data:') || (!av.startsWith('http://') && !av.startsWith('https://') && av.length > 200)) {
                    profilePhoto = `${photoEndpoint}?source=manual`;
                }
                else {
                    profilePhoto = av;
                }
            }
            else if (hasFace) {
                profilePhoto = `${photoEndpoint}?source=face`;
            }
            else if (emp.user.avatar) {
                profilePhoto = emp.user.avatar;
            }
            return {
                id: emp.id,
                employee_code: emp.employeeCode,
                name: emp.user.name,
                email: emp.user.email,
                avatar: profilePhoto,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                branchId: emp.branchId || null,
                weeklyOff: emp.weeklyOff || 'Sunday',
                workingSite: emp.workingSite || 'Office',
                workingSiteId: emp.workingSiteId || null,
                reporting_manager: emp.reportingManagerName || 'Executive Team',
                reportingManager: emp.reportingManagerName || 'Executive Team',
                reportingManagerName: emp.reportingManagerName || 'Executive Team',
                reportingManagerId: emp.reportingManagerId || null,
                reporting_manager_id: emp.reportingManagerId || null,
                joining_date: emp.joiningDate.toISOString().split('T')[0],
                phone: emp.phone || emp.user.phone || '+91 98765 43210',
                shift: emp.shift,
                shiftId: emp.shiftId || null,
                shiftName: resolveEmployeeShift(emp.shiftRel, emp.shift).name,
                shiftTiming: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime && resolveEmployeeShift(emp.shiftRel, emp.shift).outTime
                    ? `${resolveEmployeeShift(emp.shiftRel, emp.shift).inTime} - ${resolveEmployeeShift(emp.shiftRel, emp.shift).outTime}`
                    : '09:30 AM - 06:30 PM',
                shiftIn: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime || '09:30 AM',
                shiftOut: resolveEmployeeShift(emp.shiftRel, emp.shift).outTime || '06:30 PM',
                shiftStart: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime || '09:30 AM',
                shiftEnd: resolveEmployeeShift(emp.shiftRel, emp.shift).outTime || '06:30 PM',
                shiftDetails: {
                    name: resolveEmployeeShift(emp.shiftRel, emp.shift).name,
                    inTime: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime || '09:30 AM',
                    outTime: resolveEmployeeShift(emp.shiftRel, emp.shift).outTime || '06:30 PM',
                },
                status: emp.status,
                confirmationStatus: emp.confirmationStatus,
                probationStatus: emp.confirmationStatus,
                probationStartDate: emp.probationStartDate?.toISOString().split('T')[0] || null,
                probationEndDate: emp.probationEndDate?.toISOString().split('T')[0] || null,
                probationMonths: emp.probationMonths,
                probationPeriodMonths: emp.probationMonths,
                confirmedAt: emp.confirmedAt?.toISOString() || null,
                exitDate: getExitDate(emp)?.toISOString().split('T')[0] || null,
                allowMobilePunch: Boolean(emp.allowMobilePunch),
                role: emp.user.role.name,
                payType: effectivePayType,
                payTypeSource: emp.payTypeSource || 'auto',
                lastWageRate: showEmpFinancials && latestWage ? latestWage.ratePerDay : null,
                lastWagePeriodKey: showEmpFinancials && latestWage ? latestWage.periodKey : null,
                salaryStructure: showEmpFinancials && emp.salaryStructure ? {
                    ...emp.salaryStructure,
                    monthlyCtc: emp.salaryStructure.grossSalary,
                    yearlyCtc: emp.salaryStructure.grossSalary * 12,
                    ctc: emp.salaryStructure.grossSalary * 12,
                } : null,
                activeLoan: emp.loans?.[0] || null,
                hasFaceLinked: hasFace,
                facePhotoUrl,
                faceEnrollment: emp.faceEnrollment ? {
                    id: emp.faceEnrollment.id,
                    facePhotoUrl: photoEndpoint,
                    enrolledAt: emp.faceEnrollment.enrolledAt,
                    totalPunches: emp.faceEnrollment.totalPunches,
                    lastPunchAt: emp.faceEnrollment.lastPunchAt,
                    enrolledBy: emp.faceEnrollment.enrolledBy,
                    confidenceThreshold: emp.faceEnrollment.confidenceThreshold,
                } : null,
            };
        });
        if (isPaginated) {
            return {
                data: formattedList,
                employees: formattedList,
                total,
                page: pageNum,
                limit: take,
                totalPages: Math.ceil(total / take) || 1,
            };
        }
        return formattedList;
    }
    static buildEmployeeLookupWhere(companyId, id) {
        const raw = String(id || '').trim();
        const cleanCode = raw.replace(/^emp[-_]cmk[-_]/i, '').replace(/^emp[-_]/i, '').trim();
        const idVariants = [
            { id: raw },
            { employeeCode: raw },
            { userId: raw },
        ];
        if (cleanCode && cleanCode !== raw) {
            idVariants.push({ employeeCode: cleanCode }, { id: `emp-cmk-${cleanCode}` }, { id: `emp-${cleanCode}` });
        }
        return {
            scoped: {
                companyId,
                OR: idVariants,
            },
            fallback: {
                OR: idVariants,
            },
        };
    }
    static async getEmployeeById(companyId, id, caller, apiBase) {
        const lookup = EmployeeService.buildEmployeeLookupWhere(companyId, id);
        let emp = await prisma.employee.findFirst({
            where: lookup.scoped,
            include: {
                user: {
                    include: {
                        role: true,
                    },
                },
                salaryStructure: true,
                payTypeHistories: {
                    orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                    take: 12,
                },
                dailyWageRates: {
                    orderBy: { periodKey: 'desc' },
                    take: 6,
                },
                shiftRel: true,
                attendances: { take: 10, orderBy: { date: 'desc' } },
                leaveBalances: true,
                payslips: { take: 6, orderBy: { year: 'desc' } },
                loans: { orderBy: { createdAt: 'desc' } },
                assets: true,
                documents: { take: 10, orderBy: { createdAt: 'desc' } },
                lifecycleEvents: { orderBy: { effectiveDate: 'desc' }, take: 10 },
                faceEnrollment: {
                    select: {
                        id: true,
                        enrolledAt: true,
                        totalPunches: true,
                        lastPunchAt: true,
                        enrolledBy: true,
                        confidenceThreshold: true,
                    },
                },
            },
        });
        if (!emp) {
            emp = await prisma.employee.findFirst({
                where: lookup.fallback,
                include: {
                    user: {
                        include: {
                            role: true,
                        },
                    },
                    salaryStructure: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                        take: 12,
                    },
                    dailyWageRates: {
                        orderBy: { periodKey: 'desc' },
                        take: 6,
                    },
                    shiftRel: true,
                    attendances: { take: 10, orderBy: { date: 'desc' } },
                    leaveBalances: true,
                    payslips: { take: 6, orderBy: { year: 'desc' } },
                    loans: { orderBy: { createdAt: 'desc' } },
                    assets: true,
                    documents: { take: 10, orderBy: { createdAt: 'desc' } },
                    lifecycleEvents: { orderBy: { effectiveDate: 'desc' }, take: 10 },
                    faceEnrollment: {
                        select: {
                            id: true,
                            enrolledAt: true,
                            totalPunches: true,
                            lastPunchAt: true,
                            enrolledBy: true,
                            confidenceThreshold: true,
                        },
                    },
                },
            });
        }
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const isElevated = caller?.role === 'super_admin' || caller?.role === 'hr_manager' || caller?.role === 'admin';
        const isSelf = caller?.employeeId === emp.id;
        // Field-level masking: regular employees viewing a colleague should not see confidential financial or balance data
        const canViewFinancials = isElevated || isSelf;
        const defaultAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
        const base = (apiBase || '').replace(/\/$/, '') || '/api/v1';
        const hasFace = Boolean(emp.faceEnrollment);
        const photoEndpoint = `${base}/employees/${emp.id}/photo`;
        let profilePhoto = defaultAvatar;
        const facePhotoUrl = hasFace ? `${photoEndpoint}?source=face` : null;
        // RULE 1: Give priority to manual uploaded photo; if no manual uploaded photo, show face biometric photo
        if (emp.user.avatar && isManualPhoto(emp.user.avatar)) {
            const av = emp.user.avatar;
            if (av.startsWith('data:') || (!av.startsWith('http://') && !av.startsWith('https://') && av.length > 200)) {
                profilePhoto = `${photoEndpoint}?source=manual`;
            }
            else {
                profilePhoto = av;
            }
        }
        else if (hasFace) {
            profilePhoto = `${photoEndpoint}?source=face`;
        }
        else if (emp.user.avatar) {
            profilePhoto = emp.user.avatar;
        }
        const currentPeriodKey = getCurrentISTPeriodKey();
        const resolvedPayType = resolveEffectivePayTypeForMonth(emp, currentPeriodKey);
        const latestRate = emp.dailyWageRates?.[0] || null;
        return {
            id: emp.id,
            employee_code: emp.employeeCode,
            name: emp.user.name,
            email: emp.user.email,
            avatar: profilePhoto,
            facePhotoUrl,
            hasFaceLinked: hasFace,
            payType: resolvedPayType,
            payTypeSource: emp.payTypeSource || 'auto',
            lastWageRate: canViewFinancials && latestRate ? latestRate.ratePerDay : null,
            lastWagePeriodKey: canViewFinancials && latestRate ? latestRate.periodKey : null,
            payTypeHistories: canViewFinancials ? (emp.payTypeHistories || []) : [],
            faceEnrollment: emp.faceEnrollment ? {
                id: emp.faceEnrollment.id,
                facePhotoUrl: photoEndpoint,
                enrolledAt: emp.faceEnrollment.enrolledAt,
                totalPunches: emp.faceEnrollment.totalPunches,
                lastPunchAt: emp.faceEnrollment.lastPunchAt,
                enrolledBy: emp.faceEnrollment.enrolledBy,
                confidenceThreshold: emp.faceEnrollment.confidenceThreshold,
            } : null,
            department: emp.department,
            designation: emp.designation,
            branch: emp.branch,
            branchId: emp.branchId || null,
            weeklyOff: emp.weeklyOff || 'Sunday',
            workingSite: emp.workingSite || 'Office',
            workingSiteId: emp.workingSiteId,
            reporting_manager: emp.reportingManagerName || 'Executive Team',
            reportingManager: emp.reportingManagerName || 'Executive Team',
            reportingManagerName: emp.reportingManagerName || 'Executive Team',
            reportingManagerId: emp.reportingManagerId || null,
            reporting_manager_id: emp.reportingManagerId || null,
            joining_date: emp.joiningDate.toISOString().split('T')[0],
            phone: emp.phone || emp.user.phone || '+91 98765 43210',
            shift: emp.shift,
            shiftName: resolveEmployeeShift(emp.shiftRel, emp.shift).name,
            shiftTiming: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime && resolveEmployeeShift(emp.shiftRel, emp.shift).outTime
                ? `${resolveEmployeeShift(emp.shiftRel, emp.shift).inTime} - ${resolveEmployeeShift(emp.shiftRel, emp.shift).outTime}`
                : '09:30 AM - 06:30 PM',
            shiftIn: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime || '09:30 AM',
            shiftOut: resolveEmployeeShift(emp.shiftRel, emp.shift).outTime || '06:30 PM',
            shiftStart: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime || '09:30 AM',
            shiftEnd: resolveEmployeeShift(emp.shiftRel, emp.shift).outTime || '06:30 PM',
            shiftDetails: {
                name: resolveEmployeeShift(emp.shiftRel, emp.shift).name,
                inTime: resolveEmployeeShift(emp.shiftRel, emp.shift).inTime || '09:30 AM',
                outTime: resolveEmployeeShift(emp.shiftRel, emp.shift).outTime || '06:30 PM',
            },
            status: emp.status,
            confirmationStatus: emp.confirmationStatus,
            probationStatus: emp.confirmationStatus,
            probationStartDate: emp.probationStartDate?.toISOString().split('T')[0] || null,
            probationEndDate: emp.probationEndDate?.toISOString().split('T')[0] || null,
            probationMonths: emp.probationMonths,
            probationPeriodMonths: emp.probationMonths,
            confirmedAt: emp.confirmedAt?.toISOString() || null,
            allowMobilePunch: Boolean(emp.allowMobilePunch),
            role: emp.user.role.name,
            panNumber: emp.panNumber,
            aadharNumber: emp.aadharNumber,
            uanNumber: emp.uanNumber,
            esicNumber: emp.esicNumber,
            drivingLicense: emp.drivingLicense,
            passportNumber: emp.passportNumber,
            voterId: emp.voterId,
            kycStatus: emp.kycStatus,
            kycVerifiedAt: emp.kycVerifiedAt,
            kycVerifiedBy: emp.kycVerifiedBy,
            salaryStructure: canViewFinancials && emp.salaryStructure ? {
                ...emp.salaryStructure,
                monthlyCtc: emp.salaryStructure.grossSalary,
                yearlyCtc: emp.salaryStructure.grossSalary * 12,
                ctc: emp.salaryStructure.grossSalary * 12,
                accountNumber: isElevated || isSelf ? emp.salaryStructure.accountNumber : '••••••••' + (emp.salaryStructure.accountNumber?.slice(-4) || 'XXXX'),
            } : null,
            loans: canViewFinancials ? emp.loans : [],
            activeLoan: canViewFinancials ? (emp.loans.find((l) => l.status === 'active' && l.balanceAmount > 0) || null) : null,
            attendances: canViewFinancials ? emp.attendances : [],
            leaveBalances: canViewFinancials ? emp.leaveBalances : [],
            payslips: canViewFinancials ? emp.payslips : [],
            assets: emp.assets,
            documents: canViewFinancials ? emp.documents : [],
            lifecycleEvents: canViewFinancials ? emp.lifecycleEvents : [],
        };
    }
    static async updateEmployee(companyId, id, data, updaterId) {
        const lookup = EmployeeService.buildEmployeeLookupWhere(companyId, id);
        let emp = await prisma.employee.findFirst({
            where: lookup.scoped,
            include: {
                user: true,
                salaryStructure: true,
                payTypeHistories: {
                    orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                    take: 10,
                },
                payslips: {
                    where: { status: 'paid' },
                    orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
                    take: 10,
                },
            },
        });
        if (!emp) {
            emp = await prisma.employee.findFirst({
                where: lookup.fallback,
                include: {
                    user: true,
                    salaryStructure: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                        take: 10,
                    },
                    payslips: {
                        where: { status: 'paid' },
                        orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
                        take: 10,
                    },
                },
            });
        }
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        const policy = await CompanyPolicyService.getWorkerPolicy(emp.companyId);
        const currentPeriodKey = getCurrentISTPeriodKey();
        const paidPeriodKeys = new Set((emp.payslips || []).map((p) => SalaryStructureMonthService.normalizePeriod(p.periodKey || p.month, p.year).periodKey));
        const defaultEffectiveMonth = paidPeriodKeys.has(currentPeriodKey)
            ? getNextPeriodKey(currentPeriodKey)
            : currentPeriodKey;
        const requestedEffectiveMonth = data.effectiveFromMonth && /^\d{4}-\d{2}$/.test(String(data.effectiveFromMonth).trim())
            ? String(data.effectiveFromMonth).trim()
            : defaultEffectiveMonth;
        const prevPayType = resolveEffectivePayTypeForMonth(emp, currentPeriodKey);
        const prevPayTypeSource = emp.payTypeSource || 'auto';
        const nextDesignation = data.designation !== undefined && data.designation !== null
            ? String(data.designation).trim()
            : emp.designation;
        const designationChanged = data.designation !== undefined &&
            nextDesignation.toLowerCase() !== String(emp.designation || '').trim().toLowerCase();
        const nextMatchesWorker = doesDesignationMatchWorkerRoles(nextDesignation, policy.WORKER_JOB_ROLES);
        let nextPayType;
        let nextPayTypeSource;
        let payTypeHistoryReason = null;
        const incomingMonthlyCtc = Number(data.monthlyCtc ?? data.grossSalary ?? 0);
        if (data.payTypeOverride === 'monthly' || data.payTypeOverride === 'daily_wage') {
            const targetOv = data.payTypeOverride;
            const reason = String(data.payTypeChangeReason || data.changeReason || '').trim();
            if (!reason && (targetOv !== prevPayType || prevPayTypeSource !== 'manual')) {
                throw new Error('REASON_REQUIRED: A reason is required when manually overriding pay type.');
            }
            if (data.effectiveFromMonth && paidPeriodKeys.has(requestedEffectiveMonth)) {
                throw new Error(`PAID_PAYSLIPS_CONFLICT: Paid payslip exists for ${requestedEffectiveMonth}; select ${getNextPeriodKey(requestedEffectiveMonth)} or later.`);
            }
            if (targetOv === 'monthly' && prevPayType === 'daily_wage' && incomingMonthlyCtc <= 0) {
                throw new Error('CTC_REQUIRED: Monthly CTC is required when switching from daily_wage to monthly.');
            }
            nextPayType = targetOv;
            nextPayTypeSource = 'manual';
            payTypeHistoryReason = reason || `Manual pay-type override to ${targetOv}`;
        }
        else if (designationChanged && nextMatchesWorker && prevPayType !== 'daily_wage') {
            if (data.effectiveFromMonth && paidPeriodKeys.has(requestedEffectiveMonth)) {
                throw new Error(`PAID_PAYSLIPS_CONFLICT: Paid payslip exists for ${requestedEffectiveMonth}; select ${getNextPeriodKey(requestedEffectiveMonth)} or later.`);
            }
            nextPayType = 'daily_wage';
            nextPayTypeSource = 'auto';
            payTypeHistoryReason =
                String(data.payTypeChangeReason || data.changeReason || '').trim() ||
                    `Job role changed from "${emp.designation}" to "${nextDesignation}" (daily wage)`;
        }
        else if (designationChanged && !nextMatchesWorker && prevPayType === 'daily_wage') {
            if (incomingMonthlyCtc <= 0) {
                throw new Error('CTC_REQUIRED: Monthly CTC is required before saving when changing role away from Worker.');
            }
            if (data.effectiveFromMonth && paidPeriodKeys.has(requestedEffectiveMonth)) {
                throw new Error(`PAID_PAYSLIPS_CONFLICT: Paid payslip exists for ${requestedEffectiveMonth}; select ${getNextPeriodKey(requestedEffectiveMonth)} or later.`);
            }
            nextPayType = 'monthly';
            nextPayTypeSource = 'auto';
            payTypeHistoryReason =
                String(data.payTypeChangeReason || data.changeReason || '').trim() ||
                    `Job role changed from "${emp.designation}" to "${nextDesignation}" with monthly CTC ₹${incomingMonthlyCtc.toLocaleString('en-IN')}`;
        }
        let roleIdToUpdate = undefined;
        if (data.role) {
            const foundRole = await prisma.role.findFirst({
                where: {
                    OR: [
                        { name: data.role },
                        { displayName: data.role },
                    ],
                },
            });
            if (foundRole) {
                roleIdToUpdate = foundRole.id;
            }
        }
        if (data.name || data.phone || data.avatar || roleIdToUpdate) {
            await prisma.user.update({
                where: { id: emp.userId },
                data: {
                    name: data.name || undefined,
                    phone: data.phone || undefined,
                    avatar: data.avatar || undefined,
                    roleId: roleIdToUpdate || undefined,
                },
            });
            if (data.avatar) {
                await prisma.employeeMaster.upsert({
                    where: { employeeId: emp.id },
                    create: { companyId, employeeId: emp.id, avatar: data.avatar },
                    update: { avatar: data.avatar },
                });
            }
        }
        // Parse manager name from all accepted frontend property variations
        const newManager = data.reportingManager !== undefined
            ? data.reportingManager
            : data.reporting_manager !== undefined
                ? data.reporting_manager
                : data.reportingManagerName !== undefined
                    ? data.reportingManagerName
                    : undefined;
        let newManagerId = data.reportingManagerId !== undefined
            ? data.reportingManagerId
            : data.reporting_manager_id !== undefined
                ? data.reporting_manager_id
                : undefined;
        let resolvedManagerName = newManager;
        // Cross-resolve manager name and ID if one is supplied but the other is missing
        if (newManagerId && !resolvedManagerName) {
            const mgrEmp = await prisma.employee.findFirst({
                where: {
                    companyId,
                    OR: [{ id: newManagerId }, { employeeCode: newManagerId }],
                },
                include: { user: true },
            });
            if (mgrEmp?.user?.name) {
                resolvedManagerName = mgrEmp.user.name;
            }
        }
        else if (resolvedManagerName && !newManagerId) {
            const mgrEmp = await prisma.employee.findFirst({
                where: {
                    companyId,
                    user: { name: resolvedManagerName },
                },
            });
            if (mgrEmp) {
                newManagerId = mgrEmp.id;
            }
        }
        // Prevent self-reporting and cycles
        if (newManagerId && (newManagerId === emp.id || newManagerId === emp.employeeCode)) {
            throw new Error('An employee cannot be assigned as their own reporting manager.');
        }
        if (resolvedManagerName && emp.user?.name && resolvedManagerName.trim().toLowerCase() === emp.user.name.trim().toLowerCase()) {
            throw new Error('An employee cannot be assigned as their own reporting manager.');
        }
        if (newManagerId) {
            const targetManager = await prisma.employee.findFirst({
                where: { companyId, id: newManagerId },
                select: { id: true, reportingManagerId: true },
            });
            if (targetManager && targetManager.reportingManagerId === emp.id) {
                throw new Error('Circular reporting hierarchy is not allowed (target manager currently reports to this employee).');
            }
        }
        // Parse joining date safely
        let parsedJoiningDate = undefined;
        if (data.joiningDate) {
            const dt = new Date(data.joiningDate);
            if (!isNaN(dt.getTime())) {
                parsedJoiningDate = dt;
            }
        }
        // If workingSite or branch is provided, synchronize workingSite with system branches
        if (data.workingSite) {
            const siteStr = String(data.workingSite).trim();
            const matchedBranch = await prisma.branch.findFirst({
                where: {
                    companyId,
                    OR: [
                        { name: siteStr },
                        { code: siteStr },
                        { city: siteStr },
                    ],
                },
            });
            if (matchedBranch) {
                if (!data.branch)
                    data.branch = matchedBranch.name;
                if (data.branchId === undefined)
                    data.branchId = matchedBranch.id;
                if (!data.weeklyOff)
                    data.weeklyOff = matchedBranch.weeklyOff || 'Sunday';
            }
        }
        else if (data.branch) {
            data.workingSite = data.branch;
        }
        let resolvedShiftId = data.shiftId !== undefined ? data.shiftId : undefined;
        if (!resolvedShiftId && data.shift) {
            const allShifts = await prisma.shift.findMany({ where: { companyId: emp.companyId } });
            const matched = allShifts.find((s) => (s.code && new RegExp(`\\bshift[\\s\\-_:]*${s.code}\\b`, 'i').test(data.shift)) ||
                (s.name && data.shift.toLowerCase().includes(s.name.toLowerCase())));
            if (matched) {
                resolvedShiftId = matched.id;
            }
        }
        const updated = await prisma.employee.update({
            where: { id: emp.id },
            data: {
                department: data.department !== undefined ? (data.department ? data.department.trim() : undefined) : undefined,
                designation: data.designation !== undefined ? (data.designation ? data.designation.trim() : undefined) : undefined,
                ...(nextPayType !== undefined ? { payType: nextPayType } : {}),
                ...(nextPayTypeSource !== undefined ? { payTypeSource: nextPayTypeSource } : {}),
                branch: data.branch !== undefined ? (data.branch ? data.branch.trim() : undefined) : undefined,
                branchId: data.branchId !== undefined ? data.branchId : undefined,
                weeklyOff: data.weeklyOff !== undefined ? data.weeklyOff : undefined,
                shift: data.shift !== undefined ? (data.shift ? data.shift.trim() : undefined) : undefined,
                shiftId: resolvedShiftId,
                status: data.status !== undefined ? data.status : undefined,
                allowMobilePunch: data.allowMobilePunch !== undefined ? Boolean(data.allowMobilePunch) : undefined,
                reportingManagerName: resolvedManagerName !== undefined ? resolvedManagerName : undefined,
                reportingManagerId: newManagerId !== undefined ? newManagerId : undefined,
                workingSite: data.workingSite !== undefined ? data.workingSite : undefined,
                workingSiteId: data.workingSiteId !== undefined ? data.workingSiteId : undefined,
                joiningDate: parsedJoiningDate !== undefined ? parsedJoiningDate : undefined,
                panNumber: data.panNumber !== undefined ? data.panNumber : undefined,
                aadharNumber: data.aadharNumber !== undefined ? data.aadharNumber : undefined,
                uanNumber: data.uanNumber !== undefined ? data.uanNumber : undefined,
                esicNumber: data.esicNumber !== undefined ? data.esicNumber : undefined,
                drivingLicense: data.drivingLicense !== undefined ? data.drivingLicense : undefined,
                passportNumber: data.passportNumber !== undefined ? data.passportNumber : undefined,
                voterId: data.voterId !== undefined ? data.voterId : undefined,
                kycStatus: data.kycStatus !== undefined ? data.kycStatus : undefined,
                kycVerifiedAt: data.kycStatus === 'verified' ? new Date() : (data.kycVerifiedAt !== undefined ? data.kycVerifiedAt : undefined),
                kycVerifiedBy: data.kycVerifiedBy !== undefined ? data.kycVerifiedBy : undefined,
            },
            include: {
                user: {
                    include: {
                        role: true,
                    },
                },
                master: true,
            },
        });
        if (data.employmentCategory || data.employmentType || data.grade || data.workMode || data.workingSite) {
            await prisma.employeeMaster.upsert({
                where: { employeeId: emp.id },
                create: {
                    companyId,
                    employeeId: emp.id,
                    employmentCategory: data.employmentCategory || data.employmentType || 'Full-Time Permanent',
                    employmentType: data.employmentType || data.employmentCategory || 'Permanent',
                    grade: data.grade || undefined,
                    workMode: data.workMode || data.workingSite || undefined,
                },
                update: {
                    employmentCategory: data.employmentCategory || data.employmentType || undefined,
                    employmentType: data.employmentType || data.employmentCategory || undefined,
                    grade: data.grade || undefined,
                    workMode: data.workMode || data.workingSite || undefined,
                },
            });
        }
        // Detect structural changes and log an immutable lifecycle event
        const changes = {};
        if (data.department && data.department !== emp.department) {
            changes.department = { from: emp.department, to: data.department };
        }
        if (data.designation && data.designation !== emp.designation) {
            changes.designation = { from: emp.designation, to: data.designation };
        }
        if (data.branch && data.branch !== emp.branch) {
            changes.branch = { from: emp.branch, to: data.branch };
        }
        if (data.status && data.status !== emp.status) {
            changes.status = { from: emp.status, to: data.status };
        }
        if (resolvedManagerName && resolvedManagerName !== emp.reportingManagerName) {
            changes.reportingManager = { from: emp.reportingManagerName || 'None', to: resolvedManagerName };
        }
        if (data.shift && data.shift !== emp.shift) {
            changes.shift = { from: emp.shift, to: data.shift };
        }
        if (Object.keys(changes).length > 0) {
            const eventType = changes.status
                ? changes.status.to === 'terminated' ? 'exit_clearance' : 'status_change'
                : changes.designation ? 'promotion'
                    : changes.reportingManager ? 'manager_change'
                        : changes.shift ? 'shift_change' : 'transfer';
            await prisma.employeeLifecycleEvent.create({
                data: {
                    companyId,
                    employeeId: emp.id,
                    eventType,
                    previousValue: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.from])),
                    newValue: Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.to])),
                    reason: data.changeReason || 'Official administrative update',
                    approvedById: updaterId || null,
                },
            });
        }
        if (nextPayType !== undefined) {
            await prisma.employeePayTypeHistory.create({
                data: {
                    companyId: emp.companyId,
                    employeeId: emp.id,
                    payType: nextPayType,
                    payTypeSource: nextPayTypeSource || 'auto',
                    effectiveFromMonth: requestedEffectiveMonth,
                    changedById: updaterId || null,
                    reason: payTypeHistoryReason,
                },
            }).catch(() => { });
            if (nextPayType === 'monthly' && incomingMonthlyCtc > 0) {
                const calc = calculateCtcStructure({ monthlyCtc: incomingMonthlyCtc });
                await prisma.salaryStructure.upsert({
                    where: { employeeId: emp.id },
                    create: {
                        companyId: emp.companyId,
                        employeeId: emp.id,
                        ctc: calc.yearlyCtc,
                        grossSalary: calc.grossSalary,
                        basicSalary: calc.basicDa,
                        hra: calc.hra,
                        conveyance: 0,
                        specialAllowance: 0,
                        pfApplicable: true,
                        pfType: calc.basicDa >= 25000 ? 'amount' : 'percentage',
                        pfValue: calc.pfEmployee,
                        employerPfApplicable: true,
                        employerPfType: calc.basicDa >= 25000 ? 'amount' : 'percentage',
                        employerPfValue: calc.pfEmployer,
                        ptApplicable: true,
                        ptAmount: calc.pt,
                        diwaliBonusApplicable: true,
                        diwaliBonusType: 'percentage',
                        diwaliBonusValue: 8.33,
                        diwaliBonusMonthlyDeduction: calc.bonusMonthly,
                    },
                    update: {
                        ctc: calc.yearlyCtc,
                        grossSalary: calc.grossSalary,
                        basicSalary: calc.basicDa,
                        hra: calc.hra,
                        conveyance: 0,
                        specialAllowance: 0,
                        pfApplicable: true,
                        pfType: calc.basicDa >= 25000 ? 'amount' : 'percentage',
                        pfValue: calc.pfEmployee,
                        employerPfApplicable: true,
                        employerPfType: calc.basicDa >= 25000 ? 'amount' : 'percentage',
                        employerPfValue: calc.pfEmployer,
                        ptApplicable: true,
                        ptAmount: calc.pt,
                        diwaliBonusApplicable: true,
                        diwaliBonusMonthlyDeduction: calc.bonusMonthly,
                    },
                });
                await prisma.salaryStructureMonth.upsert({
                    where: { employeeId_periodKey: { employeeId: emp.id, periodKey: requestedEffectiveMonth } },
                    create: {
                        companyId: emp.companyId,
                        employeeId: emp.id,
                        periodKey: requestedEffectiveMonth,
                        monthlyCtc: calc.monthlyCtc,
                        yearlyCtc: calc.yearlyCtc,
                        basicDa: calc.basicDa,
                        hra: calc.hra,
                        grossSalary: calc.grossSalary,
                        pfEmployee: calc.pfEmployee,
                        pfEmployer: calc.pfEmployer,
                        pt: calc.pt,
                        bonusAnnual: calc.bonusAnnual,
                        bonusMonthly: calc.bonusMonthly,
                        employerContribution: calc.employerContribution,
                        totalDeductions: calc.totalDeductions,
                        netSalary: calc.netSalary,
                        source: 'revision',
                        reason: payTypeHistoryReason || 'Role switched from Worker to Monthly',
                        createdById: updaterId || null,
                    },
                    update: {
                        monthlyCtc: calc.monthlyCtc,
                        yearlyCtc: calc.yearlyCtc,
                        basicDa: calc.basicDa,
                        hra: calc.hra,
                        grossSalary: calc.grossSalary,
                        pfEmployee: calc.pfEmployee,
                        pfEmployer: calc.pfEmployer,
                        pt: calc.pt,
                        bonusAnnual: calc.bonusAnnual,
                        bonusMonthly: calc.bonusMonthly,
                        employerContribution: calc.employerContribution,
                        totalDeductions: calc.totalDeductions,
                        netSalary: calc.netSalary,
                        source: 'revision',
                        reason: payTypeHistoryReason || 'Role switched from Worker to Monthly',
                    },
                }).catch(() => { });
            }
            await AuditService.record({
                companyId: emp.companyId,
                actor: updaterId ? { id: updaterId } : undefined,
                event: 'employee.pay_type_changed',
                category: 'payroll',
                action: 'pay_type_switch',
                targetType: 'employee',
                targetId: emp.id,
                targetName: `${updated.user.name} (${updated.employeeCode})`,
                summary: `Pay type switched (${prevPayType} -> ${nextPayType}) effective ${requestedEffectiveMonth}`,
                previousState: { payType: prevPayType, payTypeSource: prevPayTypeSource, designation: emp.designation },
                newState: { payType: nextPayType, payTypeSource: nextPayTypeSource, designation: updated.designation, effectiveFromMonth: requestedEffectiveMonth },
                result: 'success',
                source: 'ui',
            }).catch(() => { });
        }
        await AuditService.record({
            companyId,
            actor: updaterId ? { id: updaterId } : undefined,
            event: 'EMPLOYEE_UPDATED',
            category: 'employee',
            action: 'update',
            targetType: 'employee',
            targetId: emp.id,
            targetName: `${updated.user.name} (${updated.employeeCode})`,
            summary: `Updated employee profile for ${updated.user.name} (${updated.employeeCode})`,
            previousState: {
                name: emp.user?.name,
                email: emp.user?.email,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                status: emp.status,
                shift: emp.shift,
                shiftId: emp.shiftId || null,
                allowMobilePunch: Boolean(emp.allowMobilePunch),
            },
            newState: {
                name: updated.user?.name,
                email: updated.user?.email,
                department: updated.department,
                designation: updated.designation,
                branch: updated.branch,
                status: updated.status,
                shift: updated.shift,
                allowMobilePunch: Boolean(updated.allowMobilePunch),
            },
            result: 'success',
            source: 'ui',
        }).catch(() => { });
        if (parsedJoiningDate !== undefined) {
            NotificationService.invalidateCelebrationCache(companyId);
            NotificationService.runDailyCelebrationNotifications(companyId, true).catch(() => { });
        }
        return {
            ...updated,
            employee_code: updated.employeeCode,
            name: updated.user.name,
            email: updated.user.email,
            avatar: sanitizeAvatarUrl(updated.user.avatar, updated.id),
            role: updated.user.role.name,
            allowMobilePunch: Boolean(updated.allowMobilePunch),
            reporting_manager: updated.reportingManagerName || 'Executive Team',
            reportingManager: updated.reportingManagerName || 'Executive Team',
            reportingManagerName: updated.reportingManagerName || 'Executive Team',
            reportingManagerId: updated.reportingManagerId || null,
            reporting_manager_id: updated.reportingManagerId || null,
        };
    }
    static async deleteEmployee(companyId, id, updaterId) {
        const emp = await prisma.employee.findFirst({
            where: { id, companyId },
            include: { user: true },
        });
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        const updated = await prisma.employee.update({
            where: { id },
            data: { status: 'terminated' },
        });
        if (emp.userId) {
            await prisma.user.update({
                where: { id: emp.userId },
                data: { status: 'suspended' },
            });
        }
        await prisma.employeeLifecycleEvent.create({
            data: {
                companyId,
                employeeId: id,
                eventType: 'exit_clearance',
                previousValue: { status: emp.status, userStatus: emp.user?.status || 'active' },
                newValue: { status: 'terminated', userStatus: 'suspended' },
                reason: 'Employee deactivation / offboarding clearance',
                approvedById: updaterId || null,
            },
        });
        await AuditService.record({
            companyId,
            actor: updaterId ? { id: updaterId } : undefined,
            event: 'EMPLOYEE_DEACTIVATED',
            category: 'employee',
            action: 'status_change',
            targetType: 'employee',
            targetId: emp.id,
            targetName: `${emp.user?.name} (${emp.employeeCode})`,
            summary: `Deactivated/Terminated employee ${emp.user?.name} (${emp.employeeCode})`,
            previousState: { status: emp.status },
            newState: { status: 'terminated' },
            result: 'success',
            source: 'ui',
        }).catch(() => { });
        return updated;
    }
    static async exitEmployee(companyId, id, data) {
        const emp = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id }, { employeeCode: id }],
            },
            include: { user: true },
        });
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        const targetStatus = data.exitType === 'termination' ? 'terminated' : 'resigned';
        const effectiveDate = data.lastWorkingDate ? new Date(data.lastWorkingDate) : new Date();
        // 1. Update Employee status (resigned or terminated)
        const updated = await prisma.employee.update({
            where: { id: emp.id },
            data: {
                status: targetStatus,
            },
            include: {
                user: {
                    include: { role: true },
                },
            },
        });
        // 2. Suspend/Deactivate associated User account so they cannot log in to web or mobile app
        if (emp.userId) {
            await prisma.user.update({
                where: { id: emp.userId },
                data: {
                    status: 'suspended',
                },
            });
        }
        // 3. Record official audit lifecycle event
        await prisma.employeeLifecycleEvent.create({
            data: {
                companyId,
                employeeId: emp.id,
                eventType: data.exitType === 'resignation' ? 'resignation' : 'exit_clearance',
                previousValue: {
                    status: emp.status,
                    userStatus: emp.user?.status || 'active',
                },
                newValue: {
                    status: targetStatus,
                    userStatus: 'suspended',
                    exitType: data.exitType,
                    remarks: data.remarks,
                    noticePeriod: data.noticePeriod || 'Immediate / Waived',
                    lastWorkingDate: data.lastWorkingDate || new Date().toISOString().split('T')[0],
                    exitedBy: data.updaterName || 'HR Administration',
                    exitedAt: new Date().toISOString(),
                },
                effectiveDate,
                reason: `${data.exitType.toUpperCase()}: ${data.remarks} (Notice: ${data.noticePeriod || 'N/A'})`,
                approvedById: data.updaterId || null,
            },
        });
        // 4. Update EmployeeMaster notes if available
        await prisma.employeeMaster.updateMany({
            where: { employeeId: emp.id, companyId },
            data: {
                notes: `[EXIT - ${data.exitType.toUpperCase()} on ${new Date().toISOString().split('T')[0]}]: ${data.remarks} (Notice: ${data.noticePeriod || 'N/A'})`,
            },
        }).catch(() => { });
        return {
            id: updated.id,
            employeeCode: updated.employeeCode,
            name: updated.user.name,
            status: targetStatus,
            userStatus: 'suspended',
            exitType: data.exitType,
            remarks: data.remarks,
            noticePeriod: data.noticePeriod,
            lastWorkingDate: data.lastWorkingDate,
        };
    }
    static async updateCompensation(companyId, id, data, updaterId) {
        const lookup = EmployeeService.buildEmployeeLookupWhere(companyId, id);
        let emp = await prisma.employee.findFirst({
            where: lookup.scoped,
            include: { salaryStructure: true },
        });
        if (!emp) {
            emp = await prisma.employee.findFirst({
                where: lookup.fallback,
                include: { salaryStructure: true },
            });
        }
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        if (emp.payType === 'daily_wage' && (data.grossSalary !== undefined || data.monthlyCtc !== undefined || data.ctc !== undefined)) {
            throw new Error('WORKER_NO_CTC_STRUCTURE: Daily-wage workers do not use a monthly CTC structure. Manage daily wages in Salary Processing.');
        }
        const existing = emp.salaryStructure;
        const gross = data.grossSalary !== undefined ? data.grossSalary : (existing?.grossSalary ?? 45000);
        const basic = data.basicSalary !== undefined ? data.basicSalary : (existing?.basicSalary ?? Math.round(gross * 0.6));
        const hra = data.hra !== undefined ? data.hra : (existing?.hra ?? Math.round(gross * 0.4));
        const conveyance = data.conveyance !== undefined ? data.conveyance : (existing?.conveyance ?? 0);
        const advBonus = data.advanceBonusApplicable !== undefined
            ? (data.advanceBonusApplicable ? (data.advanceBonusAmount || 0) : 0)
            : (existing?.advanceBonusApplicable ? (existing?.advanceBonusAmount || 0) : 0);
        let special = data.specialAllowance !== undefined ? data.specialAllowance : (existing?.specialAllowance ?? 0);
        if (basic + hra + conveyance + advBonus + special > gross) {
            special = Math.max(0, gross - (basic + hra + conveyance + advBonus));
        }
        // Calculate monthly Employer PF contribution
        const empPfApp = data.employerPfApplicable !== undefined ? data.employerPfApplicable : (existing?.employerPfApplicable ?? true);
        const empPfType = data.employerPfType || existing?.employerPfType || (basic >= 25000 ? 'amount' : 'percentage');
        const empPfVal = data.employerPfValue !== undefined ? data.employerPfValue : (existing?.employerPfValue ?? (basic >= 25000 ? 3250 : 13));
        let employerPfMonthly = 0;
        if (empPfApp !== false) {
            if (empPfType === 'amount') {
                employerPfMonthly = Math.round(empPfVal || 0);
            }
            else if (basic >= 25000) {
                employerPfMonthly = 3250;
            }
            else {
                const empPfRate = (empPfVal || 13) / 100;
                employerPfMonthly = Math.round(basic * empPfRate);
            }
        }
        // Cost To Company (Annual): Monthly CTC = Monthly Gross Salary; Annual CTC = Monthly Gross * 12
        const ctc = gross * 12;
        // Calculate monthly Diwali bonus deduction
        const diwaliApp = data.diwaliBonusApplicable !== undefined ? data.diwaliBonusApplicable : (existing?.diwaliBonusApplicable ?? true);
        const diwaliType = data.diwaliBonusType || existing?.diwaliBonusType || 'percentage';
        const diwaliVal = data.diwaliBonusValue !== undefined ? data.diwaliBonusValue : (existing?.diwaliBonusValue ?? 8.33);
        let diwaliMonthly = 0;
        if (diwaliApp !== false) {
            if (diwaliType === 'amount') {
                diwaliMonthly = Math.round(diwaliVal || 0);
            }
            else {
                const rate = (diwaliVal || 8.33) / 100;
                diwaliMonthly = Math.round(basic * rate);
            }
        }
        const structure = await prisma.salaryStructure.upsert({
            where: { employeeId: emp.id },
            create: {
                companyId,
                employeeId: emp.id,
                grossSalary: gross,
                basicSalary: basic,
                hra,
                conveyance,
                specialAllowance: special,
                ctc,
                pfApplicable: data.pfApplicable ?? true,
                pfType: data.pfType || (basic >= 25000 ? 'amount' : 'percentage'),
                pfValue: data.pfValue ?? (basic >= 25000 ? 3000 : 12),
                employerPfApplicable: empPfApp,
                employerPfType: empPfType,
                employerPfValue: empPfVal,
                esicApplicable: data.esicApplicable !== undefined
                    ? Boolean(data.esicApplicable)
                    : (existing?.esicApplicable !== undefined ? Boolean(existing.esicApplicable) : false),
                esicType: data.esicType || existing?.esicType || 'percentage',
                esicValue: data.esicValue !== undefined ? data.esicValue : (existing?.esicValue ?? 0.75),
                employerEsicApplicable: (data.esicApplicable === false)
                    ? false
                    : (data.employerEsicApplicable !== undefined
                        ? Boolean(data.employerEsicApplicable)
                        : (existing?.employerEsicApplicable ?? false)),
                employerEsicType: data.employerEsicType || existing?.employerEsicType || 'percentage',
                employerEsicValue: data.employerEsicValue !== undefined ? data.employerEsicValue : (existing?.employerEsicValue ?? 3.25),
                advanceBonusApplicable: data.advanceBonusApplicable ?? false,
                advanceBonusAmount: data.advanceBonusAmount ?? 0,
                ptApplicable: data.ptApplicable ?? true,
                ptAmount: data.ptAmount ?? 200,
                gratuityApplicable: data.gratuityApplicable ?? false,
                gratuityType: data.gratuityType || 'percentage',
                gratuityValue: data.gratuityValue ?? 4.81,
                diwaliBonusApplicable: diwaliApp,
                diwaliBonusType: diwaliType,
                diwaliBonusValue: diwaliVal,
                diwaliBonusMonthlyDeduction: diwaliMonthly,
                tdsMonthly: data.tdsMonthly || 0,
                otherDeductions: data.otherDeductions || 0,
                otherDeductionsRemarks: data.otherDeductionsRemarks || null,
                bankName: data.bankName || emp.salaryStructure?.bankName || null,
                accountNumber: data.accountNumber || emp.salaryStructure?.accountNumber || null,
                ifscCode: data.ifscCode || emp.salaryStructure?.ifscCode || null,
            },
            update: {
                ...(data.grossSalary !== undefined ? { grossSalary: gross } : {}),
                ...(data.basicSalary !== undefined ? { basicSalary: basic } : {}),
                ...(data.hra !== undefined ? { hra } : {}),
                ...(data.conveyance !== undefined ? { conveyance } : {}),
                ...(data.specialAllowance !== undefined ? { specialAllowance: special } : {}),
                ...(data.ctc !== undefined || data.monthlyCtc !== undefined || data.grossSalary !== undefined ? { ctc } : {}),
                ...(data.pfApplicable !== undefined ? { pfApplicable: data.pfApplicable } : {}),
                ...(data.pfType !== undefined ? { pfType: data.pfType } : {}),
                ...(data.pfValue !== undefined ? { pfValue: data.pfValue } : {}),
                ...(data.employerPfApplicable !== undefined ? { employerPfApplicable: data.employerPfApplicable } : {}),
                ...(data.employerPfType !== undefined ? { employerPfType: data.employerPfType } : {}),
                ...(data.employerPfValue !== undefined ? { employerPfValue: data.employerPfValue } : {}),
                ...(data.esicApplicable !== undefined ? { esicApplicable: Boolean(data.esicApplicable) } : {}),
                ...(data.esicType !== undefined ? { esicType: data.esicType } : {}),
                ...(data.esicValue !== undefined ? { esicValue: data.esicValue } : {}),
                ...(data.esicApplicable === false
                    ? { employerEsicApplicable: false }
                    : (data.employerEsicApplicable !== undefined ? { employerEsicApplicable: Boolean(data.employerEsicApplicable) } : {})),
                ...(data.employerEsicType !== undefined ? { employerEsicType: data.employerEsicType } : {}),
                ...(data.employerEsicValue !== undefined ? { employerEsicValue: data.employerEsicValue } : {}),
                ...(data.advanceBonusApplicable !== undefined ? { advanceBonusApplicable: data.advanceBonusApplicable } : {}),
                ...(data.advanceBonusAmount !== undefined ? { advanceBonusAmount: data.advanceBonusAmount } : {}),
                ...(data.ptApplicable !== undefined ? { ptApplicable: data.ptApplicable } : {}),
                ...(data.ptAmount !== undefined ? { ptAmount: data.ptAmount } : {}),
                ...(data.gratuityApplicable !== undefined ? { gratuityApplicable: data.gratuityApplicable } : {}),
                ...(data.gratuityType !== undefined ? { gratuityType: data.gratuityType } : {}),
                ...(data.gratuityValue !== undefined ? { gratuityValue: data.gratuityValue } : {}),
                ...(data.diwaliBonusApplicable !== undefined ? { diwaliBonusApplicable: data.diwaliBonusApplicable } : {}),
                ...(data.diwaliBonusType !== undefined ? { diwaliBonusType: data.diwaliBonusType } : {}),
                ...(data.diwaliBonusValue !== undefined ? { diwaliBonusValue: data.diwaliBonusValue } : {}),
                ...(data.diwaliBonusApplicable !== undefined || data.diwaliBonusValue !== undefined || data.basicSalary !== undefined ? { diwaliBonusMonthlyDeduction: diwaliMonthly } : {}),
                ...(data.tdsMonthly !== undefined ? { tdsMonthly: data.tdsMonthly } : {}),
                ...(data.otherDeductions !== undefined ? { otherDeductions: data.otherDeductions } : {}),
                ...(data.otherDeductionsRemarks !== undefined ? { otherDeductionsRemarks: data.otherDeductionsRemarks } : {}),
                ...(data.bankName !== undefined ? { bankName: data.bankName } : {}),
                ...(data.accountNumber !== undefined ? { accountNumber: data.accountNumber } : {}),
                ...(data.ifscCode !== undefined ? { ifscCode: data.ifscCode } : {}),
            },
        });
        // Update active loan monthly deduction if provided
        if (data.loanMonthlyEmi !== undefined) {
            const activeLoan = await prisma.loan.findFirst({
                where: { companyId, employeeId: emp.id, status: 'active', balanceAmount: { gt: 0 } },
            });
            if (activeLoan) {
                await prisma.loan.update({
                    where: { id: activeLoan.id },
                    data: { monthlyEmi: data.loanMonthlyEmi },
                });
            }
        }
        // Parse effective month/cycle for forward propagation (e.g. "October 2026" or "2026-10")
        const effectiveInput = data.effectiveMonth || new Date().toISOString().slice(0, 7);
        const normalized = SalaryStructureMonthService.normalizePeriod(effectiveInput);
        const { periodKey, monthName, year, monthIdx } = normalized;
        const monthStart = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
        const prevEffectiveTo = new Date(Date.UTC(year, monthIdx, 0, 23, 59, 59, 999));
        const employeePfCut = (structure.pfApplicable !== false)
            ? (structure.pfType === 'amount' ? Math.round(structure.pfValue || 0) : (basic >= 25000 ? 3000 : Math.round(basic * ((structure.pfValue || 12) / 100))))
            : 0;
        const employeePtCut = structure.ptApplicable ? (structure.ptAmount || 200) : 0;
        let slipEsicCut = 0;
        if (structure.esicApplicable) {
            if (structure.esicType === 'amount') {
                slipEsicCut = Math.round(structure.esicValue || 0);
            }
            else {
                slipEsicCut = Math.round(basic * ((structure.esicValue || 0.75) / 100));
            }
        }
        let employerEsicMonthly = 0;
        if (structure.esicApplicable && structure.employerEsicApplicable) {
            if (structure.employerEsicType === 'amount') {
                employerEsicMonthly = Math.round(structure.employerEsicValue || 0);
            }
            else {
                employerEsicMonthly = Math.round(basic * ((structure.employerEsicValue || 3.25) / 100));
            }
        }
        const totalDedsNoLop = employeePfCut + employerPfMonthly + slipEsicCut + employerEsicMonthly + employeePtCut + diwaliMonthly + (data.tdsMonthly || 0) + (data.otherDeductions || 0);
        const netSalNoLop = Math.max(0, gross - totalDedsNoLop);
        // 1. Forward propagation via SalaryRevision:
        // Close any previous active revisions that started prior to this monthStart
        try {
            await prisma.salaryRevision.updateMany({
                where: {
                    employeeId: emp.id,
                    status: 'active',
                    OR: [
                        { effectiveFrom: null },
                        { effectiveFrom: { lte: prevEffectiveTo } },
                    ],
                },
                data: {
                    effectiveTo: prevEffectiveTo,
                    status: 'closed',
                },
            });
            // Close/supersede any revisions starting on or after this monthStart
            await prisma.salaryRevision.updateMany({
                where: {
                    employeeId: emp.id,
                    status: 'active',
                    effectiveFrom: { gte: monthStart },
                },
                data: {
                    status: 'closed',
                },
            });
            // Create new active SalaryRevision effective from monthStart forward (effectiveTo: null)
            await prisma.salaryRevision.create({
                data: {
                    companyId,
                    employeeId: emp.id,
                    ctc: gross,
                    basicSalary: basic,
                    hra,
                    otherAllowance: special,
                    pfEmployee: employeePfCut,
                    pfEmployer: employerPfMonthly,
                    pt: employeePtCut,
                    bonus: diwaliMonthly,
                    effectiveFrom: monthStart,
                    effectiveTo: null,
                    status: 'active',
                    remarks: `Salary revised to ₹${gross.toLocaleString('en-IN')} effective from ${monthName} ${year} (forward-propagated to subsequent cycles)`,
                },
            });
        }
        catch (revErr) {
            console.warn('Could not record salary revision history for forward propagation:', revErr);
        }
        // 2. Upsert SalaryStructureMonth for this period and forward-update subsequent month records
        try {
            await prisma.salaryStructureMonth.upsert({
                where: {
                    employeeId_periodKey: {
                        employeeId: emp.id,
                        periodKey,
                    },
                },
                create: {
                    companyId,
                    employeeId: emp.id,
                    periodKey,
                    monthlyCtc: gross,
                    yearlyCtc: gross * 12,
                    grossSalary: gross,
                    basicDa: basic,
                    hra,
                    pfEmployee: employeePfCut,
                    pfEmployer: employerPfMonthly,
                    pt: employeePtCut,
                    bonusMonthly: diwaliMonthly,
                    bonusAnnual: diwaliMonthly * 12,
                    employerEsic: employerEsicMonthly,
                    employeeEsic: slipEsicCut,
                    totalDeductions: totalDedsNoLop,
                    netSalary: netSalNoLop,
                    source: 'revision',
                    reason: `Salary revised effective ${monthName} ${year}`,
                    createdById: updaterId || null,
                },
                update: {
                    monthlyCtc: gross,
                    yearlyCtc: gross * 12,
                    grossSalary: gross,
                    basicDa: basic,
                    hra,
                    pfEmployee: employeePfCut,
                    pfEmployer: employerPfMonthly,
                    pt: employeePtCut,
                    bonusMonthly: diwaliMonthly,
                    bonusAnnual: diwaliMonthly * 12,
                    employerEsic: employerEsicMonthly,
                    employeeEsic: slipEsicCut,
                    totalDeductions: totalDedsNoLop,
                    netSalary: netSalNoLop,
                    source: 'revision',
                    reason: `Salary revised effective ${monthName} ${year}`,
                    createdById: updaterId || null,
                },
            });
            // Forward-update future months in salary_structure_months if already present
            await prisma.salaryStructureMonth.updateMany({
                where: {
                    employeeId: emp.id,
                    periodKey: { gt: periodKey },
                    source: { in: ['revision', 'base'] },
                },
                data: {
                    monthlyCtc: gross,
                    yearlyCtc: gross * 12,
                    grossSalary: gross,
                    basicDa: basic,
                    hra,
                    pfEmployee: employeePfCut,
                    pfEmployer: employerPfMonthly,
                    pt: employeePtCut,
                    bonusMonthly: diwaliMonthly,
                    bonusAnnual: diwaliMonthly * 12,
                    employerEsic: employerEsicMonthly,
                    employeeEsic: slipEsicCut,
                    totalDeductions: totalDedsNoLop,
                    netSalary: netSalNoLop,
                },
            });
        }
        catch (monthStructErr) {
            console.warn('Could not upsert salaryStructureMonth:', monthStructErr);
        }
        // 3. Synchronize existing payslips for this employee from target month forward
        try {
            const targetSlips = await prisma.payslip.findMany({
                where: {
                    companyId,
                    employeeId: emp.id,
                    year: { gte: year },
                },
            });
            for (const activeSlip of targetSlips) {
                // If slip is before the effective month in the same year, skip it
                const slipNorm = SalaryStructureMonthService.normalizePeriod(activeSlip.periodKey || activeSlip.month, activeSlip.year);
                if (slipNorm.year < year || (slipNorm.year === year && slipNorm.monthIdx < monthIdx)) {
                    continue;
                }
                const workingDays = activeSlip.workingDays || 30;
                const unpaidDays = activeSlip.unpaidDays || 0;
                const perDayWage = gross / workingDays;
                const lopDeduction = Math.round(unpaidDays * perDayWage);
                const slipPf = employeePfCut;
                const slipEsic = slipEsicCut;
                const slipPt = employeePtCut;
                const slipDiwali = diwaliMonthly;
                const slipTds = data.tdsMonthly !== undefined ? data.tdsMonthly : (activeSlip.tds || 0);
                const slipOther = data.otherDeductions !== undefined ? data.otherDeductions : (structure.otherDeductions || 0);
                const slipLoan = activeSlip.loanEmi || 0;
                const fixedDeds = slipPf + employerPfMonthly + slipEsic + employerEsicMonthly + slipPt + slipDiwali + slipTds + slipOther + slipLoan;
                const totalDeds = fixedDeds + lopDeduction;
                const netSal = Math.max(0, gross - totalDeds);
                await prisma.payslip.update({
                    where: { id: activeSlip.id },
                    data: {
                        grossSalary: gross,
                        basicSalary: basic,
                        hra,
                        conveyance,
                        advanceBonus: advBonus,
                        specialAllowance: special,
                        totalEarnings: gross,
                        pf: slipPf,
                        employerPf: employerPfMonthly,
                        esic: slipEsic,
                        employerEsic: employerEsicMonthly,
                        pt: slipPt,
                        diwaliBonusDeduction: slipDiwali,
                        tds: slipTds,
                        lopDeduction,
                        totalDeductions: totalDeds,
                        netSalary: netSal,
                        monthlyCtc: gross,
                    },
                });
            }
        }
        catch (slipSyncErr) {
            console.warn('Could not sync existing cycle payslips with new compensation:', slipSyncErr);
        }
        // Record lifecycle event
        await prisma.employeeLifecycleEvent.create({
            data: {
                companyId,
                employeeId: emp.id,
                eventType: 'salary_revision',
                reason: `Gross revised to ₹${gross.toLocaleString()}. PF: ${empPfApp ? (empPfType === 'amount' ? `₹${empPfVal}/mo` : `${empPfVal}%`) : 'Exempt'}. PT: ₹${data.ptAmount ?? 200}. Gratuity: ${data.gratuityApplicable ? (data.gratuityType === 'amount' ? `₹${data.gratuityValue}/mo` : `${data.gratuityValue}%`) : 'Exempt'}.`,
                effectiveDate: new Date(),
                approvedById: updaterId || null,
            },
        }).catch(() => { });
        return {
            ...structure,
            monthlyCtc: structure.grossSalary,
            yearlyCtc: structure.grossSalary * 12,
            ctc: structure.grossSalary * 12,
        };
    }
    static async updateWorkingSite(companyId, id, workingSite, workingSiteId, updaterId) {
        const lookup = EmployeeService.buildEmployeeLookupWhere(companyId, id);
        let emp = await prisma.employee.findFirst({
            where: lookup.scoped,
        });
        if (!emp) {
            emp = await prisma.employee.findFirst({
                where: lookup.fallback,
            });
        }
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const trimmedSite = workingSite.trim();
        let targetSiteId = workingSiteId;
        if (!targetSiteId && trimmedSite) {
            const site = await WorkingSiteService.createWorkingSite(companyId, { name: trimmedSite });
            targetSiteId = site.id;
        }
        const updated = await prisma.employee.update({
            where: { id: emp.id },
            data: {
                workingSite: trimmedSite,
                workingSiteId: targetSiteId,
            },
        });
        // Record lifecycle event
        await prisma.employeeLifecycleEvent.create({
            data: {
                companyId,
                employeeId: emp.id,
                eventType: 'transfer',
                reason: `Assigned to working site: ${trimmedSite}`,
                effectiveDate: new Date(),
                approvedById: updaterId || null,
            },
        }).catch(() => { });
        return updated;
    }
    static async resetPassword(companyId, id, payload, updaterId, meta) {
        const lookup = EmployeeService.buildEmployeeLookupWhere(companyId, id);
        let emp = await prisma.employee.findFirst({
            where: lookup.scoped,
            include: { user: { include: { role: true } } },
        });
        if (!emp) {
            emp = await prisma.employee.findFirst({
                where: lookup.fallback,
                include: { user: { include: { role: true } } },
            });
        }
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        const newPassword = payload.newPassword && payload.newPassword.trim().length >= 6
            ? payload.newPassword.trim()
            : 'Employee@2026';
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await prisma.user.update({
            where: { id: emp.userId },
            data: { password: hashedPassword },
        });
        await AuditService.record({
            companyId,
            actor: updaterId ? { id: updaterId } : undefined,
            event: 'employee.password_reset',
            category: 'security',
            action: 'update',
            targetType: 'employee',
            targetId: emp.id,
            targetName: `${emp.user?.name} (${emp.employeeCode})`,
            summary: `Administrative password reset for ${emp.user?.name} (${emp.employeeCode})`,
            result: 'success',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: {
                targetEmployeeId: emp.id,
                employeeCode: emp.employeeCode,
                employeeName: emp.user?.name,
                employeeEmail: emp.user?.email,
            },
        });
        return {
            employeeId: emp.id,
            employeeCode: emp.employeeCode,
            employeeName: emp.user.name,
            employeeEmail: emp.user.email,
            temporaryPassword: newPassword,
        };
    }
    static async getEmployeePhoto(idOrCode, requestedSource) {
        const raw = String(idOrCode || '').trim();
        if (!raw)
            return null;
        const cleanCode = raw.replace(/^emp[-_]cmk[-_]/i, '').replace(/^emp[-_]/i, '').trim();
        const lookupVariants = [
            { id: raw },
            { employeeCode: raw },
            { userId: raw },
        ];
        if (cleanCode && cleanCode !== raw) {
            lookupVariants.push({ employeeCode: cleanCode }, { id: `emp-cmk-${cleanCode}` }, { id: `emp-${cleanCode}` });
        }
        const emp = await prisma.employee.findFirst({
            where: {
                OR: lookupVariants,
            },
            select: {
                id: true,
                user: {
                    select: {
                        avatar: true,
                    },
                },
                faceEnrollment: {
                    select: {
                        facePhotoUrl: true,
                    },
                },
            },
        });
        const userAvatar = emp?.user?.avatar || null;
        const facePhoto = emp?.faceEnrollment?.facePhotoUrl || null;
        const hasManual = isManualPhoto(userAvatar);
        let rawPhoto = null;
        if (requestedSource === 'face') {
            rawPhoto = facePhoto || (hasManual ? userAvatar : null);
        }
        else if (requestedSource === 'manual') {
            rawPhoto = (hasManual ? userAvatar : null) || facePhoto;
        }
        else {
            // RULE 1: Give priority to manual uploaded photo; if there is no uploaded photo, show face biometric photo
            if (hasManual && userAvatar) {
                rawPhoto = userAvatar;
            }
            else if (facePhoto) {
                rawPhoto = facePhoto;
            }
            else {
                rawPhoto = userAvatar || null;
            }
        }
        if (!rawPhoto) {
            // Fallback check on user directly (e.g. if queried by userId)
            const user = await prisma.user.findFirst({
                where: { id: raw },
                select: { avatar: true },
            });
            rawPhoto = user?.avatar || null;
        }
        if (!rawPhoto)
            return null;
        // Check if it's an external remote HTTP(S) URL
        if (rawPhoto.startsWith('http://') || rawPhoto.startsWith('https://')) {
            return { type: 'redirect', url: rawPhoto };
        }
        // Check if it's a local relative file path
        if (rawPhoto.startsWith('/avatars/') || rawPhoto.startsWith('/uploads/') || rawPhoto.startsWith('avatars/') || rawPhoto.startsWith('uploads/')) {
            const cleanRel = rawPhoto.replace(/^\/+/, '');
            const candidates = [
                path.resolve(process.cwd(), 'public', cleanRel),
                path.resolve(process.cwd(), '../public', cleanRel),
                path.resolve(process.cwd(), cleanRel),
                path.resolve(process.cwd(), '..', cleanRel),
            ];
            for (const candidate of candidates) {
                if (fs.existsSync(candidate)) {
                    const buffer = fs.readFileSync(candidate);
                    const ext = path.extname(candidate).toLowerCase();
                    const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
                    return { type: 'buffer', buffer, contentType };
                }
            }
        }
        // Check if it's a data URI
        if (rawPhoto.startsWith('data:')) {
            const match = rawPhoto.match(/^data:([^;]+);base64,(.+)$/s);
            if (match) {
                const contentType = match[1] || 'image/jpeg';
                let buffer = Buffer.from(match[2], 'base64');
                if (contentType.includes('jpeg') || contentType.includes('jpg')) {
                    if (buffer.length >= 2 && !buffer.subarray(-2).equals(Buffer.from([0xff, 0xd9]))) {
                        buffer = Buffer.concat([buffer, Buffer.from([0xff, 0xd9])]);
                    }
                }
                return { type: 'buffer', buffer, contentType };
            }
        }
        // Check if it's a raw base64 string
        if (rawPhoto.length > 100) {
            try {
                let buffer = Buffer.from(rawPhoto, 'base64');
                if (buffer.length >= 2 && !buffer.subarray(-2).equals(Buffer.from([0xff, 0xd9]))) {
                    buffer = Buffer.concat([buffer, Buffer.from([0xff, 0xd9])]);
                }
                return { type: 'buffer', buffer, contentType: 'image/jpeg' };
            }
            catch { }
        }
        return null;
    }
    /**
     * Retrieves all employees currently on probation for the company.
     * Department managers are scoped to their department; Super Admin and HR see all.
     */
    static async getProbationEmployees(companyId, caller) {
        const where = {
            companyId,
            confirmationStatus: 'probation',
            status: { notIn: ['terminated', 'resigned'] },
            employeeCode: { notIn: ALWAYS_PRESENT_CODES_ARRAY },
        };
        if (caller.role === 'department_manager' && caller.employeeId) {
            const managerEmp = await prisma.employee.findUnique({
                where: { id: caller.employeeId },
                select: { department: true },
            });
            if (managerEmp) {
                where.department = managerEmp.department;
            }
        }
        const employees = await prisma.employee.findMany({
            where,
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        avatar: true,
                        phone: true,
                    },
                },
                salaryStructure: {
                    select: {
                        ctc: true,
                        grossSalary: true,
                        basicSalary: true,
                    },
                },
            },
            orderBy: { probationEndDate: 'asc' },
        });
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return employees.map((emp) => {
            let daysLeft = null;
            if (emp.probationEndDate) {
                const end = new Date(emp.probationEndDate);
                end.setHours(0, 0, 0, 0);
                daysLeft = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            }
            return {
                id: emp.id,
                employeeCode: emp.employeeCode,
                name: emp.user?.name || 'Staff Member',
                email: emp.user?.email || '',
                avatar: emp.user?.avatar || null,
                phone: emp.phone || emp.user?.phone || null,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                workingSite: emp.workingSite,
                reportingManagerName: emp.reportingManagerName,
                joiningDate: emp.joiningDate ? emp.joiningDate.toISOString().split('T')[0] : null,
                probationMonths: emp.probationMonths,
                probationStartDate: emp.probationStartDate ? emp.probationStartDate.toISOString().split('T')[0] : null,
                probationEndDate: emp.probationEndDate ? emp.probationEndDate.toISOString().split('T')[0] : null,
                confirmationStatus: emp.confirmationStatus,
                daysLeft,
                isOverdue: daysLeft !== null && daysLeft <= 0,
                salary: emp.salaryStructure,
            };
        });
    }
    /**
     * Confirms employee's probation:
     * Sets confirmationStatus='confirmed', confirmedAt=effectiveDate, updates LeaveBalance to allocated=18,
     * updates employmentType='Permanent', logs AuditLog and CandidateActivity, and emits socket update.
     */
    static async confirmEmployee(companyId, employeeId, payload, userId) {
        const emp = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            include: { user: true },
        });
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const effectiveDate = payload.effectiveDate ? new Date(payload.effectiveDate) : new Date();
        const updated = await prisma.$transaction(async (tx) => {
            // 1. Update Employee confirmation status
            const updatedEmp = await tx.employee.update({
                where: { id: emp.id },
                data: {
                    confirmationStatus: 'confirmed',
                    confirmedAt: effectiveDate,
                    status: 'active',
                },
            });
            // 2. Set allocated = 18 on LeaveBalance (or create if not present)
            const existingBalance = await tx.leaveBalance.findFirst({
                where: { companyId, employeeId: emp.id },
            });
            if (existingBalance) {
                await tx.leaveBalance.update({
                    where: { id: existingBalance.id },
                    data: { allocated: 18 },
                });
            }
            else {
                await tx.leaveBalance.create({
                    data: {
                        companyId,
                        employeeId: emp.id,
                        type: 'LEAVE',
                        name: 'Monthly Leave (1.5 Days/Mo)',
                        allocated: 18,
                        used: 0,
                        pending: 0,
                        remaining: 0,
                        monthlyAccrual: 1.5,
                        year: new Date().getFullYear(),
                    },
                });
            }
            // 3. Update EmployeeMaster employmentType if exists
            await tx.employeeMaster.updateMany({
                where: { companyId, employeeId: emp.id },
                data: { employmentType: 'Permanent' },
            });
            // 4. Record CandidateActivity if linked to a candidate
            if (emp.sourceCandidateId) {
                await tx.candidateActivity.create({
                    data: {
                        companyId,
                        candidateId: emp.sourceCandidateId,
                        type: 'PROBATION_CONFIRMED',
                        note: payload.remarks || `Employee confirmed as permanent staff effective ${effectiveDate.toISOString().split('T')[0]}.`,
                        performedById: userId,
                    },
                }).catch(() => { });
            }
            // 5. Audit Log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'EMPLOYEE_PROBATION_CONFIRMED',
                    payload: {
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        employeeName: emp.user?.name,
                        effectiveDate: effectiveDate.toISOString().split('T')[0],
                        remarks: payload.remarks || null,
                    },
                },
            });
            return updatedEmp;
        });
        SocketService.emitEmployeeUpdated(companyId, updated);
        return updated;
    }
    /**
     * Extends employee's probation by a number of months:
     * Updates probationMonths and probationEndDate, logs AuditLog, and emits socket update.
     */
    static async extendProbation(companyId, employeeId, payload, userId) {
        const months = Number(payload.months);
        if (!months || months <= 0) {
            throw new Error('Extension duration must be at least 1 month');
        }
        if (!payload.reason || !payload.reason.trim()) {
            throw new Error('A reason is required when extending probation');
        }
        const emp = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            include: { user: true },
        });
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const currentEnd = emp.probationEndDate ? new Date(emp.probationEndDate) : new Date();
        const newEnd = new Date(currentEnd);
        newEnd.setMonth(newEnd.getMonth() + months);
        const updated = await prisma.$transaction(async (tx) => {
            const updatedEmp = await tx.employee.update({
                where: { id: emp.id },
                data: {
                    probationMonths: emp.probationMonths + months,
                    probationEndDate: newEnd,
                    confirmationStatus: 'probation',
                },
            });
            // Record CandidateActivity if linked
            if (emp.sourceCandidateId) {
                await tx.candidateActivity.create({
                    data: {
                        companyId,
                        candidateId: emp.sourceCandidateId,
                        type: 'PROBATION_EXTENDED',
                        note: `Probation extended by ${months} month(s) to ${newEnd.toISOString().split('T')[0]}. Reason: ${payload.reason}`,
                        performedById: userId,
                    },
                }).catch(() => { });
            }
            // Audit Log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'EMPLOYEE_PROBATION_EXTENDED',
                    payload: {
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        employeeName: emp.user?.name,
                        monthsAdded: months,
                        previousEndDate: emp.probationEndDate ? emp.probationEndDate.toISOString().split('T')[0] : null,
                        newEndDate: newEnd.toISOString().split('T')[0],
                        reason: payload.reason,
                    },
                },
            });
            return updatedEmp;
        });
        SocketService.emitEmployeeUpdated(companyId, updated);
        return updated;
    }
    /**
     * Scans active probation employees for upcoming end dates:
     * Dispatches reminders 7 days prior and on end date to HR managers and Super Admins.
     * Deduplicated at most once per 20 hours per employee/event.
     */
    static async runProbationReminders() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const employees = await prisma.employee.findMany({
            where: {
                confirmationStatus: 'probation',
                status: { notIn: ['terminated', 'resigned'] },
                employeeCode: { notIn: ALWAYS_PRESENT_CODES_ARRAY },
                probationEndDate: { not: null },
            },
            include: {
                user: { select: { id: true, name: true } },
            },
        });
        let notified7d = 0;
        let notifiedDue = 0;
        const dedupeSince = new Date(Date.now() - 20 * 60 * 60 * 1000);
        for (const emp of employees) {
            if (!emp.probationEndDate)
                continue;
            const end = new Date(emp.probationEndDate);
            end.setHours(0, 0, 0, 0);
            const daysLeft = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            // Resolve HR recipients for this company
            const hrUsers = await prisma.user.findMany({
                where: {
                    companyId: emp.companyId,
                    role: { name: { in: ['super_admin', 'hr_manager'] } },
                },
                select: { id: true },
            });
            const recipientIds = hrUsers.map((u) => u.id);
            if (!recipientIds.length)
                continue;
            const endDateStr = new Date(emp.probationEndDate).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
            if (daysLeft === 7) {
                const existing = await prisma.notification.findFirst({
                    where: {
                        entityId: emp.id,
                        type: 'probation_reminder_7d',
                        createdAt: { gte: dedupeSince },
                    },
                });
                if (!existing) {
                    await NotificationService.createForUsers(emp.companyId, recipientIds, {
                        type: 'probation_reminder_7d',
                        title: 'Probation Ending in 7 Days',
                        body: `${emp.user?.name} (${emp.employeeCode}) probation period will end on ${endDateStr}. Please review and prepare confirmation or extension.`,
                        entityType: 'employee',
                        entityId: emp.id,
                    });
                    notified7d++;
                }
            }
            else if (daysLeft <= 0) {
                const existing = await prisma.notification.findFirst({
                    where: {
                        entityId: emp.id,
                        type: 'probation_due_today',
                        createdAt: { gte: dedupeSince },
                    },
                });
                if (!existing) {
                    await NotificationService.createForUsers(emp.companyId, recipientIds, {
                        type: 'probation_due_today',
                        title: 'Probation Action Required Today',
                        body: `${emp.user?.name} (${emp.employeeCode}) probation period ended on ${endDateStr}. Please confirm or extend now.`,
                        entityType: 'employee',
                        entityId: emp.id,
                    });
                    notifiedDue++;
                }
            }
        }
        return { notified7d, notifiedDue };
    }
    static async bulkUpdateMobilePunch(companyId, employeeIds, allowMobilePunch, updaterId) {
        if (!employeeIds || employeeIds.length === 0) {
            return { count: 0, updatedIds: [] };
        }
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                id: { in: employeeIds },
            },
            select: {
                id: true,
                employeeCode: true,
                allowMobilePunch: true,
                user: { select: { name: true } },
            },
        });
        const validIds = employees.map((e) => e.id);
        if (validIds.length === 0) {
            return { count: 0, updatedIds: [] };
        }
        await prisma.employee.updateMany({
            where: {
                companyId,
                id: { in: validIds },
            },
            data: {
                allowMobilePunch,
            },
        });
        await AuditService.record({
            companyId,
            actor: updaterId ? { id: updaterId } : undefined,
            event: 'EMPLOYEE_BULK_MOBILE_PUNCH_UPDATED',
            category: 'employee',
            action: 'bulk_update',
            targetType: 'employee',
            targetId: validIds.join(','),
            targetName: `${validIds.length} employees`,
            summary: `Bulk updated mobile punch permission to ${allowMobilePunch ? 'ENABLED' : 'DISABLED'} for ${validIds.length} employees`,
            newState: { allowMobilePunch, count: validIds.length, employeeIds: validIds },
            result: 'success',
            source: 'ui',
        }).catch(() => { });
        for (const emp of employees) {
            SocketService.emitEmployeeUpdated(companyId, {
                id: emp.id,
                allowMobilePunch,
                canMobilePunch: allowMobilePunch,
            });
        }
        return { count: validIds.length, updatedIds: validIds };
    }
    static async getEligibleManagers(companyId, excludeId) {
        const managers = await prisma.employee.findMany({
            where: {
                companyId,
                status: { notIn: ['terminated', 'resigned'] },
                ...(excludeId ? { id: { not: excludeId } } : {}),
                OR: [
                    {
                        user: {
                            role: {
                                name: { in: ['super_admin', 'hr_manager', 'department_manager'] },
                            },
                        },
                    },
                    { designation: { contains: 'Manager' } },
                    { designation: { contains: 'Director' } },
                    { designation: { contains: 'Head' } },
                    { designation: { contains: 'Lead' } },
                ],
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        avatar: true,
                        role: {
                            select: {
                                name: true,
                                displayName: true,
                            },
                        },
                    },
                },
            },
            orderBy: { user: { name: 'asc' } },
        });
        return managers.map((m) => ({
            id: m.id,
            employeeCode: m.employeeCode,
            name: m.user.name,
            email: m.user.email,
            department: m.department,
            designation: m.designation,
            role: m.user.role.name,
            roleDisplayName: m.user.role.displayName,
        }));
    }
}
