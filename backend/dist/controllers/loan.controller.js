import { LoanService } from '../services/loan.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class LoanController {
    static async getLoans(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = req.user.role === 'employee' ? req.user.employee?.id : req.query.employeeId;
            const status = req.query.status;
            const loans = await LoanService.getLoans(companyId, { employeeId, status });
            return sendSuccess(res, loans, 'Loans and advances retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch loans', 500, error.message);
        }
    }
    static async apply(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = req.user.employee?.id || req.body.employeeId;
            if (!employeeId) {
                return sendError(res, 'Employee ID is required to apply for a loan', 400);
            }
            const loan = await LoanService.applyLoan(companyId, {
                employeeId,
                loanType: req.body.loanType,
                amount: Number(req.body.amount),
                tenureMonths: Number(req.body.tenureMonths),
                reason: req.body.reason,
            });
            return sendSuccess(res, loan, 'Loan application submitted successfully for review', 201);
        }
        catch (error) {
            if (error.message === 'ACTIVE_LOAN_EXISTS') {
                return sendError(res, 'Employee already has an active running loan with outstanding balance', 400);
            }
            return sendError(res, 'Failed to submit loan application', 500, error.message);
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
