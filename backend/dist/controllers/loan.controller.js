import { LoanService } from '../services/loan.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
export class LoanController {
    static async getLoans(req, res) {
        try {
            const companyId = req.user?.companyId || '';
            const isManagement = ['super_admin', 'hr_manager', 'admin'].includes(req.user?.role || '');
            const queryEmp = req.query.employeeId;
            const targetEmp = (!isManagement && req.user?.role === 'employee') ? req.user?.employee?.id : queryEmp;
            const employeeId = targetEmp && targetEmp !== 'all' && targetEmp !== 'undefined'
                ? ((await resolveEmployeeId(companyId, targetEmp)) || targetEmp)
                : undefined;
            const status = req.query.status;
            const loanType = req.query.loanType;
            const search = req.query.search;
            const loans = await LoanService.getLoans(companyId, { employeeId, status, loanType, search });
            return sendSuccess(res, loans, 'Loans and advances retrieved successfully');
        }
        catch (error) {
            console.error('[LoanController.getLoans] Error:', error);
            return sendError(res, error.message || 'Failed to retrieve loans and advances', 500);
        }
    }
    static async getLoanById(req, res) {
        try {
            const companyId = req.user.companyId;
            const loanId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const loan = await LoanService.getLoanById(companyId, loanId);
            if (!loan) {
                return sendError(res, 'Loan record not found', 404);
            }
            // Employees can only view their own loans
            if (req.user.role === 'employee' && loan.employeeId !== req.user.employee?.id) {
                return sendError(res, 'Access denied', 403);
            }
            return sendSuccess(res, loan, 'Loan details retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch loan details', 500, error.message);
        }
    }
    static async getInstallments(req, res) {
        try {
            const companyId = req.user.companyId;
            const loanId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const schedule = await LoanService.getInstallmentSchedule(companyId, loanId);
            if (!schedule) {
                return sendError(res, 'Loan record not found', 404);
            }
            if (req.user.role === 'employee' && schedule.employeeId !== req.user.employee?.id) {
                return sendError(res, 'Access denied', 403);
            }
            return sendSuccess(res, schedule, 'Loan installment schedule retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch loan installment schedule', 500, error.message);
        }
    }
    static async apply(req, res) {
        try {
            const companyId = req.user.companyId;
            // Requirement: Employee cannot apply for loan directly, only HR/Admin can issue loans to employees
            if (req.user.role === 'employee') {
                return sendError(res, 'Employees are not authorized to apply for loans directly. Loans must be sanctioned and issued by HR / Administrators.', 403);
            }
            const rawEmp = req.body.employeeId || req.user.employee?.id;
            if (!rawEmp) {
                return sendError(res, 'Employee ID is required to issue a loan', 400);
            }
            const employeeId = (await resolveEmployeeId(companyId, rawEmp)) || rawEmp;
            const loan = await LoanService.applyLoan(companyId, {
                employeeId,
                loanType: req.body.loanType || 'personal',
                amount: Number(req.body.amount),
                tenureMonths: Number(req.body.tenureMonths || 12),
                monthlyEmi: req.body.monthlyEmi !== undefined ? Number(req.body.monthlyEmi) : undefined,
                status: req.body.status || 'active',
                reason: req.body.reason,
                disbursedDate: req.body.disbursedDate,
            });
            return sendSuccess(res, loan, 'Loan issued and activated successfully for employee', 201);
        }
        catch (error) {
            if (error.message === 'ACTIVE_LOAN_EXISTS') {
                return sendError(res, 'Employee already has an active running loan with outstanding balance', 400);
            }
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendError(res, 'Selected employee could not be found in current organization', 404);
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
            if (!['active', 'rejected', 'completed', 'pending'].includes(status)) {
                return sendError(res, 'Invalid loan status', 400);
            }
            const loan = await LoanService.updateLoanStatus(companyId, loanId, status);
            return sendSuccess(res, loan, `Loan marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update loan status', 500, error.message);
        }
    }
    static async deleteLoan(req, res) {
        try {
            const companyId = req.user.companyId;
            const loanId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            await LoanService.deleteLoan(companyId, loanId);
            return sendSuccess(res, { deleted: true }, 'Loan record cancelled and deleted successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to delete loan', 500, error.message);
        }
    }
    static async manualRepayment(req, res) {
        try {
            const companyId = req.user.companyId;
            const loanId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { amount, note } = req.body;
            if (!amount || Number(amount) <= 0) {
                return sendError(res, 'A valid repayment amount greater than 0 is required', 400);
            }
            const result = await LoanService.recordManualRepayment(companyId, loanId, Number(amount), note);
            return sendSuccess(res, result, 'Repayment recorded and balance updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to record loan repayment', 500, error.message);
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
