import { Request, Response } from 'express';
import { TaskService } from '../services/task.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';

export class TaskController {
  static async index(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const target = (req.query.employeeId as string) || (req.user!.role === 'employee' ? req.user!.employee?.id || req.user!.id : undefined);
      const employeeId = target ? ((await resolveEmployeeId(companyId, target)) || target) : undefined;

      const tasks = await TaskService.getTasks(companyId, employeeId);
      return sendSuccess(res, tasks, 'Tasks retrieved successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to fetch tasks', 500, error.message);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const creatorId = req.user!.id;

      if (req.body.assignedToId) {
        const resolved = await resolveEmployeeId(companyId, req.body.assignedToId);
        if (resolved) req.body.assignedToId = resolved;
      }

      const task = await TaskService.createTask(companyId, creatorId, req.body);
      return sendSuccess(res, task, 'Task created and delegated successfully', 201);
    } catch (error: any) {
      return sendError(res, 'Failed to create task', 500, error.message);
    }
  }

  static async toggle(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const updated = await TaskService.toggleTaskCompletion(companyId, id);
      return sendSuccess(res, updated, 'Task status updated');
    } catch (error: any) {
      return sendError(res, 'Failed to update task', 500, error.message);
    }
  }

  static async updateReview(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const { status } = req.body;

      const updated = await TaskService.updateReviewStatus(companyId, id, status);
      return sendSuccess(res, updated, `Task review status updated to ${status}`);
    } catch (error: any) {
      return sendError(res, 'Failed to update review status', 500, error.message);
    }
  }

  static async toggleSubtask(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const subtaskId = Array.isArray(req.params.subtaskId) ? req.params.subtaskId[0] : req.params.subtaskId;

      const updated = await TaskService.toggleSubtask(companyId, subtaskId);
      return sendSuccess(res, updated, 'Subtask status toggled');
    } catch (error: any) {
      return sendError(res, 'Failed to toggle subtask', 500, error.message);
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

      const deleted = await TaskService.deleteTask(companyId, id);
      if (!deleted) {
        return sendError(res, 'Task not found or access denied', 404);
      }
      return sendSuccess(res, { id }, 'Task deleted successfully');
    } catch (error: any) {
      return sendError(res, 'Failed to delete task', 500, error.message);
    }
  }

  static async bulkDelete(req: Request, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return sendError(res, 'Task IDs array is required', 400);
      }

      const deletedIds = await TaskService.bulkDeleteTasks(companyId, ids);
      return sendSuccess(res, { ids: deletedIds }, `${deletedIds.length} tasks deleted successfully`);
    } catch (error: any) {
      return sendError(res, 'Failed to bulk delete tasks', 500, error.message);
    }
  }
}
