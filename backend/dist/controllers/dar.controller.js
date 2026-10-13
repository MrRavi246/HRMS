import { DARService } from '../services/dar.service.js';
import { prisma } from '../config/prisma.js';
export class DARController {
    /**
     * Submit or update DAR for an employee
     * POST /api/v1/dar/submit
     */
    static async submit(req, res) {
        try {
            const companyId = req.user.companyId;
            // If employee submits their own, resolve their employee ID from user
            let employeeId = req.body.employeeId || req.user?.employee?.id;
            if (!employeeId) {
                const emp = await prisma.employee.findUnique({
                    where: { userId: req.user.id },
                });
                employeeId = emp?.id;
            }
            if (!employeeId) {
                return res.status(400).json({
                    success: false,
                    message: 'Unable to identify employee profile for DAR submission.',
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
     * Get all submitted DARs
     * GET /api/v1/dar
     */
    static async getAll(req, res) {
        try {
            const companyId = req.user.companyId;
            const { date, department, employeeId, status } = req.query;
            const dars = await DARService.getDARs(companyId, {
                date: date,
                department: department,
                employeeId: employeeId,
                status: status,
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
     * Get list of pending DARs (employees who haven't submitted)
     * GET /api/v1/dar/pending
     */
    static async getPending(req, res) {
        try {
            const companyId = req.user.companyId;
            const dateStr = req.query.date || new Date().toISOString().split('T')[0];
            const department = req.query.department;
            const result = await DARService.getPendingDARs(companyId, dateStr, { department });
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
            const dateStr = req.query.date || new Date().toISOString().split('T')[0];
            const summary = await DARService.getDARSummary(companyId, dateStr);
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
     * POST /api/v1/dar/:id/review
     */
    static async review(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = req.params.id;
            const { status = 'reviewed', remarks } = req.body;
            await DARService.reviewDAR(companyId, id, req.user.id, req.user.name || 'HR Admin', status, remarks);
            const statusLabel = status === 'approved' ? 'approved' : 'reviewed';
            return res.status(200).json({
                success: true,
                message: `Daily Activity Report ${statusLabel} successfully.`,
            });
        }
        catch (error) {
            console.error('[DARController.review] Error:', error);
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to review DAR.',
            });
        }
    }
    /**
     * Reject a DAR and send it back for revision
     * POST /api/v1/dar/:id/reject
     */
    static async reject(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = req.params.id;
            const { rejectionReason } = req.body;
            if (!rejectionReason?.trim()) {
                return res.status(400).json({
                    success: false,
                    message: 'A rejection reason is required when sending a DAR back for revision.',
                });
            }
            await DARService.rejectDAR(companyId, id, req.user.id, req.user.name || 'HR Admin', rejectionReason);
            return res.status(200).json({
                success: true,
                message: 'DAR rejected and sent back to employee for revision.',
            });
        }
        catch (error) {
            console.error('[DARController.reject] Error:', error);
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
            const { startDate, endDate, groupBy } = req.query;
            // Default to last 7 days if no range provided
            const end = endDate || new Date().toISOString().split('T')[0];
            const start = startDate || (() => {
                const d = new Date();
                d.setDate(d.getDate() - 6);
                return d.toISOString().split('T')[0];
            })();
            const trends = await DARService.getDARTrends(companyId, start, end, groupBy || 'day');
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
            if (!employeeId) {
                return res.status(400).json({
                    success: false,
                    message: 'Employee ID is required to send reminder.',
                });
            }
            const result = await DARService.sendReminder(companyId, employeeId, dateStr, req.user.name || 'HR Management');
            return res.status(200).json({
                success: true,
                message: result.message,
            });
        }
        catch (error) {
            console.error('[DARController.remind] Error:', error);
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to send DAR reminder.',
            });
        }
    }
}
