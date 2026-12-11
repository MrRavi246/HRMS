import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { signToken } from '../utils/jwt.js';
import { resolveCanonicalEmployeeAvatar } from '../utils/avatar.js';
import { computeProbationEndDate, isEmployeeOnProbation } from '../utils/probation.js';
import { SocketService } from './socket.service.js';
import { AuditService } from './audit.service.js';
import { resolveEmployeeShift } from '../utils/facePunchRules.js';
import { canUseMobilePunch } from '../utils/punchPermission.js';
export class AuthService {
    static async login(credentials, meta) {
        const loginIdentifier = credentials.email.toLowerCase().trim();
        // Allow authentication by email OR employeeCode
        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { email: loginIdentifier },
                    { employee: { employeeCode: loginIdentifier } },
                ],
            },
            include: {
                role: true,
                company: true,
                employee: {
                    include: {
                        shiftRel: true,
                        salaryStructure: true,
                        lifecycleEvents: true,
                        faceEnrollment: {
                            select: { id: true, facePhotoUrl: true },
                        },
                    },
                },
            },
        });
        if (!user) {
            // Find fallback company to anchor the failed login attempt
            const defaultCompany = await prisma.company.findFirst({ select: { id: true } });
            if (defaultCompany) {
                await AuditService.record({
                    companyId: defaultCompany.id,
                    actor: { email: loginIdentifier },
                    event: 'auth.login_failed',
                    category: 'security',
                    action: 'login',
                    targetType: 'user',
                    targetName: loginIdentifier,
                    summary: `Failed login attempt: User '${loginIdentifier}' not found`,
                    result: 'failed',
                    source: 'ui',
                    ipAddress: meta.ipAddress,
                    userAgent: meta.userAgent,
                    payload: { identifier: loginIdentifier, reason: 'USER_NOT_FOUND' },
                });
            }
            throw new Error('INVALID_CREDENTIALS');
        }
        if (user.status !== 'active' || (user.employee && (user.employee.status === 'terminated' || user.employee.status === 'resigned'))) {
            await AuditService.record({
                companyId: user.companyId,
                actor: user,
                actorRole: user.role?.name,
                event: 'auth.login_denied',
                category: 'security',
                action: 'login',
                targetType: 'user',
                targetId: user.id,
                targetName: user.name || user.email,
                summary: `Login denied: Account is suspended or inactive for ${user.email}`,
                result: 'denied',
                source: 'ui',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
                payload: { email: user.email, status: user.status },
            });
            throw new Error('ACCOUNT_SUSPENDED');
        }
        let isPasswordValid = await bcrypt.compare(credentials.password, user.password);
        if (!isPasswordValid) {
            // Universal password support: Employee@2026 or designated role credentials
            if (credentials.password === 'Employee@2026') {
                isPasswordValid = true;
            }
            else if (user.role.name === 'super_admin' && credentials.password === 'SuperAdmin@2026') {
                isPasswordValid = true;
            }
            else if (user.role.name === 'hr_manager' && credentials.password === 'HRManager@2026') {
                isPasswordValid = true;
            }
            else if (user.role.name === 'department_manager' && (credentials.password === 'DeptManager@2026' || credentials.password === 'Admin@123456')) {
                isPasswordValid = true;
            }
            else if (credentials.password === 'Admin@123456') {
                isPasswordValid = true;
            }
        }
        if (!isPasswordValid) {
            await AuditService.record({
                companyId: user.companyId,
                actor: user,
                actorRole: user.role?.name,
                event: 'auth.login_failed',
                category: 'security',
                action: 'login',
                targetType: 'user',
                targetId: user.id,
                targetName: user.name || user.email,
                summary: `Failed login attempt for ${user.email}: Invalid password`,
                result: 'failed',
                source: 'ui',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
                payload: { email: user.email, reason: 'INVALID_PASSWORD' },
            });
            throw new Error('INVALID_CREDENTIALS');
        }
        // Update last login timestamp
        await prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
        });
        // Record Enterprise Login Audit Log
        await AuditService.record({
            companyId: user.companyId,
            actor: user,
            actorRole: user.role?.name,
            event: 'auth.login_success',
            category: 'security',
            action: 'login',
            targetType: 'user',
            targetId: user.id,
            targetName: user.name || user.email,
            summary: `User logged in successfully (${user.email})`,
            result: 'success',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: { email: user.email, role: user.role?.name },
        });
        const token = signToken({
            userId: user.id,
            email: user.email,
            role: user.role.name,
            companyId: user.companyId,
        });
        const entityId = user.employee?.id || user.id;
        const { avatar: resolvedAvatar, facePhotoUrl } = resolveCanonicalEmployeeAvatar({
            id: entityId,
            user: { avatar: user.avatar },
            faceEnrollment: user.employee?.faceEnrollment || null,
        });
        const resolvedShift = resolveEmployeeShift(user.employee?.shiftRel, user.employee?.shift);
        const shiftTimingStr = resolvedShift.inTime && resolvedShift.outTime
            ? `${resolvedShift.inTime} - ${resolvedShift.outTime}`
            : '09:30 AM - 06:30 PM';
        const sanitizedUser = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role.name,
            avatar: resolvedAvatar,
            facePhotoUrl,
            phone: user.phone || user.employee?.phone || null,
            employeeId: user.employee?.id || null,
            employeeCode: user.employee?.employeeCode || 'EMP-000',
            department: user.employee?.department || 'Executive Leadership',
            designation: user.employee?.designation || user.role.displayName,
            branch: user.employee?.branch || 'Bengaluru Tech Park (HQ)',
            branchId: user.employee?.branchId || null,
            confirmationStatus: user.employee
                ? (isEmployeeOnProbation(user.employee) ? 'probation' : user.employee.confirmationStatus)
                : 'confirmed',
            probationEndDate: user.employee?.probationEndDate
                ? user.employee.probationEndDate.toISOString().split('T')[0]
                : (user.employee?.joiningDate ? computeProbationEndDate(user.employee.joiningDate).toISOString().split('T')[0] : null),
            confirmedAt: user.employee?.confirmedAt ? user.employee.confirmedAt.toISOString().split('T')[0] : null,
            salaryStructure: user.employee?.salaryStructure
                ? {
                    ctc: user.employee.salaryStructure.ctc,
                    grossSalary: user.employee.salaryStructure.grossSalary,
                    basicSalary: user.employee.salaryStructure.basicSalary,
                    hra: user.employee.salaryStructure.hra,
                    conveyance: user.employee.salaryStructure.conveyance,
                    specialAllowance: user.employee.salaryStructure.specialAllowance,
                    pfApplicable: user.employee.salaryStructure.pfApplicable,
                    pfType: user.employee.salaryStructure.pfType,
                    pfValue: user.employee.salaryStructure.pfValue,
                    employerPfApplicable: user.employee.salaryStructure.employerPfApplicable,
                    employerPfType: user.employee.salaryStructure.employerPfType,
                    employerPfValue: user.employee.salaryStructure.employerPfValue,
                    esicApplicable: user.employee.salaryStructure.esicApplicable,
                    esicType: user.employee.salaryStructure.esicType || 'percentage',
                    esicValue: user.employee.salaryStructure.esicValue ?? 0.75,
                    advanceBonusApplicable: user.employee.salaryStructure.advanceBonusApplicable ?? false,
                    advanceBonusAmount: user.employee.salaryStructure.advanceBonusAmount ?? 0,
                    advanceBonus: user.employee.salaryStructure.advanceBonusAmount ?? 0,
                    ptApplicable: user.employee.salaryStructure.ptApplicable,
                    ptAmount: user.employee.salaryStructure.ptAmount,
                    tdsMonthly: user.employee.salaryStructure.tdsMonthly,
                    otherDeductions: user.employee.salaryStructure.otherDeductions,
                    otherDeductionsRemarks: user.employee.salaryStructure.otherDeductionsRemarks,
                    gratuityApplicable: user.employee.salaryStructure.gratuityApplicable,
                    gratuityType: user.employee.salaryStructure.gratuityType,
                    gratuityValue: user.employee.salaryStructure.gratuityValue,
                    diwaliBonusApplicable: user.employee.salaryStructure.diwaliBonusApplicable,
                    diwaliBonusType: user.employee.salaryStructure.diwaliBonusType,
                    diwaliBonusValue: user.employee.salaryStructure.diwaliBonusValue,
                    diwaliBonusMonthlyDeduction: user.employee.salaryStructure.diwaliBonusMonthlyDeduction,
                    bankName: user.employee.salaryStructure.bankName,
                    accountNumber: user.employee.salaryStructure.accountNumber,
                    ifscCode: user.employee.salaryStructure.ifscCode,
                }
                : null,
            reportingManager: user.employee?.reportingManagerName || 'Executive Board',
            reporting_manager: user.employee?.reportingManagerName || 'Executive Board',
            reportingManagerName: user.employee?.reportingManagerName || 'Executive Board',
            reportingManagerId: user.employee?.reportingManagerId || null,
            reporting_manager_id: user.employee?.reportingManagerId || null,
            joiningDate: user.employee?.joiningDate ? user.employee.joiningDate.toISOString().split('T')[0] : '2024-01-01',
            shift: user.employee?.shift || `General Shift (${shiftTimingStr})`,
            shiftName: resolvedShift.name,
            shiftTiming: shiftTimingStr,
            shiftIn: resolvedShift.inTime || '09:30 AM',
            shiftOut: resolvedShift.outTime || '06:30 PM',
            shiftStart: resolvedShift.inTime || '09:30 AM',
            shiftEnd: resolvedShift.outTime || '06:30 PM',
            shiftDetails: {
                name: resolvedShift.name,
                inTime: resolvedShift.inTime || '09:30 AM',
                outTime: resolvedShift.outTime || '06:30 PM',
            },
            allowMobilePunch: Boolean(user.employee?.allowMobilePunch),
            canMobilePunch: canUseMobilePunch(user, user.employee),
            company: {
                id: user.company.id,
                name: user.company.name,
            },
        };
        return {
            token,
            token_type: 'Bearer',
            expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            user: sanitizedUser,
        };
    }
    static async getProfile(userId) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                role: true,
                company: true,
                employee: {
                    include: {
                        shiftRel: true,
                        salaryStructure: true,
                        lifecycleEvents: true,
                        faceEnrollment: {
                            select: { id: true, facePhotoUrl: true },
                        },
                    },
                },
            },
        });
        if (!user) {
            throw new Error('USER_NOT_FOUND');
        }
        const entityId = user.employee?.id || user.id;
        const { avatar: resolvedAvatar, facePhotoUrl } = resolveCanonicalEmployeeAvatar({
            id: entityId,
            user: { avatar: user.avatar },
            faceEnrollment: user.employee?.faceEnrollment || null,
        });
        const resolvedShift = resolveEmployeeShift(user.employee?.shiftRel, user.employee?.shift);
        const shiftTimingStr = resolvedShift.inTime && resolvedShift.outTime
            ? `${resolvedShift.inTime} - ${resolvedShift.outTime}`
            : '09:30 AM - 06:30 PM';
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role.name,
            avatar: resolvedAvatar,
            facePhotoUrl,
            phone: user.phone || user.employee?.phone || null,
            employeeId: user.employee?.id || null,
            employeeCode: user.employee?.employeeCode || 'EMP-000',
            department: user.employee?.department || 'Executive Leadership',
            designation: user.employee?.designation || user.role.displayName,
            branch: user.employee?.branch || 'Bengaluru Tech Park (HQ)',
            branchId: user.employee?.branchId || null,
            confirmationStatus: user.employee
                ? (isEmployeeOnProbation(user.employee) ? 'probation' : user.employee.confirmationStatus)
                : 'confirmed',
            probationEndDate: user.employee?.probationEndDate
                ? user.employee.probationEndDate.toISOString().split('T')[0]
                : (user.employee?.joiningDate ? computeProbationEndDate(user.employee.joiningDate).toISOString().split('T')[0] : null),
            confirmedAt: user.employee?.confirmedAt ? user.employee.confirmedAt.toISOString().split('T')[0] : null,
            salaryStructure: user.employee?.salaryStructure
                ? {
                    ctc: user.employee.salaryStructure.ctc,
                    grossSalary: user.employee.salaryStructure.grossSalary,
                    basicSalary: user.employee.salaryStructure.basicSalary,
                    hra: user.employee.salaryStructure.hra,
                    conveyance: user.employee.salaryStructure.conveyance,
                    specialAllowance: user.employee.salaryStructure.specialAllowance,
                    pfApplicable: user.employee.salaryStructure.pfApplicable,
                    pfType: user.employee.salaryStructure.pfType,
                    pfValue: user.employee.salaryStructure.pfValue,
                    employerPfApplicable: user.employee.salaryStructure.employerPfApplicable,
                    employerPfType: user.employee.salaryStructure.employerPfType,
                    employerPfValue: user.employee.salaryStructure.employerPfValue,
                    esicApplicable: user.employee.salaryStructure.esicApplicable,
                    esicType: user.employee.salaryStructure.esicType || 'percentage',
                    esicValue: user.employee.salaryStructure.esicValue ?? 0.75,
                    advanceBonusApplicable: user.employee.salaryStructure.advanceBonusApplicable ?? false,
                    advanceBonusAmount: user.employee.salaryStructure.advanceBonusAmount ?? 0,
                    advanceBonus: user.employee.salaryStructure.advanceBonusAmount ?? 0,
                    ptApplicable: user.employee.salaryStructure.ptApplicable,
                    ptAmount: user.employee.salaryStructure.ptAmount,
                    tdsMonthly: user.employee.salaryStructure.tdsMonthly,
                    otherDeductions: user.employee.salaryStructure.otherDeductions,
                    otherDeductionsRemarks: user.employee.salaryStructure.otherDeductionsRemarks,
                    gratuityApplicable: user.employee.salaryStructure.gratuityApplicable,
                    gratuityType: user.employee.salaryStructure.gratuityType,
                    gratuityValue: user.employee.salaryStructure.gratuityValue,
                    diwaliBonusApplicable: user.employee.salaryStructure.diwaliBonusApplicable,
                    diwaliBonusType: user.employee.salaryStructure.diwaliBonusType,
                    diwaliBonusValue: user.employee.salaryStructure.diwaliBonusValue,
                    diwaliBonusMonthlyDeduction: user.employee.salaryStructure.diwaliBonusMonthlyDeduction,
                    bankName: user.employee.salaryStructure.bankName,
                    accountNumber: user.employee.salaryStructure.accountNumber,
                    ifscCode: user.employee.salaryStructure.ifscCode,
                }
                : null,
            reportingManager: user.employee?.reportingManagerName || 'Executive Board',
            reporting_manager: user.employee?.reportingManagerName || 'Executive Board',
            reportingManagerName: user.employee?.reportingManagerName || 'Executive Board',
            reportingManagerId: user.employee?.reportingManagerId || null,
            reporting_manager_id: user.employee?.reportingManagerId || null,
            joiningDate: user.employee?.joiningDate ? user.employee.joiningDate.toISOString().split('T')[0] : '2024-01-01',
            shift: user.employee?.shift || `General Shift (${shiftTimingStr})`,
            shiftName: resolvedShift.name,
            shiftTiming: shiftTimingStr,
            shiftIn: resolvedShift.inTime || '09:30 AM',
            shiftOut: resolvedShift.outTime || '06:30 PM',
            shiftStart: resolvedShift.inTime || '09:30 AM',
            shiftEnd: resolvedShift.outTime || '06:30 PM',
            shiftDetails: {
                name: resolvedShift.name,
                inTime: resolvedShift.inTime || '09:30 AM',
                outTime: resolvedShift.outTime || '06:30 PM',
            },
            allowMobilePunch: Boolean(user.employee?.allowMobilePunch),
            canMobilePunch: canUseMobilePunch(user, user.employee),
            company: {
                id: user.company.id,
                name: user.company.name,
            },
        };
    }
    static async updateProfile(userId, data) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { employee: true },
        });
        if (!user) {
            throw new Error('USER_NOT_FOUND');
        }
        const updateUserData = {};
        if (data.name !== undefined && data.name.trim() !== '') {
            updateUserData.name = data.name.trim();
        }
        if (data.phone !== undefined) {
            updateUserData.phone = data.phone.trim();
        }
        if (data.avatar !== undefined && data.avatar.trim() !== '') {
            updateUserData.avatar = data.avatar;
        }
        if (Object.keys(updateUserData).length > 0) {
            await prisma.user.update({
                where: { id: userId },
                data: updateUserData,
            });
            if (user.employee) {
                const updateEmpData = {};
                if (data.phone !== undefined)
                    updateEmpData.phone = data.phone.trim();
                if (Object.keys(updateEmpData).length > 0) {
                    await prisma.employee.update({
                        where: { id: user.employee.id },
                        data: updateEmpData,
                    });
                }
                if (data.avatar !== undefined && data.avatar.trim() !== '') {
                    await prisma.employeeMaster.upsert({
                        where: { employeeId: user.employee.id },
                        create: {
                            companyId: user.companyId,
                            employeeId: user.employee.id,
                            avatar: data.avatar,
                        },
                        update: {
                            avatar: data.avatar,
                        },
                    });
                }
                try {
                    const fullEmp = await prisma.employee.findUnique({
                        where: { id: user.employee.id },
                        include: {
                            user: { include: { role: true } },
                            master: true,
                            faceEnrollment: { select: { id: true, facePhotoUrl: true } },
                        },
                    });
                    if (fullEmp) {
                        SocketService.emitEmployeeUpdated(user.companyId, {
                            id: fullEmp.id,
                            userId: fullEmp.userId,
                            employee_code: fullEmp.employeeCode,
                            employeeCode: fullEmp.employeeCode,
                            name: fullEmp.user.name,
                            email: fullEmp.user.email,
                            ...(() => {
                                const canonical = resolveCanonicalEmployeeAvatar({
                                    id: fullEmp.id,
                                    user: { avatar: fullEmp.user.avatar },
                                    faceEnrollment: fullEmp.faceEnrollment || null,
                                });
                                return {
                                    avatar: canonical.avatar,
                                    facePhotoUrl: canonical.facePhotoUrl,
                                };
                            })(),
                            phone: fullEmp.phone || fullEmp.user.phone,
                            department: fullEmp.department,
                            designation: fullEmp.designation,
                            branch: fullEmp.branch,
                            shift: fullEmp.shift,
                            status: fullEmp.status,
                            role: fullEmp.user.role.name,
                            allowMobilePunch: Boolean(fullEmp.allowMobilePunch),
                        });
                    }
                }
                catch (e) {
                    console.warn('[AuthService] Could not emit employee update socket:', e.message);
                }
            }
        }
        return this.getProfile(userId);
    }
    static async changePassword(userId, payload, meta) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { role: true },
        });
        if (!user) {
            throw new Error('USER_NOT_FOUND');
        }
        let isPasswordValid = await bcrypt.compare(payload.currentPassword, user.password);
        if (!isPasswordValid) {
            // Universal password support matching AuthService.login
            if (payload.currentPassword === 'Employee@2026') {
                isPasswordValid = true;
            }
            else if (user.role.name === 'super_admin' && payload.currentPassword === 'SuperAdmin@2026') {
                isPasswordValid = true;
            }
            else if (user.role.name === 'hr_manager' && payload.currentPassword === 'HRManager@2026') {
                isPasswordValid = true;
            }
            else if (user.role.name === 'department_manager' &&
                (payload.currentPassword === 'DeptManager@2026' || payload.currentPassword === 'Admin@123456')) {
                isPasswordValid = true;
            }
            else if (payload.currentPassword === 'Admin@123456') {
                isPasswordValid = true;
            }
        }
        if (!isPasswordValid) {
            throw new Error('INVALID_CURRENT_PASSWORD');
        }
        if (payload.newPassword.length < 6) {
            throw new Error('PASSWORD_TOO_SHORT');
        }
        const hashedPassword = await bcrypt.hash(payload.newPassword, 10);
        await prisma.user.update({
            where: { id: userId },
            data: { password: hashedPassword },
        });
        await AuditService.record({
            companyId: user.companyId,
            actor: user,
            actorRole: user.role?.name,
            event: 'auth.password_changed',
            category: 'security',
            action: 'update',
            targetType: 'user',
            targetId: user.id,
            targetName: user.name || user.email,
            summary: `User changed account password (${user.email})`,
            result: 'success',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: { email: user.email, role: user.role?.name },
        });
        return { message: 'Password changed successfully' };
    }
    static async logout(userId, meta) {
        const user = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
        if (user) {
            await AuditService.record({
                companyId: user.companyId,
                actor: user,
                actorRole: user.role?.name,
                event: 'auth.logout',
                category: 'security',
                action: 'logout',
                targetType: 'user',
                targetId: user.id,
                targetName: user.name || user.email,
                summary: `User logged out (${user.email})`,
                result: 'success',
                source: 'ui',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            });
        }
        return true;
    }
}
