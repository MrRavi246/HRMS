import { TaskService } from '../services/task.service.js';
import { sendSuccess, sendError, sendNotFound } from '../utils/response.js';
export class TaskController {
    /**
     * GET /api/tasks
     * List tasks filtered by role and query params
     */
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const filters = {
                role: req.user.role,
                department: req.query.department,
                status: req.query.status,
                priority: req.query.priority,
                search: req.query.search,
                assignedToMe: req.query.assignedToMe === 'true',
                employeeId: req.query.employeeId,
                projectId: req.query.projectId,
                page: req.query.page,
                limit: req.query.limit,
                paginated: req.query.paginated === 'true' || Boolean(req.query.page),
            };
            const tasks = await TaskService.getTasks(companyId, req.user, filters);
            return sendSuccess(res, tasks, 'Tasks retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch tasks', 500);
        }
    }
    /**
     * GET /api/tasks/:id
     * Get single task details
     */
    static async show(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const task = await TaskService.getTaskById(companyId, id, req.user);
            if (!task) {
                return sendNotFound(res, 'Task not found');
            }
            return sendSuccess(res, task, 'Task retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to retrieve task', 500);
        }
    }
    /**
     * POST /api/tasks
     * Create new task with role validation
     */
    static async create(req, res) {
        try {
            const companyId = req.user.companyId;
            const { title, description, priority, deadline, dueDate, assignedTo, assignedToId, attachments, subtasks, projectId, memberIds } = req.body;
            if (!title || !title.trim()) {
                return sendError(res, 'Task title is required', 400);
            }
            const targetAssignee = assignedTo || assignedToId;
            if (!targetAssignee) {
                return sendError(res, 'Assignee (assignedTo) is required', 400);
            }
            const task = await TaskService.createTask(companyId, req.user, {
                title,
                description,
                priority,
                deadline,
                dueDate,
                assignedTo: targetAssignee,
                attachments,
                subtasks,
                projectId,
                memberIds: Array.isArray(memberIds) ? memberIds : undefined,
            });
            return sendSuccess(res, task, 'Task created successfully', 201);
        }
        catch (error) {
            const status = error.message?.includes('not permitted') || error.message?.includes('cannot assign') || error.message?.includes('forbidden') ? 403 : 400;
            return sendError(res, error.message || 'Failed to create task', status);
        }
    }
    /**
     * PUT /api/tasks/:id
     * Update task (role-validated)
     */
    static async update(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await TaskService.updateTask(companyId, id, req.user, req.body);
            return sendSuccess(res, updated, 'Task updated successfully');
        }
        catch (error) {
            if (error.message === 'TASK_NOT_FOUND') {
                return sendNotFound(res, 'Task not found');
            }
            const status = error.message?.includes('not permitted') || error.message?.includes('Only the task creator') ? 403 : 400;
            return sendError(res, error.message || 'Failed to update task', status);
        }
    }
    /**
     * DELETE /api/tasks/:id
     * Soft delete task (role-validated)
     */
    static async delete(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const result = await TaskService.softDeleteTask(companyId, id, req.user);
            return sendSuccess(res, result, 'Task deleted successfully');
        }
        catch (error) {
            if (error.message === 'TASK_NOT_FOUND') {
                return sendNotFound(res, 'Task not found');
            }
            const status = error.message?.includes('not permitted') || error.message?.includes('Only the task creator') ? 403 : 400;
            return sendError(res, error.message || 'Failed to delete task', status);
        }
    }
    /**
     * PATCH /api/tasks/:id/status
     * Update task status (role-validated, linear forward progression for employee)
     */
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            if (!status) {
                return sendError(res, 'Status is required', 400);
            }
            const updated = await TaskService.updateStatus(companyId, id, req.user, status);
            return sendSuccess(res, updated, `Task status updated to ${status}`);
        }
        catch (error) {
            if (error.message === 'TASK_NOT_FOUND') {
                return sendNotFound(res, 'Task not found');
            }
            const status = error.message?.includes('only advance') || error.message?.includes('not permitted') || error.message?.includes('only update status on tasks assigned') ? 403 : 400;
            return sendError(res, error.message || 'Failed to update status', status);
        }
    }
    /**
     * POST /api/tasks/:id/comments
     * Add comment to task
     */
    static async addComment(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { message } = req.body;
            if (!message || !message.trim()) {
                return sendError(res, 'Comment message is required', 400);
            }
            const result = await TaskService.addComment(companyId, id, req.user, message);
            return sendSuccess(res, result, 'Comment added successfully', 201);
        }
        catch (error) {
            if (error.message === 'TASK_NOT_FOUND') {
                return sendNotFound(res, 'Task not found');
            }
            const status = error.message?.includes('Employees can only') ? 403 : 400;
            return sendError(res, error.message || 'Failed to add comment', status);
        }
    }
    /**
     * POST /api/tasks/:id/attachments
     * Upload and attach files to task
     */
    static async uploadAttachments(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            let fileUrls = [];
            // If uploaded via multipart multer
            if (req.files && Array.isArray(req.files) && req.files.length > 0) {
                fileUrls = req.files.map((f) => `/uploads/${f.filename}`);
            }
            else if (req.file) {
                fileUrls = [`/uploads/${req.file.filename}`];
            }
            else if (req.body.attachments && Array.isArray(req.body.attachments)) {
                fileUrls = req.body.attachments;
            }
            else if (req.body.url) {
                fileUrls = [req.body.url];
            }
            if (fileUrls.length === 0) {
                return sendError(res, 'No files or URLs uploaded', 400);
            }
            const result = await TaskService.addAttachments(companyId, id, req.user, fileUrls);
            return sendSuccess(res, result, 'Attachments added successfully');
        }
        catch (error) {
            if (error.message === 'TASK_NOT_FOUND') {
                return sendNotFound(res, 'Task not found');
            }
            const status = error.message?.includes('Employees can only') ? 403 : 400;
            return sendError(res, error.message || 'Failed to add attachments', status);
        }
    }
    /**
     * Backward compatibility methods
     */
    static async toggle(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await TaskService.toggleTaskCompletion(companyId, id);
            return sendSuccess(res, updated, 'Task status updated');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to update task', 500);
        }
    }
    static async updateReview(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            const updated = await TaskService.reviewTask(companyId, id, req.user, status);
            return sendSuccess(res, updated, `Task review status updated to ${status}`);
        }
        catch (error) {
            if (error.message === 'TASK_NOT_FOUND') {
                return sendNotFound(res, 'Task not found');
            }
            const status = error.message?.includes('Only the task reviewer') ? 403 :
                error.message?.includes('Review decision must be') ? 400 :
                    500;
            return sendError(res, error.message || 'Failed to update review status', status);
        }
    }
    static async toggleSubtask(req, res) {
        try {
            const companyId = req.user.companyId;
            const subtaskId = ((Array.isArray(req.params.subtaskId) ? req.params.subtaskId[0] : req.params.subtaskId) ||
                (Array.isArray(req.params.id) ? req.params.id[0] : req.params.id));
            const updated = await TaskService.toggleSubtask(companyId, subtaskId);
            return sendSuccess(res, updated, 'Subtask status toggled');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to toggle subtask', 500);
        }
    }
}
