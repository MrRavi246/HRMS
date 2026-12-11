import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
import { CompanyPolicyService } from './companyPolicy.service.js';
import { doesDesignationMatchWorkerRoles, getCurrentISTPeriodKey } from '../utils/workerPolicy.js';
import { calculateCtcStructure } from './ctcCalculator.service.js';
import { resolveProbationFieldsForJoiningDate } from '../utils/probation.js';
export class AdminService {
    static async getUsers(companyId) {
        const users = await prisma.user.findMany({
            where: { companyId },
            include: {
                role: true,
                employee: true,
            },
            orderBy: { createdAt: 'asc' },
        });
        return users.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            phone: u.phone,
            avatar: sanitizeAvatarUrl(u.avatar, u.employee?.id || u.id),
            status: u.status,
            role: u.role.name,
            role_name: u.role.name,
            role_id: u.roleId,
            role_display: u.role.displayName,
            custom_permissions: u.customPermissions || null,
            department: u.employee?.department || 'Administration',
            designation: u.employee?.designation || u.role.displayName,
            employee_code: u.employee?.employeeCode || 'N/A',
            payType: u.employee?.payType || 'monthly',
            payTypeSource: u.employee?.payTypeSource || 'auto',
            created_at: u.createdAt.toISOString(),
        }));
    }
    static async createUser(companyId, payload, adminUser, meta) {
        const existing = await prisma.user.findUnique({
            where: { email: payload.email.toLowerCase().trim() },
        });
        if (existing) {
            throw new Error('EMAIL_ALREADY_EXISTS');
        }
        const role = await prisma.role.findFirst({
            where: { name: payload.role_name },
        });
        const roleId = role ? role.id : 4;
        const hashedPassword = await bcrypt.hash(payload.password || 'Admin@123456', 10);
        let empCode = '';
        for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = 'EMP-' + Math.floor(1000 + Math.random() * 9000);
            const existsCode = await prisma.employee.findUnique({ where: { employeeCode: candidate }, select: { id: true } });
            if (!existsCode) {
                empCode = candidate;
                break;
            }
        }
        if (!empCode) {
            empCode = 'EMP-' + Date.now().toString().slice(-6);
        }
        const policy = await CompanyPolicyService.getWorkerPolicy(companyId);
        const resolvedDesignation = payload.designation || (role ? role.displayName : 'Employee');
        const matchesWorker = doesDesignationMatchWorkerRoles(resolvedDesignation, policy.WORKER_JOB_ROLES);
        const effectivePayType = payload.payTypeOverride || (matchesWorker ? 'daily_wage' : 'monthly');
        const effectivePayTypeSource = payload.payTypeOverride ? 'manual' : 'auto';
        const effectiveFromMonth = payload.effectiveFromMonth && /^\d{4}-\d{2}$/.test(payload.effectiveFromMonth)
            ? payload.effectiveFromMonth
            : getCurrentISTPeriodKey();
        const result = await prisma.$transaction(async (tx) => {
            const newUser = await tx.user.create({
                data: {
                    companyId,
                    roleId,
                    name: payload.name,
                    email: payload.email.toLowerCase().trim(),
                    password: hashedPassword,
                    phone: payload.phone || '+91 98765 43210',
                    status: 'active',
                    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                },
            });
            const rawJoining = payload.joiningDate || payload.joining_date;
            const parsedJoining = rawJoining ? new Date(rawJoining) : new Date();
            const validJoining = !isNaN(parsedJoining.getTime()) ? parsedJoining : new Date();
            const probationFields = resolveProbationFieldsForJoiningDate(validJoining);
            const newEmp = await tx.employee.create({
                data: {
                    companyId,
                    userId: newUser.id,
                    employeeCode: empCode,
                    department: payload.department || 'Engineering & Architecture',
                    designation: resolvedDesignation,
                    payType: effectivePayType,
                    payTypeSource: effectivePayTypeSource,
                    branch: payload.branch || 'Bengaluru Tech Park (HQ)',
                    reportingManagerName: payload.reporting_manager || payload.reportingManager || payload.reportingManagerName || 'Rohan Mehra',
                    reportingManagerId: payload.reportingManagerId || payload.reporting_manager_id || undefined,
                    phone: payload.phone || '+91 98765 43210',
                    shift: 'General Shift (09:30 AM - 06:30 PM)',
                    status: 'active',
                    joiningDate: validJoining,
                    confirmationStatus: probationFields.confirmationStatus,
                    probationEndDate: probationFields.probationEndDate,
                    allowMobilePunch: Boolean(payload.allowMobilePunch),
                },
            });
            if (effectivePayType === 'daily_wage' || effectivePayTypeSource === 'manual') {
                await tx.employeePayTypeHistory.create({
                    data: {
                        companyId,
                        employeeId: newEmp.id,
                        payType: effectivePayType,
                        payTypeSource: effectivePayTypeSource,
                        effectiveFromMonth,
                        changedById: adminUser.id,
                        reason: payload.payTypeChangeReason ||
                            `Initial pay type (${effectivePayType}) set for designation "${resolvedDesignation}"`,
                    },
                }).catch(() => { });
            }
            else {
                const monthlyCtcVal = Number(payload.monthlyCtc ?? payload.grossSalary ?? 0);
                if (monthlyCtcVal > 0) {
                    const calc = calculateCtcStructure({ monthlyCtc: monthlyCtcVal });
                    await tx.salaryStructure.create({
                        data: {
                            companyId,
                            employeeId: newEmp.id,
                            ctc: calc.yearlyCtc,
                            grossSalary: calc.grossSalary,
                            basicSalary: calc.basicDa,
                            hra: calc.hra,
                            conveyance: 0,
                            specialAllowance: 0,
                            pfApplicable: true,
                            pfType: 'amount',
                            pfValue: calc.pfEmployee,
                            employerPfApplicable: true,
                            employerPfType: 'amount',
                            employerPfValue: calc.pfEmployer,
                            ptApplicable: true,
                            ptAmount: calc.pt,
                            diwaliBonusApplicable: true,
                            diwaliBonusType: 'percentage',
                            diwaliBonusValue: 8.33,
                            diwaliBonusMonthlyDeduction: calc.bonusMonthly,
                        },
                    });
                }
            }
            await AuditService.record({
                tx,
                companyId,
                actor: adminUser,
                event: 'user.created',
                category: 'employee',
                action: 'create',
                targetType: 'user',
                targetId: newUser.id,
                targetName: newUser.name,
                summary: `Created employee user account for ${newUser.name} (${empCode}) [${effectivePayType}]`,
                result: 'success',
                source: 'ui',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
                payload: {
                    created_user_id: newUser.id,
                    email: newUser.email,
                    role: payload.role_name,
                    employee_code: empCode,
                    designation: resolvedDesignation,
                    payType: effectivePayType,
                },
            });
            return { user: newUser, employee: newEmp, roleName: role?.name || 'employee' };
        });
        return result;
    }
    static async createBulkUsers(companyId, employees, adminUser, meta) {
        let createdCount = 0;
        const errors = [];
        const policy = await CompanyPolicyService.getWorkerPolicy(companyId);
        const currentPeriod = getCurrentISTPeriodKey();
        for (const emp of employees) {
            try {
                if (!emp.email || !emp.name) {
                    errors.push({ email: emp.email || 'N/A', reason: 'Missing name or email' });
                    continue;
                }
                const existing = await prisma.user.findUnique({
                    where: { email: emp.email.toLowerCase().trim() },
                });
                if (existing) {
                    errors.push({ email: emp.email, reason: 'Email already exists' });
                    continue;
                }
                const role = await prisma.role.findFirst({
                    where: { name: emp.role_name || 'employee' },
                });
                const roleId = role ? role.id : 4;
                const hashedPassword = await bcrypt.hash(emp.password || 'Employee@123', 10);
                const empCode = emp.employee_code || ('EMP-' + Math.floor(1000 + Math.random() * 9000));
                const resolvedDes = emp.designation || (role ? role.displayName : 'Staff Specialist');
                const isWorker = doesDesignationMatchWorkerRoles(resolvedDes, policy.WORKER_JOB_ROLES);
                const empPayType = isWorker ? 'daily_wage' : 'monthly';
                await prisma.$transaction(async (tx) => {
                    const newUser = await tx.user.create({
                        data: {
                            companyId,
                            roleId,
                            name: emp.name,
                            email: emp.email.toLowerCase().trim(),
                            password: hashedPassword,
                            phone: emp.phone || '+91 98765 43210',
                            status: 'active',
                            avatar: `https://images.unsplash.com/photo-${1534528741775 + (createdCount % 20)}?w=150&auto=format&fit=crop&q=80`,
                        },
                    });
                    const rawBulkJoin = emp.joiningDate || emp.joining_date;
                    const parsedBulkJoin = rawBulkJoin ? new Date(rawBulkJoin) : new Date();
                    const validBulkJoin = !isNaN(parsedBulkJoin.getTime()) ? parsedBulkJoin : new Date();
                    const bulkProbation = resolveProbationFieldsForJoiningDate(validBulkJoin);
                    const createdEmp = await tx.employee.create({
                        data: {
                            companyId,
                            userId: newUser.id,
                            employeeCode: empCode,
                            department: emp.department || 'Engineering & Architecture',
                            designation: resolvedDes,
                            payType: empPayType,
                            payTypeSource: 'auto',
                            branch: emp.branch || 'Bengaluru Tech Park (HQ)',
                            reportingManagerName: emp.reporting_manager || emp.reportingManager || emp.reportingManagerName || 'Ghanshyambhai Chovatiya',
                            reportingManagerId: emp.reportingManagerId || emp.reporting_manager_id || undefined,
                            phone: emp.phone || '+91 98765 43210',
                            shift: 'General Shift (09:30 AM - 06:30 PM)',
                            status: 'active',
                            joiningDate: validBulkJoin,
                            confirmationStatus: bulkProbation.confirmationStatus,
                            probationEndDate: bulkProbation.probationEndDate,
                            allowMobilePunch: Boolean(emp.allowMobilePunch),
                        },
                    });
                    if (empPayType === 'daily_wage') {
                        await tx.employeePayTypeHistory.create({
                            data: {
                                companyId,
                                employeeId: createdEmp.id,
                                payType: 'daily_wage',
                                payTypeSource: 'auto',
                                effectiveFromMonth: currentPeriod,
                                changedById: adminUser.id,
                                reason: `Bulk import initial pay type for designation "${resolvedDes}"`,
                            },
                        }).catch(() => { });
                    }
                });
                createdCount++;
            }
            catch (err) {
                errors.push({ email: emp.email, reason: err.message });
            }
        }
        await AuditService.record({
            companyId,
            actor: adminUser,
            event: 'user.bulk_imported',
            category: 'employee',
            action: 'import',
            summary: `Bulk imported ${createdCount} employees (${errors.length} errors)`,
            result: errors.length === 0 ? 'success' : 'partial',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: {
                imported_count: createdCount,
                total_submitted: employees.length,
                errors_count: errors.length,
            },
        });
        return { createdCount, errors, total: employees.length };
    }
    static async createDepartment(companyId, payload, adminUser, meta) {
        const existing = await prisma.department.findFirst({
            where: { companyId, code: payload.code.toUpperCase().trim() },
        });
        if (existing) {
            throw new Error('DEPARTMENT_CODE_EXISTS');
        }
        const newDept = await prisma.department.create({
            data: {
                companyId,
                name: payload.name,
                code: payload.code.toUpperCase().trim(),
                hodName: payload.hodName || 'Executive Lead',
                hodDesignation: payload.hodDesignation || 'Department Head',
                membersCount: payload.membersCount || 0,
                status: 'active',
            },
        });
        await AuditService.record({
            companyId,
            actor: adminUser,
            event: 'department.created',
            category: 'administration',
            action: 'create',
            targetType: 'department',
            targetId: newDept.id,
            targetName: newDept.name,
            summary: `Created department ${newDept.name} (${newDept.code})`,
            result: 'success',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: {
                department_id: newDept.id,
                name: newDept.name,
                code: newDept.code,
            },
        });
        return newDept;
    }
    static async toggleUserStatus(companyId, targetUserId, adminUserId, meta) {
        const possibleUserIds = [
            targetUserId,
            targetUserId.startsWith('emp-') ? targetUserId.replace('emp-', 'usr-') : targetUserId,
        ];
        let targetUser = await prisma.user.findFirst({
            where: {
                companyId,
                OR: [
                    { id: { in: possibleUserIds } },
                    { email: targetUserId.toLowerCase().trim() },
                    { employee: { id: targetUserId } },
                    { employee: { employeeCode: targetUserId } },
                ],
            },
            include: { role: true, employee: true },
        });
        if (!targetUser) {
            targetUser = await prisma.user.findFirst({
                where: {
                    OR: [
                        { id: { in: possibleUserIds } },
                        { email: targetUserId.toLowerCase().trim() },
                        { employee: { id: targetUserId } },
                        { employee: { employeeCode: targetUserId } },
                    ],
                },
                include: { role: true, employee: true },
            });
        }
        if (!targetUser) {
            throw new Error('USER_NOT_FOUND');
        }
        if (targetUser.id === adminUserId) {
            throw new Error('CANNOT_SUSPEND_SELF');
        }
        const newStatus = targetUser.status === 'active' ? 'suspended' : 'active';
        const updatedUser = await prisma.user.update({
            where: { id: targetUser.id },
            data: { status: newStatus },
            include: { role: true },
        });
        await AuditService.record({
            companyId,
            actor: { id: adminUserId },
            event: 'user.status_toggled',
            category: 'security',
            action: 'status_change',
            targetType: 'user',
            targetId: targetUser.id,
            targetName: targetUser.name || targetUser.email,
            summary: `User account ${targetUser.email} status changed to '${newStatus}'`,
            previousState: { status: targetUser.status },
            newState: { status: newStatus },
            result: 'success',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: {
                target_user_id: targetUser.id,
                target_email: targetUser.email,
                new_status: newStatus,
            },
        });
        return updatedUser;
    }
    static async getRoles() {
        const roles = await prisma.role.findMany({
            orderBy: { id: 'asc' },
        });
        return roles.map((r) => ({
            id: r.id,
            name: r.name,
            displayName: r.displayName,
            description: r.description,
            permissions: r.permissions,
        }));
    }
    static async updateUserRoleAndPermissions(companyId, targetUserId, payload, adminUser, meta) {
        const possibleUserIds = [
            targetUserId,
            targetUserId.startsWith('emp-') ? targetUserId.replace('emp-', 'usr-') : targetUserId,
        ];
        let targetUser = await prisma.user.findFirst({
            where: {
                companyId,
                OR: [
                    { id: { in: possibleUserIds } },
                    { email: targetUserId.toLowerCase().trim() },
                    { employee: { id: targetUserId } },
                    { employee: { employeeCode: targetUserId } },
                ],
            },
            include: { role: true, employee: true },
        });
        if (!targetUser) {
            targetUser = await prisma.user.findFirst({
                where: {
                    OR: [
                        { id: { in: possibleUserIds } },
                        { email: targetUserId.toLowerCase().trim() },
                        { employee: { id: targetUserId } },
                        { employee: { employeeCode: targetUserId } },
                    ],
                },
                include: { role: true, employee: true },
            });
        }
        if (!targetUser) {
            throw new Error('USER_NOT_FOUND');
        }
        if (targetUser.id === adminUser.id &&
            payload.role_name &&
            payload.role_name !== 'super_admin' &&
            targetUser.role.name === 'super_admin') {
            throw new Error('CANNOT_DEMOTE_OWN_SUPER_ADMIN');
        }
        let newRoleId = targetUser.roleId;
        let newRoleName = targetUser.role.name;
        if (payload.role_id) {
            const roleObj = await prisma.role.findUnique({ where: { id: payload.role_id } });
            if (roleObj) {
                newRoleId = roleObj.id;
                newRoleName = roleObj.name;
            }
        }
        else if (payload.role_name) {
            const roleObj = await prisma.role.findFirst({ where: { name: payload.role_name } });
            if (roleObj) {
                newRoleId = roleObj.id;
                newRoleName = roleObj.name;
            }
            else {
                throw new Error('INVALID_ROLE_SPECIFIED');
            }
        }
        const updateData = {};
        if (payload.role_id !== undefined || payload.role_name !== undefined) {
            updateData.roleId = newRoleId;
        }
        if (payload.permissions !== undefined) {
            updateData.customPermissions = payload.permissions;
        }
        const updatedUser = await prisma.user.update({
            where: { id: targetUser.id },
            data: updateData,
            include: { role: true, employee: true },
        });
        await AuditService.record({
            companyId,
            actor: adminUser,
            actorRole: adminUser.role,
            event: 'user.permissions_updated',
            category: 'security',
            action: 'permission_change',
            targetType: 'user',
            targetId: targetUser.id,
            targetName: targetUser.name || targetUser.email,
            summary: `Updated role & permissions for ${targetUser.email} to '${newRoleName}'`,
            previousState: { role: targetUser.role.name, customPermissions: targetUser.customPermissions },
            newState: { role: newRoleName, customPermissions: payload.permissions || null },
            result: 'success',
            source: 'ui',
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            payload: {
                target_user_id: targetUser.id,
                target_email: targetUser.email,
                previous_role: targetUser.role.name,
                new_role: newRoleName,
                custom_permissions: payload.permissions || null,
                granted_by_user_id: adminUser.id,
                granted_by_role: adminUser.role,
            },
        });
        return {
            id: updatedUser.id,
            name: updatedUser.name,
            email: updatedUser.email,
            phone: updatedUser.phone,
            avatar: updatedUser.avatar,
            status: updatedUser.status,
            role: updatedUser.role.name,
            role_name: updatedUser.role.name,
            role_id: updatedUser.roleId,
            role_display: updatedUser.role.displayName,
            custom_permissions: updatedUser.customPermissions || null,
            department: updatedUser.employee?.department || 'Administration',
            designation: updatedUser.employee?.designation || updatedUser.role.displayName,
            employee_code: updatedUser.employee?.employeeCode || 'N/A',
            created_at: updatedUser.createdAt.toISOString(),
        };
    }
    static async getDepartments(companyId) {
        const depts = await prisma.department.findMany({
            where: { companyId },
            orderBy: { name: 'asc' },
        });
        return depts.map((d) => ({
            id: d.id,
            name: d.name,
            code: d.code,
            hod: d.hodName || 'Executive Lead',
            hodDesignation: d.hodDesignation || 'Department Head',
            membersCount: d.membersCount,
            status: d.status,
        }));
    }
    static async getOrgHierarchy(companyId) {
        return {
            id: 'node-root',
            name: 'Ghanshyambhai Chovatiya, Maru Rahul Nanjibhai, Chetanbhai Kothiya',
            title: 'Top Level Executive Leadership Board',
            department: 'MANAGEMENT',
            avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
            teamSize: 106,
            topLevelLeaders: [
                {
                    id: 'leader-ghanshyam',
                    code: 'DIR-111',
                    name: 'Ghanshyambhai Chovatiya',
                    title: 'Director & Super Administrator',
                    department: 'MANAGEMENT',
                    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                },
                {
                    id: 'leader-rahul',
                    code: '1001',
                    name: 'Maru Rahul Nanjibhai',
                    title: 'Chief Executive Officer (CEO)',
                    department: 'MANAGEMENT',
                    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                },
                {
                    id: 'leader-chetan',
                    code: '112',
                    name: 'Chetanbhai Kothiya',
                    title: 'Director',
                    department: 'MANAGEMENT',
                    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
                },
            ],
            children: [
                {
                    id: 'node-prod',
                    name: 'Malaviya Nitinkumar Vishnubhai',
                    title: 'Operation Head',
                    department: 'PRODUCTION',
                    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                    teamSize: 52,
                },
                {
                    id: 'node-sales',
                    name: 'Daxini Charmi Bharatbhai',
                    title: 'Manager',
                    department: 'SALES_MARKETING',
                    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
                    teamSize: 25,
                },
                {
                    id: 'node-disp',
                    name: 'Rathod Aavesh Sazidbhai',
                    title: 'Manager',
                    department: 'DISPATCH',
                    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
                    teamSize: 9,
                },
                {
                    id: 'node-acc',
                    name: 'Raviraj Mandaliya',
                    title: 'Manager',
                    department: 'ACCOUNT',
                    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
                    teamSize: 4,
                },
                {
                    id: 'node-qcqa',
                    name: 'Jayeshkumar Premajibhai Chaudhari',
                    title: 'Manager',
                    department: 'QC_QA',
                    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                    teamSize: 3,
                },
                {
                    id: 'node-hr',
                    name: 'Riddhi Yogesh Puranik',
                    title: 'HR Executive',
                    department: 'HR _ADMIN',
                    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
                    teamSize: 3,
                },
                {
                    id: 'node-purch',
                    name: 'Deshani Nikunj Ashokbhai',
                    title: 'Manager',
                    department: 'PURCHASE',
                    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
                    teamSize: 2,
                },
                {
                    id: 'node-store',
                    name: 'Babariya Vipul Babubhai',
                    title: 'Manager',
                    department: 'STORE',
                    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
                    teamSize: 2,
                },
            ],
        };
    }
    static async getAuditLogs(companyId, options, viewerUser) {
        return await AuditService.getAuditLogs(companyId, options, viewerUser);
    }
    static async getAuditStats(companyId) {
        return await AuditService.getAuditStats(companyId);
    }
    static matchesBranch(empBranchText, branch) {
        if (!empBranchText)
            return false;
        const raw = empBranchText.toLowerCase().trim();
        const bName = branch.name.toLowerCase().trim();
        const bCode = (branch.code || '').toLowerCase().trim();
        const bCity = (branch.city || '').toLowerCase().trim();
        // Exact or normalized equals
        if (raw === bName || raw === bCode || (bCity && raw === bCity))
            return true;
        if (bName && raw.includes(bName))
            return true;
        if (bCity && bCity.length > 2 && raw.includes(bCity))
            return true;
        // City & facility alias variations:
        // 1. Bengaluru / Bangaluru / Bangalore / Bellandur
        const isBlrBranch = bCity.includes('blr') ||
            bCity.includes('bengalur') ||
            bCity.includes('bangalur') ||
            bCity.includes('bangalore') ||
            bCode.includes('BLR');
        const isBlrEmp = raw.includes('bengalur') ||
            raw.includes('bangalur') ||
            raw.includes('bangalore') ||
            raw.includes('bellandur');
        if (isBlrBranch && isBlrEmp)
            return true;
        // 2. Head Office / Rajkot / HQ / Corporate
        const isHoBranch = bName.includes('head office') ||
            bCode.includes('HQ') ||
            (bCity && bCity.includes('rajkot'));
        const isHoEmp = raw === 'hq' ||
            raw === 'ho' ||
            raw.includes('head office') ||
            raw.includes('rajkot') ||
            raw.includes('corporate');
        if (isHoBranch && isHoEmp)
            return true;
        // 3. Indore / Sanwer Road
        const isIndBranch = bCity.includes('indore') || bCode.includes('IND');
        const isIndEmp = raw.includes('indore') || raw.includes('sanwer');
        if (isIndBranch && isIndEmp)
            return true;
        // 4. Jaipur / Sitapura
        const isJaiBranch = bCity.includes('jaipur') || bCode.includes('JAI');
        const isJaiEmp = raw.includes('jaipur') || raw.includes('sitapura');
        if (isJaiBranch && isJaiEmp)
            return true;
        // 5. Pune / Bhosari
        const isPunBranch = bCity.includes('pune') || bCode.includes('PUN');
        const isPunEmp = raw.includes('pune') || raw.includes('bhosari');
        if (isPunBranch && isPunEmp)
            return true;
        // 6. Faridabad / Mathura
        const isFarBranch = bCity.includes('faridabad') || bCode.includes('FAR');
        const isFarEmp = raw.includes('faridabad') || raw.includes('mathura');
        if (isFarBranch && isFarEmp)
            return true;
        return false;
    }
    static async syncBranchEmployees(companyId, branches) {
        if (!branches || branches.length === 0)
            return;
        const employees = await prisma.employee.findMany({
            where: { companyId },
            select: { id: true, branch: true, branchId: true, workingSite: true },
        });
        const branchMap = new Map(branches.map((b) => [b.id, b]));
        for (const emp of employees) {
            if (emp.branchId && branchMap.has(emp.branchId)) {
                const canonicalBranch = branchMap.get(emp.branchId);
                const updates = {};
                if (emp.branch !== canonicalBranch.name) {
                    updates.branch = canonicalBranch.name;
                }
                if (!emp.workingSite || emp.workingSite === 'Office' || emp.workingSite === 'Plant') {
                    updates.workingSite = canonicalBranch.name;
                }
                if (Object.keys(updates).length > 0) {
                    await prisma.employee
                        .update({
                        where: { id: emp.id },
                        data: updates,
                    })
                        .catch(() => { });
                }
                continue;
            }
            const matched = branches.find((b) => this.matchesBranch(emp.branch, b));
            if (matched) {
                await prisma.employee
                    .update({
                    where: { id: emp.id },
                    data: {
                        branchId: matched.id,
                        branch: matched.name,
                        workingSite: matched.name,
                        weeklyOff: matched.weeklyOff || 'Sunday',
                    },
                })
                    .catch(() => { });
            }
        }
    }
    static async getBranches(companyId) {
        let branches = await prisma.branch.findMany({
            where: { companyId },
            include: {
                _count: {
                    select: { holidays: true },
                },
            },
            orderBy: { name: 'asc' },
        });
        if (branches.length === 0) {
            await prisma.branch.createMany({
                data: [
                    {
                        companyId,
                        code: 'HQ-RAJ',
                        name: 'Head Office (Rajkot)',
                        address: 'Industrial Area, Gondal Road, Rajkot, Gujarat 360004',
                        city: 'Rajkot',
                        state: 'Gujarat',
                        timezone: 'Asia/Kolkata',
                        geofenceLat: 22.3039,
                        geofenceLng: 70.8022,
                        geofenceRadius: 300,
                        weeklyOff: 'Sunday',
                    },
                    {
                        companyId,
                        code: 'IND-RH',
                        name: 'Indore Regional Hub',
                        address: 'Sector B, Sanwer Road Industrial Area, Indore, MP 452015',
                        city: 'Indore',
                        state: 'Madhya Pradesh',
                        timezone: 'Asia/Kolkata',
                        geofenceLat: 22.7196,
                        geofenceLng: 75.8577,
                        geofenceRadius: 400,
                        weeklyOff: 'Sunday',
                    },
                    {
                        companyId,
                        code: 'JPR-RC',
                        name: 'Jaipur Regional Center',
                        address: 'Sitapura Industrial Area, Tonk Road, Jaipur, Rajasthan 302022',
                        city: 'Jaipur',
                        state: 'Rajasthan',
                        timezone: 'Asia/Kolkata',
                        geofenceLat: 26.7758,
                        geofenceLng: 75.8456,
                        geofenceRadius: 350,
                        weeklyOff: 'Sunday',
                    },
                    {
                        companyId,
                        code: 'PUN-OF',
                        name: 'Pune Operations Facility',
                        address: 'Bhosari Industrial Estate, PCMC, Pune, Maharashtra 411026',
                        city: 'Pune',
                        state: 'Maharashtra',
                        timezone: 'Asia/Kolkata',
                        geofenceLat: 18.6279,
                        geofenceLng: 73.8471,
                        geofenceRadius: 300,
                        weeklyOff: 'Sunday',
                    },
                    {
                        companyId,
                        code: 'BLR-TC',
                        name: 'Bangaluru Tech Center',
                        address: 'Tower 4, Outer Ring Road, Bellandur, Bengaluru, Karnataka 560103',
                        city: 'Bangaluru',
                        state: 'Karnataka',
                        timezone: 'Asia/Kolkata',
                        geofenceLat: 12.9279,
                        geofenceLng: 77.6271,
                        geofenceRadius: 250,
                        weeklyOff: 'Sunday',
                    },
                    {
                        companyId,
                        code: 'FBD-ND',
                        name: 'Faridabad North Depot',
                        address: 'Mathura Road Industrial Zone, Faridabad, Haryana 121003',
                        city: 'Faridabad',
                        state: 'Haryana',
                        timezone: 'Asia/Kolkata',
                        geofenceLat: 28.4089,
                        geofenceLng: 77.3178,
                        geofenceRadius: 350,
                        weeklyOff: 'Sunday',
                    },
                ],
            });
            branches = await prisma.branch.findMany({
                where: { companyId },
                include: {
                    _count: {
                        select: { holidays: true },
                    },
                },
                orderBy: { name: 'asc' },
            });
        }
        // Auto-sync employee branch linkages & weekoffs
        await this.syncBranchEmployees(companyId, branches);
        // Filter to active workforce only: excludes terminated and post-resignation personnel
        const activeBranchCounts = await prisma.employee.groupBy({
            by: ['branchId'],
            where: {
                companyId,
                status: { in: ['active', 'probation', 'notice'] },
                branchId: { not: null },
            },
            _count: { id: true },
        });
        const countMap = new Map(activeBranchCounts.map((c) => [c.branchId, c._count.id]));
        return branches.map((b) => ({
            id: b.id,
            code: b.code,
            name: b.name,
            address: b.address,
            city: b.city,
            state: b.state,
            country: b.country,
            timezone: b.timezone,
            geofenceLat: b.geofenceLat,
            geofenceLng: b.geofenceLng,
            geofenceRadius: b.geofenceRadius,
            status: b.status,
            weeklyOff: b.weeklyOff || 'Sunday',
            employeeCount: countMap.get(b.id) || 0,
            holidayCount: b._count.holidays,
            createdAt: b.createdAt.toISOString(),
        }));
    }
    static async createBranch(companyId, payload) {
        const existing = await prisma.branch.findFirst({
            where: {
                companyId,
                OR: [
                    { code: payload.code.toUpperCase().trim() },
                    { name: payload.name.trim() },
                ],
            },
        });
        if (existing) {
            throw new Error(`A branch with code "${payload.code}" or name "${payload.name}" already exists.`);
        }
        let normalizedWeeklyOff = 'Sunday';
        if (payload.weeklyOff && typeof payload.weeklyOff === 'string') {
            const raw = payload.weeklyOff.trim();
            normalizedWeeklyOff = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
        }
        return await prisma.branch.create({
            data: {
                companyId,
                code: payload.code.toUpperCase().trim(),
                name: payload.name.trim(),
                address: payload.address || null,
                city: payload.city || null,
                state: payload.state || null,
                timezone: payload.timezone || 'Asia/Kolkata',
                geofenceLat: payload.geofenceLat ? Number(payload.geofenceLat) : null,
                geofenceLng: payload.geofenceLng ? Number(payload.geofenceLng) : null,
                geofenceRadius: payload.geofenceRadius ? Number(payload.geofenceRadius) : 250,
                weeklyOff: normalizedWeeklyOff,
            },
        });
    }
    static async updateBranch(companyId, branchId, payload) {
        const branch = await prisma.branch.findFirst({
            where: { id: branchId, companyId },
        });
        if (!branch) {
            throw new Error('Branch location not found.');
        }
        const updateData = {};
        if (payload.name !== undefined)
            updateData.name = payload.name.trim();
        if (payload.code !== undefined)
            updateData.code = payload.code.toUpperCase().trim();
        if (payload.address !== undefined)
            updateData.address = payload.address;
        if (payload.city !== undefined)
            updateData.city = payload.city;
        if (payload.state !== undefined)
            updateData.state = payload.state;
        if (payload.timezone !== undefined)
            updateData.timezone = payload.timezone;
        if (payload.geofenceLat !== undefined)
            updateData.geofenceLat = payload.geofenceLat ? Number(payload.geofenceLat) : null;
        if (payload.geofenceLng !== undefined)
            updateData.geofenceLng = payload.geofenceLng ? Number(payload.geofenceLng) : null;
        if (payload.geofenceRadius !== undefined)
            updateData.geofenceRadius = payload.geofenceRadius ? Number(payload.geofenceRadius) : 250;
        if (payload.status !== undefined)
            updateData.status = payload.status;
        let newWeeklyOff = undefined;
        if (payload.weeklyOff !== undefined && payload.weeklyOff.trim() !== '') {
            const cleanOff = payload.weeklyOff.trim();
            const capitalized = cleanOff.charAt(0).toUpperCase() + cleanOff.slice(1).toLowerCase();
            updateData.weeklyOff = capitalized;
            newWeeklyOff = capitalized;
        }
        const updated = await prisma.branch.update({
            where: { id: branchId },
            data: updateData,
        });
        // When weeklyOff is updated, synchronize all employees belonging to this branch so their weekoff is respected
        let syncedEmployeesCount = 0;
        if (newWeeklyOff) {
            const result = await prisma.employee.updateMany({
                where: {
                    companyId,
                    OR: [
                        { branchId },
                        { branch: branch.name },
                        ...(payload.name && payload.name !== branch.name ? [{ branch: payload.name }] : []),
                    ],
                },
                data: {
                    weeklyOff: newWeeklyOff,
                },
            });
            syncedEmployeesCount = result.count;
        }
        return {
            ...updated,
            syncedEmployeesCount,
        };
    }
    static async deleteBranch(companyId, branchId) {
        const branch = await prisma.branch.findFirst({
            where: { id: branchId, companyId },
        });
        if (!branch) {
            throw new Error('Branch location not found.');
        }
        // Safely unlink all employees assigned to this branch
        await prisma.employee.updateMany({
            where: { branchId, companyId },
            data: {
                branchId: null,
                branch: 'Unassigned',
            },
        });
        // Clean up holidays linked explicitly to this branch
        await prisma.holiday.deleteMany({
            where: { branchId, companyId },
        });
        // Delete the branch record
        await prisma.branch.delete({
            where: { id: branchId },
        });
        return { success: true, message: `Branch "${branch.name}" successfully deleted.` };
    }
    static async getBranchEmployees(companyId, branchId) {
        const branch = await prisma.branch.findFirst({
            where: { id: branchId, companyId },
        });
        if (!branch) {
            throw new Error('Branch location not found.');
        }
        // Ensure all employees are synced with canonical branches
        const allBranches = await prisma.branch.findMany({ where: { companyId } });
        await this.syncBranchEmployees(companyId, allBranches);
        // Strictly filter to active workforce matching this branch
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                branchId: branch.id,
                status: { in: ['active', 'probation', 'notice'] },
            },
            include: {
                user: {
                    select: {
                        name: true,
                        email: true,
                        avatar: true,
                        role: true,
                        status: true,
                    },
                },
            },
            orderBy: { user: { name: 'asc' } },
        });
        return employees.map((emp) => ({
            id: emp.id,
            employee_code: emp.employeeCode,
            name: emp.user.name,
            email: emp.user.email,
            avatar: sanitizeAvatarUrl(emp.user.avatar, emp.id, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'),
            department: emp.department,
            designation: emp.designation,
            branch: emp.branch || branch.name,
            branchId: emp.branchId || branch.id,
            phone: emp.phone || '+91 98765 43210',
            shift: emp.shift,
            status: emp.status,
            weeklyOff: emp.weeklyOff || branch.weeklyOff || 'Sunday',
            allowMobilePunch: Boolean(emp.allowMobilePunch),
            role: emp.user.role.name,
            joining_date: emp.joiningDate.toISOString().split('T')[0],
        }));
    }
    static async getDesignations(companyId) {
        let designations = await prisma.designation.findMany({
            where: { companyId },
            include: {
                department: true,
                _count: { select: { employees: true } },
            },
            orderBy: { title: 'asc' },
        });
        if (designations.length === 0) {
            const depts = await prisma.department.findMany({ where: { companyId } });
            const deptMap = new Map(depts.map((d) => [d.code, d.id]));
            await prisma.designation.createMany({
                data: [
                    { companyId, code: 'DES-DIR', title: 'MANAGING DIRECTOR', level: 1 },
                    { companyId, code: 'DES-OPHEAD', title: 'OPERATION HEAD', departmentId: deptMap.get('PROD'), level: 2 },
                    { companyId, code: 'DES-MGR', title: 'DEPARTMENT MANAGER', level: 3 },
                    { companyId, code: 'DES-SREXEC', title: 'SR EXECUTIVE', level: 4 },
                    { companyId, code: 'DES-EXEC', title: 'OFFICE EXECUTIVE', level: 5 },
                    { companyId, code: 'DES-ENG', title: 'DEVELOPMENT ENGINEER', departmentId: deptMap.get('NPD'), level: 5 },
                    { companyId, code: 'DES-QC', title: 'QUALITY ANALYST', departmentId: deptMap.get('QC_QA'), level: 5 },
                    { companyId, code: 'DES-SUPV', title: 'PRODUCTION SUPERVISOR', departmentId: deptMap.get('PROD'), level: 6 },
                    { companyId, code: 'DES-OPR', title: 'CNC OPERATOR', departmentId: deptMap.get('PROD'), level: 7 },
                ],
            });
            designations = await prisma.designation.findMany({
                where: { companyId },
                include: {
                    department: true,
                    _count: { select: { employees: true } },
                },
                orderBy: { title: 'asc' },
            });
        }
        return designations.map((d) => ({
            id: d.id,
            code: d.code,
            title: d.title,
            level: d.level,
            departmentId: d.departmentId,
            departmentName: d.department?.name || 'General',
            employeeCount: d._count.employees,
            status: d.status,
            createdAt: d.createdAt.toISOString(),
        }));
    }
    static async createDesignation(companyId, payload) {
        return await prisma.designation.create({
            data: {
                companyId,
                code: payload.code.toUpperCase().trim(),
                title: payload.title.trim(),
                departmentId: payload.departmentId || null,
                level: payload.level || 5,
                description: payload.description,
            },
        });
    }
    static settingsStore = {};
    static async getSettings(companyId) {
        const persisted = await CompanyPolicyService.getSettingValue(companyId, 'SYSTEM_ADMIN_SETTINGS');
        const workerPolicy = await CompanyPolicyService.getWorkerPolicy(companyId);
        if (persisted) {
            const merged = { ...persisted, workerPolicy };
            this.settingsStore[companyId] = merged;
            return merged;
        }
        if (this.settingsStore[companyId]) {
            return { ...this.settingsStore[companyId], workerPolicy };
        }
        const company = await prisma.company.findUnique({ where: { id: companyId } });
        const defaults = {
            generalConfig: {
                companyName: (company?.name && company.name !== 'CMK Enterprise HQ') ? company.name : 'CMK ELECTRO POWER PVT LTD',
                cinNumber: 'U72200GJ2022PTC158921',
                gstinNumber: '24AABCP1234F1Z5',
                defaultCurrency: 'INR (₹)',
                timezone: 'Asia/Kolkata (IST, UTC+05:30)',
                workWeek: '6_days',
                shiftStart: '09:30 AM',
                shiftEnd: '06:30 PM',
                hqAddress: 'Survey No. 150, Plot no. 11, J K Industrial, Lothda, Kotda Sangani State Highway, Rajkot, Gujarat - 360002',
                contactNo: '9512700227',
                email: 'hr@cmkindia.com',
                website: 'www.cmkelectropower.com',
            },
            securityConfig: {
                enforce2FA: true,
                strictPasswordPolicy: true,
                sessionTimeoutMins: '30',
                geofenceRadiusMeters: '250',
                geofenceEnabled: true,
                ssoGoogleEnabled: true,
                ssoOktaEnabled: false,
                ipAllowlisting: true,
                allowedIPs: '103.24.120.0/24, 192.168.1.0/24',
                auditLogRetentionYears: '3',
            },
            notificationConfig: {
                emailPunchDiscrepancy: true,
                slackLeaveAlerts: true,
                autoEscalateLeaveHours: '48',
                payrollReminderDays: '3',
                broadcastBirthdays: true,
                broadcastWorkAnniversaries: true,
                notifyLateMarks: true,
            },
            workerPolicy,
        };
        this.settingsStore[companyId] = defaults;
        return defaults;
    }
    static async updateSettings(companyId, settings, adminUser) {
        const existing = await this.getSettings(companyId);
        const { workerPolicy: workerPolicyPatch, ...otherSettings } = settings || {};
        const nextAdminSettings = {
            ...existing,
            ...otherSettings,
        };
        delete nextAdminSettings.workerPolicy;
        this.settingsStore[companyId] = nextAdminSettings;
        await CompanyPolicyService.setSettingValue(companyId, 'SYSTEM_ADMIN_SETTINGS', nextAdminSettings, adminUser?.id).catch(() => { });
        let updatedWorkerPolicy = existing.workerPolicy;
        if (workerPolicyPatch && typeof workerPolicyPatch === 'object') {
            updatedWorkerPolicy = await CompanyPolicyService.updateWorkerPolicy(companyId, workerPolicyPatch, adminUser);
        }
        if (settings.generalConfig?.companyName) {
            await prisma.company.update({
                where: { id: companyId },
                data: { name: settings.generalConfig.companyName },
            }).catch(() => { });
        }
        if (adminUser) {
            await AuditService.record({
                companyId,
                actor: adminUser,
                event: 'system.settings_updated',
                category: 'administration',
                action: 'settings_update',
                summary: `Updated system configuration (${Object.keys(settings).join(', ')})`,
                result: 'success',
                source: 'ui',
                payload: {
                    updatedCategories: Object.keys(settings),
                    timestamp: new Date().toISOString(),
                },
            }).catch(() => { });
        }
        return {
            ...nextAdminSettings,
            workerPolicy: updatedWorkerPolicy,
        };
    }
}
