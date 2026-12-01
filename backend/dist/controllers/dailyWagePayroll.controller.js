import { CompanyPolicyService } from '../services/companyPolicy.service.js';
import { DailyWagePayrollService } from '../services/dailyWagePayroll.service.js';
import { BulkDailyWageUploadService } from '../services/bulkDailyWageUpload.service.js';
import { getCurrentISTPeriodKey } from '../utils/workerPolicy.js';
import { sendError, sendSuccess } from '../utils/response.js';
import { SalaryStructureMonthService } from '../services/salaryStructureMonth.service.js';
export class DailyWagePayrollController {
    static async getPolicy(req, res) {
        try {
            const companyId = req.user.companyId;
            const policy = await CompanyPolicyService.getWorkerPolicy(companyId);
            return sendSuccess(res, policy, 'Worker payroll policy retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to load worker payroll policy', 500, error.message);
        }
    }
    static async updatePolicy(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const updated = await CompanyPolicyService.updateWorkerPolicy(companyId, req.body || {}, actor);
            return sendSuccess(res, updated, 'Worker payroll policy updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update worker payroll policy', 400, error.message);
        }
    }
    static async syncPayType(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { apply = false, effectiveMonth, confirm = false } = req.body || {};
            const result = await DailyWagePayrollService.syncWorkersPayType(companyId, { apply: Boolean(apply), effectiveMonth, confirm: Boolean(confirm) }, actor);
            return sendSuccess(res, result, result.dryRun
                ? `Found ${result.candidateCount} worker(s) eligible for daily-wage sync`
                : `Synced ${result.switchedCount} worker(s) to daily-wage pay`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to sync worker pay types', 400, error.message);
        }
    }
    static async preview(req, res) {
        try {
            const companyId = req.user.companyId;
            const periodInput = (req.body?.period || req.query?.period || getCurrentISTPeriodKey());
            const department = (req.body?.department || req.query?.department);
            const search = (req.body?.search || req.query?.search);
            const missingWageOnly = Boolean(req.body?.missingWageOnly ?? (req.query?.missingWageOnly === 'true'));
            const preview = await DailyWagePayrollService.getDailyWagePreview(companyId, periodInput, {
                department,
                search,
                missingWageOnly,
            });
            return sendSuccess(res, preview, `Daily-wage payroll preview loaded for ${preview.monthLabel}`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to preview daily-wage payroll', 400, error.message);
        }
    }
    static async setRate(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { employeeId, periodKey, ratePerDay, reason } = req.body || {};
            if (!employeeId || !periodKey || ratePerDay === undefined || ratePerDay === null) {
                return sendError(res, 'employeeId, periodKey, and ratePerDay are required', 400);
            }
            const saved = await DailyWagePayrollService.setWorkerWageRate(companyId, employeeId, { periodKey, ratePerDay: Number(ratePerDay), reason }, actor);
            return sendSuccess(res, saved, 'Daily wage rate saved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to save daily wage rate', 400, error.message);
        }
    }
    static async bulkSetRate(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { periodKey, employeeIds, ratePerDay, reason } = req.body || {};
            if (!periodKey || !Array.isArray(employeeIds) || employeeIds.length === 0 || ratePerDay === undefined) {
                return sendError(res, 'periodKey, employeeIds[], and ratePerDay are required', 400);
            }
            const result = await DailyWagePayrollService.bulkSetWorkerWageRate(companyId, { periodKey, employeeIds, ratePerDay: Number(ratePerDay), reason }, actor);
            return sendSuccess(res, result, `Applied daily wage ₹${ratePerDay} to ${result.updatedCount} worker(s)`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to bulk apply daily wage rate', 400, error.message);
        }
    }
    static async copyPreviousWages(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { periodKey, employeeIds, overwriteExisting } = req.body || {};
            if (!periodKey) {
                return sendError(res, 'periodKey (YYYY-MM) is required', 400);
            }
            const result = await DailyWagePayrollService.copyPreviousMonthWages(companyId, { periodKey, employeeIds, overwriteExisting: Boolean(overwriteExisting) }, actor);
            return sendSuccess(res, result, `Copied ${result.copiedCount} wage(s) from ${result.sourcePeriodKey} to ${result.periodKey}`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to copy previous month wages', 400, error.message);
        }
    }
    static async updateOptions(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { employeeId, periodKey, applyPf, applyEsic, applyPt, recoverLoanEmi, lateHandling, notes } = req.body || {};
            if (!employeeId || !periodKey) {
                return sendError(res, 'employeeId and periodKey are required', 400);
            }
            const saved = await DailyWagePayrollService.updateWorkerOptions(companyId, employeeId, periodKey, { applyPf, applyEsic, applyPt, recoverLoanEmi, lateHandling, notes }, actor);
            return sendSuccess(res, saved, 'Worker payroll options updated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update worker options', 400, error.message);
        }
    }
    static async bulkUpdateOptions(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { employeeIds, periodKey, applyPf, applyEsic, applyPt, recoverLoanEmi, lateHandling, notes } = req.body || {};
            if (!periodKey || !Array.isArray(employeeIds) || employeeIds.length === 0) {
                return sendError(res, 'periodKey and employeeIds[] are required', 400);
            }
            let updatedCount = 0;
            for (const empId of Array.from(new Set(employeeIds))) {
                await DailyWagePayrollService.updateWorkerOptions(companyId, empId, periodKey, { applyPf, applyEsic, applyPt, recoverLoanEmi, lateHandling, notes }, actor);
                updatedCount++;
            }
            return sendSuccess(res, { periodKey, updatedCount }, `Updated options for ${updatedCount} worker(s)`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to bulk update worker options', 400, error.message);
        }
    }
    static async downloadBulkWageTemplate(req, res) {
        try {
            const companyId = req.user.companyId;
            const periodInput = req.query.period || getCurrentISTPeriodKey();
            const { periodKey } = SalaryStructureMonthService.normalizePeriod(periodInput);
            const buffer = await BulkDailyWageUploadService.generateTemplate(companyId, periodKey);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="Daily_Wages_Template_${periodKey}.xlsx"`);
            return res.send(buffer);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate daily wage template', 400, error.message);
        }
    }
    static async scanBulkWageUpload(req, res) {
        try {
            const companyId = req.user.companyId;
            const file = req.file;
            if (!file) {
                return sendError(res, 'Please upload an Excel (.xlsx) or CSV file', 400);
            }
            const periodInput = (req.body?.periodKey || req.body?.period || req.query?.period || getCurrentISTPeriodKey());
            const { periodKey } = SalaryStructureMonthService.normalizePeriod(periodInput);
            const scan = await BulkDailyWageUploadService.scanFile(companyId, periodKey, file.buffer, file.originalname, req.user.id);
            return sendSuccess(res, scan, `Scanned ${scan.summary.rowsInFile} row(s) for ${scan.monthLabel}`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to scan daily wage file', 400, error.message);
        }
    }
    static async applyBulkWageUpload(req, res) {
        try {
            const companyId = req.user.companyId;
            const actor = { id: req.user.id, email: req.user.email };
            const { token } = req.body || {};
            if (!token) {
                return sendError(res, 'Staging token is required to apply bulk wage upload', 400);
            }
            const result = await BulkDailyWageUploadService.applyBulkUpload(companyId, token, actor);
            return sendSuccess(res, result, `Applied daily wages for ${result.appliedCount} worker(s)`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply bulk wage upload', 400, error.message);
        }
    }
}
