import { prisma } from '../config/prisma.js';
export class LoanService {
    /**
     * Get all loans with filtering
     */
    static async getLoans(companyId, filters) {
        try {
            const where = {};
            if (companyId) {
                where.companyId = companyId;
            }
            if (filters?.employeeId && filters.employeeId !== 'undefined') {
                where.employeeId = filters.employeeId;
            }
            if (filters?.status && filters.status !== 'undefined') {
                where.status = filters.status;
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
                        take: 12,
                    },
                },
                orderBy: { createdAt: 'desc' },
            });
            return loans.map((l) => ({
                id: l.id,
                employeeId: l.employeeId,
                employeeName: l.employee?.user?.name || 'Unknown Employee',
                employeeCode: l.employee?.employeeCode || 'N/A',
                department: l.employee?.department || 'Operations',
                avatar: l.employee?.user?.avatar || null,
                loanType: l.loanType || 'personal',
                amount: Number(l.amount || 0),
                monthlyEmi: Number(l.monthlyEmi || 0),
                tenureMonths: Number(l.tenureMonths || 0),
                paidMonths: Number(l.paidMonths || 0),
                totalPaid: Number(l.totalPaid || 0),
                balanceAmount: Number(l.balanceAmount || 0),
                status: l.status || 'pending',
                disbursedDate: l.disbursedDate ? new Date(l.disbursedDate).toISOString().split('T')[0] : null,
                reason: l.reason || '',
                createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : new Date().toISOString(),
                repaymentsCount: Array.isArray(l.repayments) ? l.repayments.length : 0,
                recentRepayments: Array.isArray(l.repayments) ? l.repayments : [],
            }));
        }
        catch (err) {
            console.error('[LoanService.getLoans] Fallback empty list:', err?.message || err);
            return [];
        }
    }
    /**
     * Apply for a new loan or salary advance (Issued by HR)
     */
    static async applyLoan(companyId, input) {
        const { employeeId, loanType = 'personal', amount, tenureMonths, monthlyEmi: customEmi, status: requestedStatus = 'active', reason } = input;
        if (amount <= 0 || tenureMonths <= 0) {
            throw new Error('INVALID_LOAN_TERMS');
        }
        // Check if employee already has an active loan
        const existingActive = await prisma.loan.findFirst({
            where: {
                companyId,
                employeeId,
                status: 'active',
                balanceAmount: { gt: 0 },
            },
        });
        if (existingActive) {
            throw new Error('ACTIVE_LOAN_EXISTS');
        }
        const monthlyEmi = customEmi && customEmi > 0 ? customEmi : Math.round((amount / tenureMonths) * 100) / 100;
        const finalStatus = requestedStatus === 'pending' ? 'pending' : 'active';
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
                disbursedDate: finalStatus === 'active' ? new Date() : null,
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
     * Get active loan for an employee to deduct in monthly payroll
     */
    static async getActiveLoanForEmployee(companyId, employeeId) {
        return await prisma.loan.findFirst({
            where: {
                companyId,
                employeeId,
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
     * Get employee loans summary
     */
    static async getSummary(companyId) {
        const loans = await prisma.loan.findMany({
            where: { companyId },
        });
        const totalDisbursed = loans.reduce((sum, l) => sum + (l.status !== 'rejected' ? l.amount : 0), 0);
        const totalRecovered = loans.reduce((sum, l) => sum + l.totalPaid, 0);
        const activeBalance = loans.reduce((sum, l) => sum + (l.status === 'active' ? l.balanceAmount : 0), 0);
        const activeLoansCount = loans.filter((l) => l.status === 'active').length;
        const pendingLoansCount = loans.filter((l) => l.status === 'pending').length;
        return {
            totalDisbursed,
            totalRecovered,
            activeBalance,
            activeLoansCount,
            pendingLoansCount,
        };
    }
}
