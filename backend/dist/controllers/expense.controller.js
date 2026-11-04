import { prisma } from '../config/prisma.js';
import { ExpenseService } from '../services/expense.service.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
import { getAuthorizedEmployeeScope } from '../utils/teamScope.js';
export class ExpenseController {
    static async getClaims(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getAuthorizedEmployeeScope(req.user);
            let employeeIds = undefined;
            if (req.query.employeeId) {
                const resolved = (await resolveEmployeeId(companyId, req.query.employeeId)) || req.query.employeeId;
                if (!scope.isEmployeeAuthorized(resolved, { allowSelf: true })) {
                    return sendForbidden(res, 'Access denied: You are not authorized to view this employee expense claims.');
                }
                employeeIds = resolved;
            }
            else if (scope.isCompanyWide) {
                employeeIds = undefined;
            }
            else if (scope.isManager) {
                // Manager views claims from direct reporting team + self
                employeeIds = [...scope.teamEmployeeIds, ...(scope.employeeId ? [scope.employeeId] : [])];
            }
            else {
                employeeIds = scope.employeeId ? [scope.employeeId] : [];
            }
            const { status, category, search, page, limit, paginated } = req.query;
            const claims = await ExpenseService.getClaims(companyId, employeeIds, {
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
            const claim = await ExpenseService.submitClaim(companyId, employeeId, req.body, req.user);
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
            const scope = await getAuthorizedEmployeeScope(req.user);
            const claim = await prisma.expenseClaim.findUnique({
                where: { id: claimId },
                select: { id: true, employeeId: true, companyId: true },
            });
            if (!claim || claim.companyId !== companyId) {
                return sendError(res, 'Expense claim not found', 404);
            }
            if (scope.isManager && !scope.isCompanyWide) {
                if (claim.employeeId === scope.employeeId) {
                    return sendForbidden(res, 'You cannot approve your own expense claim.');
                }
                if (!scope.isEmployeeAuthorized(claim.employeeId, { allowSelf: false })) {
                    return sendForbidden(res, 'Access denied: You can only approve expense claims for your direct reports.');
                }
            }
            else if (!scope.isCompanyWide) {
                return sendForbidden(res, 'Access denied: You are not authorized to update expense claims.');
            }
            const updated = await ExpenseService.updateClaimStatus(companyId, claimId, status);
            return sendSuccess(res, updated, `Expense claim marked as ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update expense claim status', 500, error.message);
        }
    }
}
