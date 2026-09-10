import { Request, Response } from 'express';
import { PayrollService } from '../services/payroll.service.js';
import { sendSuccess, sendError } from '../utils/response.js';

export class PayrollController {
  static async getPayslips(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.role === 'employee' ? req.user!.employee?.id : undefined;

      const payslips = await PayrollService.getPayslips(companyId, employeeId);
      return sendSuccess(res, payslips, 'Payslips retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch payslips', 500, error.message);
    }
  }
}
