import { DARService } from '../services/dar.service.js';
import { getDarScope } from '../utils/darScope.js';
export class DARController {
    /**
     * Submit or update DAR for the authenticated employee.
     * Identity is derived STRICTLY from the authenticated user token.
     * POST /api/v1/dar/submit
     */
    static async submit(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getDarScope(req.user);
            const employeeId = scope.selfEmployeeId;
            if (!employeeId) {
                return res.status(400).json({
                    success: false,
                    message: 'Unable to identify active employee profile for DAR submission.',
                });
            }
            const { date, tasksCompleted, totalHoursWorked, summary, challenges, nextDayPlan, attachments, isDraft } = req.body;
            if (!date || (!isDraft && !summary)) {
                return res.status(400).json({
                    success: false,
                    message: 'Work date and overall summary are required to submit DAR.',
                });
            }
            const dar = await DARService.submitDAR(companyId, employeeId, {
                date,
                tasksCompleted: tasksCompleted || [],
                totalHoursWorked: totalHoursWorked ? Number(totalHoursWorked) : undefined,
                summary: summary || '',
                challenges,
                nextDayPlan,
                attachments,
                isDraft: !!isDraft,
            });
            return res.status(200).json({
                success: true,
                message: isDraft ? 'DAR saved as draft.' : 'Daily Activity Report submitted successfully.',
                data: dar,
            });
        }
        catch (error) {
            console.error('[DARController.submit] Error:', error);
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to submit DAR.',
            });
        }
    }
    /**
     * Get submitted DARs scoped to caller's role:
     * - Employee: sees ONLY their own DARs
     * - Department Manager: sees team members + own DARs
     * - HR / Super Admin: company-wide
     * GET /api/v1/dar
     */
    static async getAll(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getDarScope(req.user);
            const { date, department, employeeId, status, scope: queryScope, startDate, endDate, search, page, limit } = req.query;
            let allowedEmployeeIds = null;
            let targetEmployeeId = employeeId;
            if (scope.kind === 'self') {
                // Regular employees can ONLY see their own DARs
                if (targetEmployeeId && targetEmployeeId !== scope.selfEmployeeId) {
                    return res.status(403).json({
                        success: false,
                        message: 'Access denied. You may only view your own Daily Activity Reports.',
                    });
                }
                allowedEmployeeIds = scope.allowedEmployeeIds;
                targetEmployeeId = scope.selfEmployeeId || undefined;
            }
            else if (scope.kind === 'team') {
                // Department manager
                if (targetEmployeeId) {
                    if (!scope.allowedEmployeeIds?.includes(targetEmployeeId)) {
                        return res.status(403).json({
                            success: false,
                            message: 'Access denied. You can only view DARs of your direct team members.',
                        });
                    }
                }
                else if (queryScope === 'mine') {
                    targetEmployeeId = scope.selfEmployeeId || undefined;
                    allowedEmployeeIds = scope.selfEmployeeId ? [scope.selfEmployeeId] : [];
                }
                else if (queryScope === 'team') {
                    allowedEmployeeIds = scope.teamMemberEmployeeIds;
                }
                else if (!date && !department && !status && !startDate && !endDate && !search) {
                    // Backward compatibility for existing mobile build: useDARList() with no params fetches caller's own reports
                    targetEmployeeId = scope.selfEmployeeId || undefined;
                    allowedEmployeeIds = scope.selfEmployeeId ? [scope.selfEmployeeId] : [];
                }
                else {
                    allowedEmployeeIds = scope.allowedEmployeeIds;
                }
            }
            else {
                // Super Admin / HR Manager
                if (queryScope === 'mine') {
                    targetEmployeeId = scope.selfEmployeeId || undefined;
                    allowedEmployeeIds = scope.selfEmployeeId ? [scope.selfEmployeeId] : [];
                }
                else {
                    allowedEmployeeIds = null;
                }
            }
            const dars = await DARService.getDARs(companyId, {
                date: date,
                startDate: startDate,
                endDate: endDate,
                department: department,
                employeeId: targetEmployeeId,
                status: status,
                search: search,
                page: page ? Number(page) : undefined,
                limit: limit ? Number(limit) : undefined,
                allowedEmployeeIds,
            });
            return res.status(200).json({
                success: true,
                data: dars,
            });
        }
        catch (error) {
            console.error('[DARController.getAll] Error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve Daily Activity Reports.',
            });
        }
    }
    /**
     * Get single DAR by ID
     * GET /api/v1/dar/:id
     */
    static async getById(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = req.params.id;
            const scope = await getDarScope(req.user);
            const dar = await DARService.getDARById(companyId, id);
            if (!dar) {
                return res.status(404).json({
                    success: false,
                    message: 'Daily Activity Report not found.',
                });
            }
            // Check access permission
            if (scope.allowedEmployeeIds !== null && !scope.allowedEmployeeIds.includes(dar.employeeId)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You do not have permission to view this report.',
                });
            }
            return res.status(200).json({
                success: true,
                data: dar,
            });
        }
        catch (error) {
            console.error('[DARController.getById] Error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve Daily Activity Report.',
            });
        }
    }
    /**
     * Get caller's own DAR history
     * GET /api/v1/dar/mine
     */
    static async getMine(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getDarScope(req.user);
            if (!scope.selfEmployeeId) {
                return res.status(400).json({
                    success: false,
                    message: 'Unable to identify employee profile for authenticated user.',
                });
            }
            const { date, startDate, endDate, status, page, limit } = req.query;
            const dars = await DARService.getDARs(companyId, {
                date: date,
                startDate: startDate,
                endDate: endDate,
                employeeId: scope.selfEmployeeId,
                status: status,
                page: page ? Number(page) : undefined,
                limit: limit ? Number(limit) : undefined,
                allowedEmployeeIds: [scope.selfEmployeeId],
            });
            return res.status(200).json({
                success: true,
                data: dars,
            });
        }
        catch (error) {
            console.error('[DARController.getMine] Error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve your Daily Activity Reports.',
            });
        }
    }
    /**
     * Get list of pending DARs (employees who haven't submitted)
     * GET /api/v1/dar/pending
     */
    static async getPending(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getDarScope(req.user);
            if (scope.kind === 'self') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Pending DAR lists are available to managers and HR only.',
                });
            }
            const dateStr = req.query.date || new Date().toISOString().split('T')[0];
            const department = req.query.department;
            const allowedEmployeeIds = scope.kind === 'team' ? scope.teamMemberEmployeeIds : null;
            const result = await DARService.getPendingDARs(companyId, dateStr, {
                department,
                allowedEmployeeIds,
            });
            return res.status(200).json({
                success: true,
                data: result.employees ?? result,
                date: dateStr,
                isHoliday: result.isHoliday ?? false,
                holidayName: result.holidayName ?? null,
                onLeaveCount: result.onLeaveCount ?? 0,
            });
        }
        catch (error) {
            console.error('[DARController.getPending] Error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve pending DAR list.',
            });
        }
    }
    /**
     * Get DAR submission KPI summary for a given date
     * GET /api/v1/dar/summary
     */
    static async getSummary(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getDarScope(req.user);
            const dateStr = req.query.date || new Date().toISOString().split('T')[0];
            let summary;
            if (scope.kind === 'self') {
                summary = await DARService.getDARSummary(companyId, dateStr, {
                    isSelfOnly: true,
                    selfEmployeeId: scope.selfEmployeeId,
                });
            }
            else if (scope.kind === 'team') {
                summary = await DARService.getDARSummary(companyId, dateStr, {
                    allowedEmployeeIds: scope.teamMemberEmployeeIds,
                });
            }
            else {
                summary = await DARService.getDARSummary(companyId, dateStr);
            }
            return res.status(200).json({
                success: true,
                data: summary,
            });
        }
        catch (error) {
            console.error('[DARController.getSummary] Error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to calculate DAR metrics.',
            });
        }
    }
    /**
     * Review/Acknowledge/Approve a DAR
     * Managers can ONLY review team members (self-review is forbidden).
     * POST /api/v1/dar/:id/review
     */
    static async review(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = req.params.id;
            const { status = 'reviewed', remarks } = req.body;
            const scope = await getDarScope(req.user);
            if (scope.kind === 'self') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Regular employees cannot review Daily Activity Reports.',
                });
            }
            const updated = await DARService.reviewDAR(companyId, id, req.user.id, req.user.name || 'Management', req.user.role, status, remarks, scope.teamMemberEmployeeIds, scope.selfEmployeeId);
            const statusLabel = status === 'approved' ? 'approved' : 'reviewed';
            return res.status(200).json({
                success: true,
                message: `Daily Activity Report ${statusLabel} successfully.`,
                data: updated,
            });
        }
        catch (error) {
            console.error('[DARController.review] Error:', error);
            if (error.message === 'SELF_REVIEW_NOT_PERMITTED') {
                return res.status(403).json({
                    success: false,
                    message: 'Self-review is strictly forbidden. A manager cannot review or approve their own DAR. Your report must be reviewed by HR or Super Admin.',
                });
            }
            if (error.message === 'ACCESS_DENIED_OUTSIDE_TEAM') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You can only review DARs of your direct team members.',
                });
            }
            if (error.message === 'DAR_NOT_FOUND') {
                return res.status(404).json({
                    success: false,
                    message: 'Daily Activity Report not found.',
                });
            }
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to review DAR.',
            });
        }
    }
    /**
     * Reject a DAR and send it back for revision
     * Managers can ONLY reject team members (self-rejection is forbidden).
     * POST /api/v1/dar/:id/reject
     */
    static async reject(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = req.params.id;
            const { rejectionReason } = req.body;
            const scope = await getDarScope(req.user);
            if (scope.kind === 'self') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Regular employees cannot reject Daily Activity Reports.',
                });
            }
            if (!rejectionReason?.trim()) {
                return res.status(400).json({
                    success: false,
                    message: 'A rejection reason is required when sending a DAR back for revision.',
                });
            }
            const updated = await DARService.rejectDAR(companyId, id, req.user.id, req.user.name || 'Management', req.user.role, rejectionReason.trim(), scope.teamMemberEmployeeIds, scope.selfEmployeeId);
            return res.status(200).json({
                success: true,
                message: 'DAR rejected and sent back to employee for revision.',
                data: updated,
            });
        }
        catch (error) {
            console.error('[DARController.reject] Error:', error);
            if (error.message === 'SELF_REJECT_NOT_PERMITTED') {
                return res.status(403).json({
                    success: false,
                    message: 'Self-rejection is strictly forbidden. A manager cannot reject their own DAR.',
                });
            }
            if (error.message === 'ACCESS_DENIED_OUTSIDE_TEAM') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You can only reject DARs of your direct team members.',
                });
            }
            if (error.message === 'DAR_NOT_FOUND') {
                return res.status(404).json({
                    success: false,
                    message: 'Daily Activity Report not found.',
                });
            }
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to reject DAR.',
            });
        }
    }
    /**
     * Get DAR compliance trends over a date range
     * GET /api/v1/dar/trends
     */
    static async getTrends(req, res) {
        try {
            const companyId = req.user.companyId;
            const scope = await getDarScope(req.user);
            if (scope.kind === 'self') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Trend analytics are available to managers and HR only.',
                });
            }
            const { startDate, endDate, groupBy } = req.query;
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || (() => {
                const d = new Date();
                d.setDate(d.getDate() - 6);
                return d.toISOString().split('T')[0];
            })();
            const allowedEmployeeIds = scope.kind === 'team' ? scope.teamMemberEmployeeIds : null;
            const trends = await DARService.getDARTrends(companyId, start, end, groupBy || 'day', allowedEmployeeIds);
            return res.status(200).json({
                success: true,
                data: trends,
            });
        }
        catch (error) {
            console.error('[DARController.getTrends] Error:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve DAR trends.',
            });
        }
    }
    /**
     * Send reminder to an employee for pending DAR
     * POST /api/v1/dar/remind
     */
    static async remind(req, res) {
        try {
            const companyId = req.user.companyId;
            const { employeeId, date } = req.body;
            const dateStr = date || new Date().toISOString().split('T')[0];
            const scope = await getDarScope(req.user);
            if (scope.kind === 'self') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. Reminders can only be sent by managers or HR.',
                });
            }
            if (!employeeId) {
                return res.status(400).json({
                    success: false,
                    message: 'Employee ID is required to send reminder.',
                });
            }
            const result = await DARService.sendReminder(companyId, employeeId, dateStr, req.user.name || 'Management', req.user.role, scope.teamMemberEmployeeIds, scope.selfEmployeeId);
            return res.status(200).json({
                success: true,
                message: result.message,
            });
        }
        catch (error) {
            console.error('[DARController.remind] Error:', error);
            if (error.message === 'CANNOT_REMIND_SELF') {
                return res.status(400).json({
                    success: false,
                    message: 'Cannot send reminder to yourself.',
                });
            }
            if (error.message === 'ACCESS_DENIED_OUTSIDE_TEAM') {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied. You can only send reminders to your direct team members.',
                });
            }
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return res.status(404).json({
                    success: false,
                    message: 'Employee not found.',
                });
            }
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to send DAR reminder.',
            });
        }
    }
}
