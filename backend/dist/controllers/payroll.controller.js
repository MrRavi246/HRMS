import { prisma } from '../config/prisma.js';
import { PayrollService } from '../services/payroll.service.js';
import { PayrollRegenerateService } from '../services/payrollRegenerate.service.js';
import { PayrollReconciliationService } from '../services/payrollReconciliation.service.js';
import { SalaryStructureMonthService } from '../services/salaryStructureMonth.service.js';
import { calculateCtcStructure } from '../services/ctcCalculator.service.js';
import { sendSuccess, sendError, sendForbidden } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
export class PayrollController {
    static async getPayslips(req, res) {
        try {
            const companyId = req.user.companyId;
            let employeeId;
            // IDOR Protection: Employees can strictly only query their own payslips
            if (req.user.role === 'employee' || req.query.employeeId === 'me') {
                employeeId = req.user.employee?.id || req.user.id;
            }
            else {
                const target = req.query.employeeId;
                employeeId = target ? ((await resolveEmployeeId(companyId, target)) || target) : undefined;
            }
            const month = req.query.month;
            const year = req.query.year ? Number(req.query.year) : undefined;
            const status = req.query.status;
            const search = req.query.search;
            const page = req.query.page ? Number(req.query.page) : undefined;
            const limit = req.query.limit ? Number(req.query.limit) : undefined;
            const paginated = req.query.paginated === 'true' || Boolean(req.query.page);
            const payslips = await PayrollService.getPayslips(companyId, {
                employeeId,
                month,
                year,
                status,
                search,
                page,
                limit,
                paginated,
            });
            return sendSuccess(res, payslips, 'Payslips retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch payslips', 500, error.message);
        }
    }
    static async getPayslipById(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const payslip = await PayrollService.getPayslipById(companyId, id);
            if (!payslip) {
                return sendError(res, 'Payslip not found', 404);
            }
            // IDOR Protection: Employees can only view their own certified payslip
            if (req.user.role === 'employee' && payslip.employeeId !== req.user.employee?.id) {
                return sendForbidden(res, 'Access denied: You are not authorized to view another employee\'s payslip');
            }
            return sendSuccess(res, payslip, 'Payslip details retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch payslip details', 500, error.message);
        }
    }
    static async generate(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role === 'employee') {
                return sendForbidden(res, 'Only HR Managers and Administrators can generate payroll');
            }
            const { month, year, period, scope, employeeIds, confirmInProgress, diwaliBonusPercent, diwaliBonusFixedCut, disburseNow } = req.body;
            if (!period && (!month || !year)) {
                return sendError(res, 'Period or (month and year) are required to generate payroll', 400);
            }
            const result = await PayrollService.generateMonthlyPayroll(companyId, {
                month: month || '',
                year: year ? Number(year) : undefined,
                period,
                scope,
                employeeIds: Array.isArray(employeeIds) ? employeeIds : undefined,
                confirmInProgress: !!confirmInProgress,
                diwaliBonusPercent: diwaliBonusPercent ? Number(diwaliBonusPercent) : 8.33,
                diwaliBonusFixedCut: diwaliBonusFixedCut ? Number(diwaliBonusFixedCut) : undefined,
                disburseNow: !!disburseNow,
            });
            return sendSuccess(res, result, `Payroll generation completed for ${result.month}`, 201);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate monthly payroll', 400, error.message);
        }
    }
    static async disburse(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role === 'employee') {
                return sendForbidden(res, 'Only HR Managers and Administrators can disburse payroll');
            }
            const { payslipIds } = req.body;
            const result = await PayrollService.disbursePayroll(companyId, payslipIds);
            return sendSuccess(res, result, 'Payroll successfully disbursed and batch marked as paid');
        }
        catch (error) {
            return sendError(res, 'Failed to disburse payroll', 500, error.message);
        }
    }
    static async getSummary(req, res) {
        try {
            const companyId = req.user.companyId;
            const month = req.query.month;
            const year = req.query.year ? Number(req.query.year) : undefined;
            const summary = await PayrollService.getPayrollSummary(companyId, month, year);
            return sendSuccess(res, summary, 'Payroll summary retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch payroll summary', 500, error.message);
        }
    }
    static async getDiwaliBonusSummary(req, res) {
        try {
            const companyId = req.user.companyId;
            const year = req.query.year ? Number(req.query.year) : 2026;
            const summary = await PayrollService.getDiwaliBonusSummary(companyId, year);
            return sendSuccess(res, summary, 'Diwali bonus fund accumulation summary retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch Diwali bonus fund summary', 500, error.message);
        }
    }
    static async previewStructure(req, res) {
        try {
            const { monthlyCtc, basicDa, bonusAnnual, ctcBasicPercent, esicApplicable, esicType, esicValue, employerEsicApplicable, employerEsicType, employerEsicValue, advanceBonusApplicable, advanceBonusAmount, } = req.body;
            if (!monthlyCtc || Number(monthlyCtc) <= 0) {
                return sendError(res, 'Monthly CTC must be greater than 0', 400);
            }
            let resolvedEsicApplicable = esicApplicable !== undefined ? !!esicApplicable : undefined;
            let resolvedEsicType = esicType;
            let resolvedEsicValue = esicValue !== undefined ? Number(esicValue) : undefined;
            let resolvedEmployerEsicApplicable = employerEsicApplicable !== undefined ? !!employerEsicApplicable : undefined;
            let resolvedEmployerEsicType = employerEsicType;
            let resolvedEmployerEsicValue = employerEsicValue !== undefined ? Number(employerEsicValue) : undefined;
            let resolvedAdvanceBonusApplicable = advanceBonusApplicable !== undefined ? !!advanceBonusApplicable : undefined;
            let resolvedAdvanceBonusAmount = advanceBonusAmount !== undefined ? Number(advanceBonusAmount) : undefined;
            let bonusAnnualFromStruct = bonusAnnual !== undefined ? Number(bonusAnnual) : 0;
            let structForPreview = null;
            // If employeeId is passed and some statutory/ESIC fields are omitted, inherit from employee's salaryStructure
            if (req.body.employeeId) {
                const emp = await prisma.employee.findUnique({
                    where: { id: req.body.employeeId },
                    include: { salaryStructure: true },
                });
                if (emp?.salaryStructure) {
                    const s = emp.salaryStructure;
                    structForPreview = s;
                    if (resolvedEsicApplicable === undefined && s.esicApplicable !== null)
                        resolvedEsicApplicable = s.esicApplicable;
                    if (resolvedEsicType === undefined && s.esicType)
                        resolvedEsicType = s.esicType;
                    if (resolvedEsicValue === undefined && s.esicValue !== null)
                        resolvedEsicValue = s.esicValue;
                    if (resolvedEmployerEsicApplicable === undefined && s.employerEsicApplicable !== null)
                        resolvedEmployerEsicApplicable = s.employerEsicApplicable;
                    if (resolvedEmployerEsicType === undefined && s.employerEsicType)
                        resolvedEmployerEsicType = s.employerEsicType;
                    if (resolvedEmployerEsicValue === undefined && s.employerEsicValue !== null)
                        resolvedEmployerEsicValue = s.employerEsicValue;
                    if (resolvedAdvanceBonusApplicable === undefined && s.advanceBonusApplicable !== null)
                        resolvedAdvanceBonusApplicable = s.advanceBonusApplicable;
                    if (resolvedAdvanceBonusAmount === undefined && s.advanceBonusAmount !== null)
                        resolvedAdvanceBonusAmount = s.advanceBonusAmount;
                    if (s.diwaliBonusApplicable === false && bonusAnnual === undefined) {
                        bonusAnnualFromStruct = 0;
                    }
                }
            }
            const preview = calculateCtcStructure({
                monthlyCtc: Number(monthlyCtc),
                basicDa: basicDa !== undefined ? Number(basicDa) : undefined,
                bonusAnnual: bonusAnnualFromStruct,
                ctcBasicPercent: ctcBasicPercent !== undefined ? Number(ctcBasicPercent) : 60,
                pfApplicable: structForPreview?.pfApplicable,
                pfType: structForPreview?.pfType,
                pfValue: structForPreview?.pfValue,
                employerPfApplicable: structForPreview?.employerPfApplicable,
                employerPfType: structForPreview?.employerPfType,
                employerPfValue: structForPreview?.employerPfValue,
                ptApplicable: structForPreview?.ptApplicable,
                ptAmount: structForPreview?.ptAmount,
                esicApplicable: resolvedEsicApplicable,
                esicType: resolvedEsicType,
                esicValue: resolvedEsicValue,
                employerEsicApplicable: resolvedEmployerEsicApplicable,
                employerEsicType: resolvedEmployerEsicType,
                employerEsicValue: resolvedEmployerEsicValue,
                advanceBonusApplicable: !!resolvedAdvanceBonusApplicable,
                advanceBonusAmount: resolvedAdvanceBonusAmount !== undefined ? Number(resolvedAdvanceBonusAmount) : 0,
                tdsMonthly: structForPreview?.tdsMonthly ?? 0,
                otherDeductions: structForPreview?.otherDeductions ?? 0,
            });
            return sendSuccess(res, preview, 'CTC structure calculated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to calculate CTC structure', 400, error.message);
        }
    }
    static async setMonthlyOverride(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role === 'employee') {
                return sendForbidden(res, 'Only HR Managers and Administrators can modify CTC structures');
            }
            const { employeeId, periodKey, monthlyCtc, basicDa, bonusAnnual, reason, scope } = req.body;
            if (!employeeId || !periodKey || !monthlyCtc || !reason) {
                return sendError(res, 'employeeId, periodKey, monthlyCtc, and reason are required', 400);
            }
            const result = await SalaryStructureMonthService.setMonthlyOverride(companyId, employeeId, periodKey, {
                monthlyCtc: Number(monthlyCtc),
                basicDa: basicDa !== undefined ? Number(basicDa) : undefined,
                bonusAnnual: bonusAnnual !== undefined ? Number(bonusAnnual) : 0,
                reason,
                scope: scope || 'this_month',
                createdById: req.user.id,
            });
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            return sendError(res, 'Failed to update monthly CTC', 400, error.message);
        }
    }
    static async recalculateStructures(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role === 'employee') {
                return sendForbidden(res, 'Only HR Managers and Administrators can perform bulk recalculation');
            }
            const { effectiveMonth, apply } = req.body;
            if (!effectiveMonth) {
                return sendError(res, 'effectiveMonth (YYYY-MM) is required', 400);
            }
            const result = await SalaryStructureMonthService.recalculateAllStructures(companyId, {
                effectiveMonth,
                apply: !!apply,
                createdById: req.user.id,
            });
            return sendSuccess(res, result, apply ? 'Structures recalculated and applied successfully' : 'Recalculation preview generated');
        }
        catch (error) {
            return sendError(res, 'Failed to recalculate salary structures', 400, error.message);
        }
    }
    static async getSalaryStructure(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = Array.isArray(req.params.employeeId) ? req.params.employeeId[0] : req.params.employeeId;
            // IDOR Protection: Only Super Admin and HR Manager can view other employees' salary structures
            const isElevated = ['super_admin', 'hr_manager'].includes(req.user.role);
            const isSelf = employeeId === req.user.employee?.id || employeeId === req.user.id;
            if (!isElevated && !isSelf) {
                return sendForbidden(res, 'Access denied: You are not authorized to view another employee\'s salary structure');
            }
            const period = req.query.period;
            if (period) {
                try {
                    const monthStruct = await SalaryStructureMonthService.getStructureForMonth(companyId, employeeId, period);
                    return sendSuccess(res, monthStruct, 'Monthly salary structure retrieved successfully');
                }
                catch {
                    // fall through to getOrCreateSalaryStructure
                }
            }
            const structure = await PayrollService.getOrCreateSalaryStructure(companyId, employeeId);
            const monthlyCtc = structure.grossSalary > 0
                ? structure.grossSalary
                : (structure.ctc > 80000 ? Math.round(structure.ctc / 12) : (structure.ctc || 45000));
            const yearlyCtc = monthlyCtc * 12;
            let augmented = { ...structure, monthlyCtc, yearlyCtc, ctc: yearlyCtc };
            try {
                const bonusAnnual = structure.diwaliBonusApplicable === false
                    ? 0
                    : (structure.diwaliBonusMonthlyDeduction || 0) * 12;
                const computed = calculateCtcStructure({
                    monthlyCtc,
                    basicDa: structure.basicSalary > 0 ? structure.basicSalary : undefined,
                    hra: structure.hra > 0 ? structure.hra : undefined,
                    conveyance: structure.conveyance ?? 0,
                    specialAllowance: structure.specialAllowance ?? 0,
                    bonusAnnual,
                    pfApplicable: structure.pfApplicable,
                    pfType: structure.pfType,
                    pfValue: structure.pfValue,
                    employerPfApplicable: structure.employerPfApplicable,
                    employerPfType: structure.employerPfType,
                    employerPfValue: structure.employerPfValue,
                    ptApplicable: structure.ptApplicable,
                    ptAmount: structure.ptAmount,
                    esicApplicable: structure.esicApplicable,
                    esicType: structure.esicType,
                    esicValue: structure.esicValue,
                    employerEsicApplicable: structure.employerEsicApplicable,
                    employerEsicType: structure.employerEsicType,
                    employerEsicValue: structure.employerEsicValue,
                    advanceBonusApplicable: structure.advanceBonusApplicable,
                    advanceBonusAmount: structure.advanceBonusAmount,
                    tdsMonthly: structure.tdsMonthly ?? 0,
                    otherDeductions: structure.otherDeductions ?? 0,
                });
                augmented = { ...augmented, ...computed };
            }
            catch { }
            return sendSuccess(res, augmented, 'Salary structure retrieved successfully');
        }
        catch (error) {
            if (String(error?.message || '').startsWith('WORKER_NO_CTC_STRUCTURE')) {
                return sendSuccess(res, { payType: 'daily_wage', isDailyWage: true, salaryStructure: null }, 'Daily-wage workers do not use a monthly CTC structure');
            }
            return sendError(res, 'Failed to fetch salary structure', 500, error.message);
        }
    }
    static async updateSalaryStructure(req, res) {
        try {
            const companyId = req.user.companyId;
            if (req.user.role === 'employee') {
                return sendForbidden(res, 'Only HR Managers and Administrators can modify salary structures');
            }
            const employeeId = Array.isArray(req.params.employeeId) ? req.params.employeeId[0] : req.params.employeeId;
            const prevStructure = await prisma.salaryStructure.findUnique({ where: { employeeId } });
            const updated = await PayrollService.updateSalaryStructure(companyId, employeeId, req.body);
            // Enterprise Audit Log Recording
            await prisma.auditLog.create({
                data: {
                    companyId,
                    userId: req.user.id,
                    event: 'SALARY_STRUCTURE_MODIFIED',
                    payload: {
                        employeeId,
                        modifiedFields: Object.keys(req.body),
                        previousGross: prevStructure?.grossSalary,
                        newGross: updated.grossSalary,
                        previousBasic: prevStructure?.basicSalary,
                        newBasic: updated.basicSalary,
                    },
                },
            }).catch((err) => console.error('Failed to write audit log for salary modification:', err));
            return sendSuccess(res, updated, 'Salary structure updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update salary structure', 500, error.message);
        }
    }
    static async previewSpineReconciliation(req, res) {
        try {
            const companyId = req.user.companyId;
            const files = (req.files || {});
            const staffFile = files?.staffFile?.[0];
            const workerFile = files?.workerFile?.[0];
            if (!staffFile && !workerFile) {
                return sendError(res, 'Please upload at least one Staff or Worker Salary Spine Excel file.', 400);
            }
            const periodKey = typeof req.body?.periodKey === 'string' && req.body.periodKey.trim()
                ? req.body.periodKey.trim()
                : undefined;
            const preview = await PayrollReconciliationService.previewReconciliation(companyId, {
                periodKey,
                staffBuffer: staffFile?.buffer,
                workerBuffer: workerFile?.buffer,
            });
            return sendSuccess(res, preview, 'Payroll reconciliation preview generated successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to preview payroll reconciliation', 400, error.message);
        }
    }
    static async applySpineReconciliation(req, res) {
        try {
            const companyId = req.user.companyId;
            const actorUserId = req.user.id;
            const { periodKey, rows, sourceFilename } = req.body || {};
            if (!periodKey || !Array.isArray(rows) || rows.length === 0) {
                return sendError(res, 'periodKey and reconciled rows are required.', 400);
            }
            const result = await PayrollReconciliationService.applyReconciliation(companyId, actorUserId, {
                periodKey,
                rows,
                sourceFilename,
            });
            return sendSuccess(res, result, 'Payroll reconciliation overrides applied successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply payroll reconciliation', 400, error.message);
        }
    }
    static async getReconciliationOverrides(req, res) {
        try {
            const companyId = req.user.companyId;
            const periodKey = req.query.periodKey || '2026-11';
            const overrides = await prisma.payrollPeriodOverride.findMany({
                where: { companyId, periodKey },
                include: {
                    employee: {
                        select: {
                            employeeCode: true,
                            department: true,
                            branch: true,
                            designation: true,
                            user: { select: { name: true } },
                        },
                    },
                },
                orderBy: { sourceCode: 'asc' },
            });
            return sendSuccess(res, overrides, 'Payroll period overrides retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch payroll period overrides', 500, error.message);
        }
    }
    static async getEligibilitySummary(req, res) {
        try {
            const companyId = req.user.companyId;
            const period = req.query.period || undefined;
            const month = req.query.month || undefined;
            const year = req.query.year ? Number(req.query.year) : undefined;
            const summary = await PayrollService.getPayrollEligibilitySummary(companyId, { period, month, year });
            return sendSuccess(res, summary, 'Payroll eligibility summary retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch payroll eligibility summary', 500, error.message);
        }
    }
    static async previewRegeneration(req, res) {
        try {
            const companyId = req.user.companyId;
            const month = req.body?.month || req.query?.month || 'November';
            const year = Number(req.body?.year || req.query?.year || 2026);
            const preview = await PayrollRegenerateService.previewRegeneration(companyId, month, year);
            return sendSuccess(res, preview, 'Payroll regeneration dry-run preview generated');
        }
        catch (error) {
            return sendError(res, 'Failed to generate payroll regeneration preview', 500, error.message);
        }
    }
    static async applyRegeneration(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const month = req.body?.month || 'November';
            const year = Number(req.body?.year || 2026);
            const confirm = Boolean(req.body?.confirm);
            const result = await PayrollRegenerateService.applyRegeneration(companyId, month, year, userId, confirm);
            return sendSuccess(res, result, 'Payroll regeneration applied successfully');
        }
        catch (error) {
            const status = error.message?.startsWith('CONFIRMATION_REQUIRED') ? 400 : error.message?.startsWith('CONCURRENT_REGENERATION') ? 409 : 500;
            return sendError(res, error.message || 'Failed to apply payroll regeneration', status);
        }
    }
}
