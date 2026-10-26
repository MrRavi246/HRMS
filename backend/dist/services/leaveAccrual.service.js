import { prisma } from '../config/prisma.js';
import { assertBalanceInvariant } from '../utils/balanceInvariant.js';
/**
 * Returns the current date in Asia/Kolkata (IST).
 */
export function getNowIST() {
    const now = new Date();
    // IST is UTC+5:30 = 330 minutes
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 330 * 60000);
}
/**
 * Formats a Date into 'YYYY-MM' periodKey using IST.
 */
export function getPeriodKeyIST(d = getNowIST()) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}
export class LeaveAccrualService {
    /**
     * Run monthly accrual for a company or all active companies.
     * By default uses IST current year-month.
     * Idempotent: checks LeaveAccrualLog for each employee and periodKey.
     */
    static async runMonthlyAccrual(options) {
        const isDryRun = options?.isDryRun ?? false;
        const istNow = getNowIST();
        const periodKey = options?.periodKey || getPeriodKeyIST(istNow);
        const source = options?.source || 'monthly_job';
        const [yearStr, monthStr] = periodKey.split('-');
        const currentYear = parseInt(yearStr, 10);
        const currentMonth = parseInt(monthStr, 10);
        // Fetch target companies
        const companyWhere = { status: 'active' };
        if (options?.companyId) {
            companyWhere.id = options.companyId;
        }
        const companies = await prisma.company.findMany({
            where: companyWhere,
            select: { id: true, name: true },
            orderBy: { name: 'asc' },
        });
        const results = [];
        for (const company of companies) {
            const res = {
                companyId: company.id,
                companyName: company.name,
                periodKey,
                totalEligible: 0,
                creditedCount: 0,
                skippedAlreadyCredited: 0,
                skippedProbation: 0,
                skippedInactive: 0,
                errors: [],
                details: [],
            };
            // Query all employees for this company
            const employees = await prisma.employee.findMany({
                where: { companyId: company.id },
                include: {
                    user: { select: { name: true } },
                    leaveBalances: {
                        where: { year: currentYear },
                        orderBy: { createdAt: 'desc' },
                    },
                    leaveAccrualLogs: {
                        where: { periodKey },
                    },
                },
                orderBy: { employeeCode: 'asc' },
            });
            for (const emp of employees) {
                const empCode = emp.employeeCode || emp.id;
                const empName = emp.user?.name || 'Unnamed';
                // Check active status
                if (emp.status !== 'active') {
                    res.skippedInactive++;
                    continue;
                }
                // Check probation status
                const isProbation = emp.confirmationStatus === 'probation';
                if (isProbation) {
                    // If probation end date has passed, or confirmedAt has been set, they are no longer probation
                    const hasConfirmed = emp.confirmedAt && new Date(emp.confirmedAt) <= istNow;
                    if (!hasConfirmed) {
                        res.skippedProbation++;
                        res.details.push({
                            employeeId: emp.id,
                            employeeCode: empCode,
                            name: empName,
                            action: 'probation_skipped',
                            message: 'Probation employee is not eligible for paid leave accrual',
                        });
                        continue;
                    }
                }
                res.totalEligible++;
                // Check if already credited in LeaveAccrualLog
                if (emp.leaveAccrualLogs.length > 0) {
                    res.skippedAlreadyCredited++;
                    res.details.push({
                        employeeId: emp.id,
                        employeeCode: empCode,
                        name: empName,
                        action: 'already_credited',
                        message: `Already credited for ${periodKey} on ${emp.leaveAccrualLogs[0].createdAt.toISOString().split('T')[0]}`,
                    });
                    continue;
                }
                // Find existing LeaveBalance or prepare new one
                const existingBalance = emp.leaveBalances[0];
                const beforeAllocated = existingBalance?.allocated ?? 0;
                const beforeUsed = existingBalance?.used ?? 0;
                const beforePending = existingBalance?.pending ?? 0;
                const beforeRemaining = existingBalance?.remaining ?? 0;
                const creditDays = 1.5;
                const afterAllocated = Math.round((beforeAllocated + creditDays) * 10) / 10;
                const afterRemaining = Math.round((afterAllocated - beforeUsed - beforePending) * 10) / 10;
                if (isDryRun) {
                    res.creditedCount++;
                    res.details.push({
                        employeeId: emp.id,
                        employeeCode: empCode,
                        name: empName,
                        action: 'credited',
                        beforeAllocated,
                        afterAllocated,
                        beforeRemaining,
                        afterRemaining,
                        message: `[DRY RUN] Will credit +${creditDays} days for ${periodKey}`,
                    });
                    continue;
                }
                // Atomic transaction to apply accrual and log
                try {
                    await prisma.$transaction(async (tx) => {
                        let balanceId = existingBalance?.id;
                        if (!existingBalance) {
                            const newBal = await tx.leaveBalance.create({
                                data: {
                                    companyId: company.id,
                                    employeeId: emp.id,
                                    type: 'PL',
                                    name: 'Paid Leave (1.5 Days/Mo)',
                                    allocated: afterAllocated,
                                    used: beforeUsed,
                                    pending: beforePending,
                                    remaining: afterRemaining,
                                    monthlyAccrual: 1.5,
                                    year: currentYear,
                                },
                            });
                            balanceId = newBal.id;
                            assertBalanceInvariant(newBal, `Accrual New Balance ${empCode}`);
                        }
                        else {
                            const updatedBal = await tx.leaveBalance.update({
                                where: { id: existingBalance.id },
                                data: {
                                    allocated: afterAllocated,
                                    remaining: afterRemaining,
                                    updatedAt: new Date(),
                                },
                            });
                            assertBalanceInvariant(updatedBal, `Accrual Update Balance ${empCode}`);
                        }
                        // Create accrual log
                        await tx.leaveAccrualLog.create({
                            data: {
                                companyId: company.id,
                                employeeId: emp.id,
                                periodKey,
                                days: creditDays,
                                source,
                            },
                        });
                    });
                    res.creditedCount++;
                    res.details.push({
                        employeeId: emp.id,
                        employeeCode: empCode,
                        name: empName,
                        action: 'credited',
                        beforeAllocated,
                        afterAllocated,
                        beforeRemaining,
                        afterRemaining,
                    });
                }
                catch (err) {
                    const errMsg = err?.message || String(err);
                    res.errors.push({ employeeId: emp.id, employeeCode: empCode, error: errMsg });
                    res.details.push({
                        employeeId: emp.id,
                        employeeCode: empCode,
                        name: empName,
                        action: 'error',
                        message: errMsg,
                    });
                }
            }
            results.push(res);
        }
        return results;
    }
    /**
     * Carry forward remaining balance to the next year on Jan 1st.
     */
    static async carryForwardYearEnd(options) {
        const { fromYear, toYear, companyId, isDryRun, createdById } = options;
        const where = { year: fromYear };
        if (companyId)
            where.companyId = companyId;
        const oldBalances = await prisma.leaveBalance.findMany({
            where,
            include: {
                employee: { select: { id: true, employeeCode: true, status: true, confirmationStatus: true } },
            },
        });
        const results = [];
        for (const b of oldBalances) {
            if (b.employee.status !== 'active')
                continue;
            const carryOver = Math.max(0, b.remaining);
            // Check if new year balance already exists
            const existingNewYear = await prisma.leaveBalance.findFirst({
                where: {
                    employeeId: b.employeeId,
                    year: toYear,
                    type: b.type,
                },
            });
            if (existingNewYear)
                continue; // Already initialized for new year
            if (isDryRun) {
                results.push({
                    employeeId: b.employeeId,
                    employeeCode: b.employee.employeeCode,
                    carryOver,
                    action: 'would_carry_forward',
                });
                continue;
            }
            await prisma.$transaction(async (tx) => {
                const newBal = await tx.leaveBalance.create({
                    data: {
                        companyId: b.companyId,
                        employeeId: b.employeeId,
                        type: b.type,
                        name: b.name,
                        allocated: carryOver,
                        used: 0,
                        pending: 0,
                        remaining: carryOver,
                        monthlyAccrual: b.monthlyAccrual,
                        year: toYear,
                    },
                });
                await tx.leaveAdjustment.create({
                    data: {
                        companyId: b.companyId,
                        employeeId: b.employeeId,
                        leaveBalanceId: newBal.id,
                        type: 'carry_forward',
                        mode: 'set_balance',
                        beforeAllocated: 0,
                        beforeUsed: 0,
                        beforePending: 0,
                        beforeRemaining: 0,
                        afterAllocated: carryOver,
                        afterUsed: 0,
                        afterPending: 0,
                        afterRemaining: carryOver,
                        delta: carryOver,
                        reason: `Annual carry forward from year ${fromYear} (${carryOver} days)`,
                        asOfDate: new Date(`${toYear}-01-01`),
                        createdById,
                    },
                });
            });
            results.push({
                employeeId: b.employeeId,
                employeeCode: b.employee.employeeCode,
                carryOver,
                action: 'carried_forward',
            });
        }
        return results;
    }
}
