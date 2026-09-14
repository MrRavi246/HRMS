import { Request, Response } from 'express';
import { AttendanceService } from '../services/attendance.service.js';
import { sendSuccess, sendError } from '../utils/response.js';

export class AttendanceController {
  static async index(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.role === 'employee' ? req.user!.employee?.id : (req.query.employeeId as string);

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

  static async updateRegularization(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const recordId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status } = req.body;

      const updated = await AttendanceService.updateRegularizationStatus(companyId, recordId, status);
      return sendSuccess(res, updated, `Regularization marked as ${status}`);
    } catch (error: any) {
      return sendError(res, 'Failed to update regularization status', 500, error.message);
    }
  }

  static async getToday(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const employeeId = req.user!.employee?.id;

      if (!employeeId) {
        return sendSuccess(res, { isCheckedIn: false, punchIn: null, punchOut: null, status: 'not_punched' });
      }

      const status = await AttendanceService.getTodayStatus(companyId, employeeId);
      return sendSuccess(res, status, "Today's attendance status retrieved");
    } catch (error: any) {
      return sendError(res, 'Failed to fetch today status', 500, error.message);
    }
  }

  static async getStats(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const stats = await AttendanceService.getStats(companyId);
      return sendSuccess(res, stats, 'Attendance statistics retrieved');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch attendance stats', 500, error.message);
    }
  }
}
