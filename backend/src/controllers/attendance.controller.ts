import { Request, Response } from 'express';
import { AttendanceService } from '../services/attendance.service.js';
import { sendSuccess, sendError } from '../utils/response.js';

export class AttendanceController {
  static async index(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.role === 'employee' ? req.user!.employee?.id : undefined;

      const records = await AttendanceService.getAttendanceLogs(companyId, employeeId);
      return sendSuccess(res, records, 'Attendance records retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch attendance records', 500, error.message);
    }
  }

  static async punch(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.employee?.id;

      if (!employeeId) {
        return sendError(res, 'No associated employee record found for user', 400);
      }

      const { type, location } = req.body;
      const record = await AttendanceService.punch(companyId, employeeId, type, location);
      return sendSuccess(res, record, `Successfully clocked ${type.toUpperCase()}`);
    } catch (error: any) {
      return sendError(res, 'Clock in/out failed', 500, error.message);
    }
  }

  static async regularize(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.employee?.id;

      if (!employeeId) {
        return sendError(res, 'No associated employee record found for user', 400);
      }

      const record = await AttendanceService.regularize(companyId, employeeId, req.body);
      return sendSuccess(res, record, 'Attendance regularization submitted for manager approval');
    } catch (error: any) {
      return sendError(res, 'Regularization request failed', 500, error.message);
    }
  }
}
