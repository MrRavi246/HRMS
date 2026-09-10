import { Request, Response } from 'express';
import { ExpenseService } from '../services/expense.service.js';
import { sendSuccess, sendError } from '../utils/response.js';

export class ExpenseController {
  static async getClaims(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.role === 'employee' ? req.user!.employee?.id : undefined;

      const claims = await ExpenseService.getClaims(companyId, employeeId);
      return sendSuccess(res, claims, 'Expense claims retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch expense claims', 500, error.message);
    }
  }

  static async submit(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.employee?.id;

      if (!employeeId) {
        return sendError(res, 'No employee record linked to account', 400);
      }

      const claim = await ExpenseService.submitClaim(companyId, employeeId, req.body);
      return sendSuccess(res, claim, 'Expense claim voucher submitted successfully', 201);
    } catch (error: any) {
      return sendError(res, 'Failed to submit expense claim', 500, error.message);
    }
  }
}
