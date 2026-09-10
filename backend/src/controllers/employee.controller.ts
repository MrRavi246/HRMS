import { Request, Response } from 'express';
import { EmployeeService } from '../services/employee.service.js';
import { sendSuccess, sendNotFound, sendError } from '../utils/response.js';

export class EmployeeController {
  static async index(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const { department, status, search } = req.query as any;

      const employees = await EmployeeService.getEmployees(companyId, { department, status, search });
      return sendSuccess(res, employees, 'Company employees retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch employees', 500, error.message);
    }
  }

  static async show(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const employee = await EmployeeService.getEmployeeById(companyId, id);
      return sendSuccess(res, employee, 'Employee details retrieved successfully');
    } catch (error: any) {
      if (error.message === 'EMPLOYEE_NOT_FOUND') {
        return sendNotFound(res, 'Employee not found');
      }
      return sendError(res, 'Failed to fetch employee details', 500, error.message);
    }
  }
}
