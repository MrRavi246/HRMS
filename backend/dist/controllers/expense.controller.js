import { ExpenseService } from '../services/expense.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
export class ExpenseController {
    static async getClaims(req, res) {
        try {
            const companyId = req.user.companyId;
            const isElevated = ['super_admin', 'hr_manager'].includes(req.user.role);
            // Non-elevated users can strictly only view their own expense claims
            const target = isElevated
                ? req.query.employeeId
                : (req.user.employee?.id || req.user.id);
            const employeeId = target ? ((await resolveEmployeeId(companyId, target)) || target) : undefined;
            const { status, category, search, page, limit, paginated } = req.query;
            const claims = await ExpenseService.getClaims(companyId, employeeId, {
                status,
                category,
                search,
                page,
                limit,
                paginated,
            });
            return sendSuccess(res, claims, 'Expense claims retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch expense claims', 500, error.message);
        }
    }
    static async submit(req, res) {
        try {
            const companyId = req.user.companyId;
            const isElevated = ['super_admin', 'hr_manager'].includes(req.user.role);
            // Non-elevated users can strictly only submit expense claims for themselves
            const target = isElevated && req.body.employeeId
                ? req.body.employeeId
                : (req.user.employee?.id || req.user.id);
            const employeeId = await resolveEmployeeId(companyId, target);
            if (!employeeId) {
                return sendError(res, 'No employee record linked to account', 400);
            }
            const claim = await ExpenseService.submitClaim(companyId, employeeId, req.body);
            return sendSuccess(res, claim, 'Expense claim voucher submitted successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to submit expense claim', 500, error.message);
        }
    }
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const claimId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            const updated = await ExpenseService.updateClaimStatus(companyId, claimId, status);
            return sendSuccess(res, updated, `Expense claim marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update expense claim status', 500, error.message);
        }
    }
}
