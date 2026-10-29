import { prisma } from '../config/prisma.js';
import { PayrollService } from '../services/payroll.service.js';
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
            const payslips = await PayrollService.getPayslips(companyId, { employeeId, month, year, status });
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
            const { month, year, diwaliBonusPercent, diwaliBonusFixedCut, disburseNow } = req.body;
            if (!month || !year) {
                return sendError(res, 'Month and year are required to generate payroll', 400);
            }
            const result = await PayrollService.generateMonthlyPayroll(companyId, {
                month,
                year: Number(year),
                diwaliBonusPercent: diwaliBonusPercent ? Number(diwaliBonusPercent) : 8.33,
                diwaliBonusFixedCut: diwaliBonusFixedCut ? Number(diwaliBonusFixedCut) : undefined,
                disburseNow: !!disburseNow,
            });
            return sendSuccess(res, result, `Payroll generation completed for ${month} ${year}`, 201);
        }
        catch (error) {
            return sendError(res, 'Failed to generate monthly payroll', 500, error.message);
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
            const structure = await PayrollService.getOrCreateSalaryStructure(companyId, employeeId);
            return sendSuccess(res, structure, 'Salary structure retrieved successfully');
        }
        catch (error) {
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
}
