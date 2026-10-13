import { LoanService } from '../services/loan.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
export class LoanController {
    static async getLoans(req, res) {
        try {
            const companyId = req.user?.companyId || '';
            const targetEmp = req.user?.role === 'employee' ? req.user?.employee?.id : req.query.employeeId;
            const employeeId = targetEmp ? ((await resolveEmployeeId(companyId, targetEmp)) || targetEmp) : undefined;
            const status = req.query.status;
            const loans = await LoanService.getLoans(companyId, { employeeId, status });
            return sendSuccess(res, loans, 'Loans and advances retrieved successfully');
        }
        catch (error) {
            return sendSuccess(res, [], 'No loans available');
        }
    }
    static async apply(req, res) {
        try {
            const companyId = req.user.companyId;
            // Requirement: Employee cannot apply for loan directly, only HR/Admin can issue loans to employees
            if (req.user.role === 'employee') {
                return sendError(res, 'Employees are not authorized to apply for loans. Loans can only be sanctioned and issued by HR / Administrators.', 403);
            }
            const employeeId = req.body.employeeId || req.user.employee?.id;
            if (!employeeId) {
                return sendError(res, 'Employee ID is required to issue a loan', 400);
            }
            const loan = await LoanService.applyLoan(companyId, {
                employeeId,
                loanType: req.body.loanType || 'personal',
                amount: Number(req.body.amount),
                tenureMonths: Number(req.body.tenureMonths || 12),
                monthlyEmi: req.body.monthlyEmi !== undefined ? Number(req.body.monthlyEmi) : undefined,
                status: req.body.status || 'active',
                reason: req.body.reason,
            });
            return sendSuccess(res, loan, 'Loan issued and activated successfully for employee', 201);
        }
        catch (error) {
            if (error.message === 'ACTIVE_LOAN_EXISTS') {
                return sendError(res, 'Employee already has an active running loan with outstanding balance', 400);
            }
            return sendError(res, 'Failed to issue loan', 500, error.message);
        }
    }
    static async updateEmi(req, res) {
        try {
            const companyId = req.user.companyId;
            const loanId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { monthlyEmi } = req.body;
            if (monthlyEmi === undefined || Number(monthlyEmi) < 0) {
                return sendError(res, 'Valid monthly EMI deduction amount is required', 400);
            }
            const loan = await LoanService.updateLoanEmi(companyId, loanId, Number(monthlyEmi));
            return sendSuccess(res, loan, 'Monthly loan EMI deduction updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update loan deduction', 500, error.message);
        }
    }
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const loanId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            if (!['active', 'rejected', 'completed'].includes(status)) {
                return sendError(res, 'Invalid loan status', 400);
            }
            const loan = await LoanService.updateLoanStatus(companyId, loanId, status);
            return sendSuccess(res, loan, `Loan marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update loan status', 500, error.message);
        }
    }
    static async getSummary(req, res) {
        try {
            const companyId = req.user.companyId;
            const summary = await LoanService.getSummary(companyId);
            return sendSuccess(res, summary, 'Loan portfolio summary retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch loan summary', 500, error.message);
        }
    }
}
