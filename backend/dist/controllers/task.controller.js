import { TaskService } from '../services/task.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
export class TaskController {
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const target = req.query.employeeId || (req.user.role === 'employee' ? req.user.employee?.id || req.user.id : undefined);
            const employeeId = target ? ((await resolveEmployeeId(companyId, target)) || target) : undefined;
            const tasks = await TaskService.getTasks(companyId, employeeId);
            return sendSuccess(res, tasks, 'Tasks retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch tasks', 500, error.message);
        }
    }
    static async create(req, res) {
        try {
            const companyId = req.user.companyId;
            const creatorId = req.user.id;
            if (req.body.assignedToId) {
                const resolved = await resolveEmployeeId(companyId, req.body.assignedToId);
                if (resolved)
                    req.body.assignedToId = resolved;
            }
            const task = await TaskService.createTask(companyId, creatorId, req.body);
            return sendSuccess(res, task, 'Task created and delegated successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create task', 500, error.message);
        }
    }
    static async toggle(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await TaskService.toggleTaskCompletion(companyId, id);
            return sendSuccess(res, updated, 'Task status updated');
        }
        catch (error) {
            return sendError(res, 'Failed to update task', 500, error.message);
        }
    }
    static async updateReview(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            const updated = await TaskService.updateReviewStatus(companyId, id, status);
            return sendSuccess(res, updated, `Task review status updated to ${status}`);
        }
        catch (error) {
            return sendError(res, 'Failed to update review status', 500, error.message);
        }
    }
    static async toggleSubtask(req, res) {
        try {
            const companyId = req.user.companyId;
            const subtaskId = Array.isArray(req.params.subtaskId) ? req.params.subtaskId[0] : req.params.subtaskId;
            const updated = await TaskService.toggleSubtask(companyId, subtaskId);
            return sendSuccess(res, updated, 'Subtask status toggled');
        }
        catch (error) {
            return sendError(res, 'Failed to toggle subtask', 500, error.message);
        }
    }
}
