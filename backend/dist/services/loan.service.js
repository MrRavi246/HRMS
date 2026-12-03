import { prisma } from '../config/prisma.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
import { buildLoanInstallmentSchedule } from './payrollLoan.helper.js';
import { getCurrentISTPeriodKey } from '../utils/workerPolicy.js';
import { PayrollService } from './payroll.service.js';
export class LoanService {
    /**
     * Get all loans with robust filtering and search
     */
    static async getLoans(companyId, filters) {
        try {
            const where = {};
            if (companyId) {
                where.companyId = companyId;
            }
            if (filters?.employeeId && filters.employeeId !== 'undefined' && filters.employeeId !== 'all') {
                const resolved = await resolveEmployeeId(companyId, filters.employeeId);
                where.employeeId = resolved || filters.employeeId;
            }
            if (filters?.status && filters.status !== 'undefined' && filters.status !== 'all') {
                where.status = filters.status;
            }
            if (filters?.loanType && filters.loanType !== 'undefined' && filters.loanType !== 'all') {
                where.loanType = filters.loanType;
            }
            if (filters?.search && filters.search.trim()) {
                const q = filters.search.trim();
                where.OR = [
                    { employee: { employeeCode: { contains: q } } },
                    { employee: { user: { name: { contains: q } } } },
                    { reason: { contains: q } },
                    { loanType: { contains: q } },
                ];
            }
            const loans = await prisma.loan.findMany({
                where,
                include: {
                    employee: {
                        include: {
                            user: {
                                select: { name: true, email: true, avatar: true },
                            },
                        },
                    },
                    repayments: {
                        orderBy: { createdAt: 'desc' },
                        take: 24,
                    },
                },
                orderBy: { createdAt: 'desc' },
            });
            return loans.map((l) => {
                let disbursedDateStr = null;
                if (l.disbursedDate) {
                    const d = new Date(l.disbursedDate);
                    disbursedDateStr = isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
                }
                let createdAtStr = new Date().toISOString();
                if (l.createdAt) {
                    const c = new Date(l.createdAt);
                    createdAtStr = isNaN(c.getTime()) ? new Date().toISOString() : c.toISOString();
                }
                const isEmpActive = l.employee ? l.employee.status === 'active' : false;
                const empStatusTag = l.employee ? l.employee.status : 'inactive';
                return {
                    id: l.id,
                    employeeId: l.employeeId,
                    employeeName: l.employee?.user?.name || l.employee?.employeeCode || 'Former Employee',
                    employeeCode: l.employee?.employeeCode || 'N/A',
                    department: l.employee?.department || 'Operations',
                    designation: l.employee?.designation || 'Staff',
                    employeeStatus: empStatusTag,
                    isEmployeeActive: isEmpActive,
                    avatar: l.employee?.user?.avatar || null,
                    loanType: l.loanType || 'personal',
                    amount: Number(l.amount || 0),
                    monthlyEmi: Number(l.monthlyEmi || 0),
                    tenureMonths: Number(l.tenureMonths || 0),
                    paidMonths: Number(l.paidMonths || 0),
                    deferredMonths: Number(l.deferredMonths || 0),
                    totalPaid: Number(l.totalPaid || 0),
                    balanceAmount: Number(l.balanceAmount !== undefined && l.balanceAmount !== null ? l.balanceAmount : Math.max(0, Number(l.amount || 0) - Number(l.totalPaid || 0))),
                    status: l.status || 'pending',
                    disbursedDate: disbursedDateStr,
                    reason: l.reason || '',
                    createdAt: createdAtStr,
                    repaymentsCount: Array.isArray(l.repayments) ? l.repayments.length : 0,
                    recentRepayments: Array.isArray(l.repayments) ? l.repayments : [],
                };
            });
        }
        catch (err) {
            console.error('[LoanService.getLoans] Error fetching loans:', err?.message || err);
            throw new Error(err?.message || 'Failed to retrieve loans portfolio');
        }
    }
    /**
     * Get single loan details with complete repayment schedule
     */
    static async getLoanById(companyId, loanId) {
        const loan = await prisma.loan.findFirst({
            where: { id: loanId, companyId },
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true, avatar: true } },
                    },
                },
                repayments: {
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
        if (!loan)
            return null;
        return {
            id: loan.id,
            employeeId: loan.employeeId,
            employeeName: loan.employee?.user?.name || 'Staff Member',
            employeeCode: loan.employee?.employeeCode || 'N/A',
            department: loan.employee?.department || 'Operations',
            avatar: loan.employee?.user?.avatar || null,
            loanType: loan.loanType,
            amount: Number(loan.amount),
            monthlyEmi: Number(loan.monthlyEmi),
            tenureMonths: Number(loan.tenureMonths),
            paidMonths: Number(loan.paidMonths),
            deferredMonths: Number(loan.deferredMonths || 0),
            totalPaid: Number(loan.totalPaid),
            balanceAmount: Number(loan.balanceAmount),
            status: loan.status,
            disbursedDate: loan.disbursedDate ? new Date(loan.disbursedDate).toISOString().split('T')[0] : null,
            reason: loan.reason || '',
            createdAt: loan.createdAt ? new Date(loan.createdAt).toISOString() : new Date().toISOString(),
            repayments: loan.repayments.map((r) => ({
                id: r.id,
                amount: Number(r.amount),
                deductedMonth: r.deductedMonth,
                periodKey: r.periodKey || null,
                status: r.status || 'recovered',
                payslipId: r.payslipId,
                createdAt: r.createdAt.toISOString(),
            })),
        };
    }
    /**
     * Returns month-by-month loan installment schedule (recovered, deferred, pending, future)
     * for GET /loans/:id/installments.
     */
    static async getInstallmentSchedule(companyId, loanId) {
        const loan = await prisma.loan.findFirst({
            where: { id: loanId, companyId },
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true } },
                    },
                },
                repayments: {
                    orderBy: [{ periodKey: 'asc' }, { createdAt: 'asc' }],
                },
            },
        });
        if (!loan)
            return null;
        const currentPeriod = getCurrentISTPeriodKey();
        const schedule = buildLoanInstallmentSchedule(loan, currentPeriod);
        return {
            loanId: loan.id,
            employeeId: loan.employeeId,
            employeeCode: loan.employee?.employeeCode || 'N/A',
            employeeName: loan.employee?.user?.name || 'Employee',
            loanType: loan.loanType,
            amount: Number(loan.amount),
            monthlyEmi: Number(loan.monthlyEmi),
            tenureMonths: Number(loan.tenureMonths),
            paidMonths: Number(loan.paidMonths),
            deferredMonths: schedule.deferredMonths,
            effectiveTenureMonths: schedule.effectiveTenureMonths,
            totalPaid: Number(loan.totalPaid),
            balanceAmount: Number(loan.balanceAmount),
            status: loan.status,
            installments: schedule.installments,
        };
    }
    /**
     * Apply for a new loan or salary advance (Issued by HR / Admin)
     */
    static async applyLoan(companyId, input) {
        const { employeeId: rawEmpId, loanType = 'personal', amount, tenureMonths, monthlyEmi: customEmi, status: requestedStatus = 'active', reason, disbursedDate, } = input;
        if (amount <= 0 || tenureMonths <= 0) {
            throw new Error('INVALID_LOAN_TERMS');
        }
        const employeeId = (await resolveEmployeeId(companyId, rawEmpId)) || rawEmpId;
        // Verify employee exists in company
        const employee = await prisma.employee.findFirst({
            where: { id: employeeId, companyId },
            include: { user: { select: { name: true, email: true } } },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const monthlyEmi = customEmi && customEmi > 0 ? customEmi : Math.round((amount / tenureMonths) * 100) / 100;
        const finalStatus = requestedStatus === 'pending' ? 'pending' : 'active';
        const finalDisbursedDate = finalStatus === 'active' ? (disbursedDate ? new Date(disbursedDate) : new Date()) : null;
        const loan = await prisma.loan.create({
            data: {
                companyId,
                employeeId,
                loanType,
                amount,
                monthlyEmi,
                tenureMonths,
                paidMonths: 0,
                totalPaid: 0,
                balanceAmount: amount,
                status: finalStatus,
                disbursedDate: finalDisbursedDate,
                reason,
            },
            include: {
                employee: {
                    include: {
                        user: {
                            select: { name: true, email: true },
                        },
                    },
                },
            },
        });
        if (finalStatus === 'active') {
            const targetDt = finalDisbursedDate || new Date();
            await PayrollService.syncUnpaidPayslipIfExists(companyId, employeeId, targetDt);
        }
        return loan;
    }
    /**
     * Update monthly EMI deduction for an active loan
     */
    static async updateLoanEmi(companyId, loanId, monthlyEmi) {
        const loan = await prisma.loan.findFirst({
            where: { id: loanId, companyId },
        });
        if (!loan) {
            throw new Error('LOAN_NOT_FOUND');
        }
        const updated = await prisma.loan.update({
            where: { id: loanId },
            data: { monthlyEmi },
        });
        if (updated.status === 'active') {
            await PayrollService.syncUnpaidPayslipIfExists(companyId, updated.employeeId, updated.disbursedDate || new Date());
        }
        return updated;
    }
    /**
     * Approve or reject a loan application (HR / Admin)
     */
    static async updateLoanStatus(companyId, loanId, status) {
        const loan = await prisma.loan.findFirst({
            where: { id: loanId, companyId },
        });
        if (!loan) {
            throw new Error('LOAN_NOT_FOUND');
        }
        const updateData = { status };
        if (status === 'active' && !loan.disbursedDate) {
            updateData.disbursedDate = new Date();
        }
        const updated = await prisma.loan.update({
            where: { id: loanId },
            data: updateData,
        });
        return updated;
    }
    /**
     * Delete / Cancel a loan record
     */
    static async deleteLoan(companyId, loanId) {
        const loan = await prisma.loan.findFirst({
            where: { id: loanId, companyId },
        });
        if (!loan) {
            throw new Error('LOAN_NOT_FOUND');
        }
        // Cascade delete any recorded repayments
        await prisma.loanRepayment.deleteMany({
            where: { loanId },
        });
        await prisma.loan.delete({
            where: { id: loanId },
        });
        return { success: true };
    }
    /**
     * Record manual repayment / lump sum settlement outside payroll
     */
    static async recordManualRepayment(companyId, loanId, amount, note) {
        const loan = await prisma.loan.findFirst({
            where: { id: loanId, companyId },
        });
        if (!loan) {
            throw new Error('LOAN_NOT_FOUND');
        }
        if (amount <= 0) {
            throw new Error('INVALID_AMOUNT');
        }
        const actualPayment = Math.min(amount, loan.balanceAmount);
        const newBalance = Math.max(0, loan.balanceAmount - actualPayment);
        const newTotalPaid = loan.totalPaid + actualPayment;
        const newPaidMonths = loan.paidMonths + 1;
        const newStatus = newBalance <= 0 ? 'completed' : loan.status;
        const repaymentMonth = note || `Manual Settlement (${new Date().toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })})`;
        const repayment = await prisma.loanRepayment.create({
            data: {
                loanId,
                amount: actualPayment,
                deductedMonth: repaymentMonth,
            },
        });
        const updatedLoan = await prisma.loan.update({
            where: { id: loanId },
            data: {
                balanceAmount: newBalance,
                totalPaid: newTotalPaid,
                paidMonths: newPaidMonths,
                status: newStatus,
            },
        });
        return { repayment, loan: updatedLoan };
    }
    /**
     * Get active loans for an employee
     */
    static async getActiveLoansForEmployee(companyId, employeeId) {
        const resolvedId = (await resolveEmployeeId(companyId, employeeId)) || employeeId;
        return await prisma.loan.findMany({
            where: {
                companyId,
                employeeId: resolvedId,
                status: 'active',
                balanceAmount: { gt: 0 },
            },
        });
    }
    /**
     * Record monthly EMI repayment from payroll execution
     */
    static async recordRepayment(loanId, amount, payslipId, deductedMonth) {
        const loan = await prisma.loan.findUnique({
            where: { id: loanId },
        });
        if (!loan)
            return null;
        const actualDeduction = Math.min(amount, loan.balanceAmount);
        const newBalance = Math.max(0, loan.balanceAmount - actualDeduction);
        const newTotalPaid = loan.totalPaid + actualDeduction;
        const newPaidMonths = loan.paidMonths + 1;
        const newStatus = newBalance <= 0 ? 'completed' : 'active';
        const repayment = await prisma.loanRepayment.create({
            data: {
                loanId,
                payslipId,
                amount: actualDeduction,
                deductedMonth,
            },
        });
        await prisma.loan.update({
            where: { id: loanId },
            data: {
                balanceAmount: newBalance,
                totalPaid: newTotalPaid,
                paidMonths: newPaidMonths,
                status: newStatus,
            },
        });
        return repayment;
    }
    /**
     * Get overall loans summary and recovery health
     */
    static async getSummary(companyId) {
        const loans = await prisma.loan.findMany({
            where: { companyId },
        });
        const totalDisbursed = loans.reduce((sum, l) => sum + (l.status !== 'rejected' ? Number(l.amount || 0) : 0), 0);
        const totalRecovered = loans.reduce((sum, l) => sum + Number(l.totalPaid || 0), 0);
        const activeBalance = loans.reduce((sum, l) => sum + (l.status === 'active' ? Number(l.balanceAmount ?? Math.max(0, l.amount - l.totalPaid)) : 0), 0);
        const activeMonthlyRun = loans.reduce((sum, l) => sum + (l.status === 'active' && Number(l.balanceAmount ?? Math.max(0, l.amount - l.totalPaid)) > 0 ? Number(l.monthlyEmi || 0) : 0), 0);
        const activeLoansCount = loans.filter((l) => l.status === 'active' && Number(l.balanceAmount ?? Math.max(0, l.amount - l.totalPaid)) > 0).length;
        const pendingLoansCount = loans.filter((l) => l.status === 'pending').length;
        const completedLoansCount = loans.filter((l) => l.status === 'completed' || (l.status === 'active' && Number(l.balanceAmount ?? Math.max(0, l.amount - l.totalPaid)) <= 0)).length;
        return {
            totalDisbursed,
            totalRecovered,
            activeBalance,
            activeMonthlyRun,
            activeLoansCount,
            pendingLoansCount,
            completedLoansCount,
            totalLoansCount: loans.length,
            recoveryRate: totalDisbursed > 0 ? Math.round((totalRecovered / totalDisbursed) * 100) : 100,
        };
    }
}
