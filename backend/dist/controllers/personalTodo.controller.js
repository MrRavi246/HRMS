import { PersonalTodoService } from '../services/personalTodo.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class PersonalTodoController {
    /**
     * GET /api/v1/personal-todos
     */
    static async index(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const { status, category, priority } = req.query;
            const todos = await PersonalTodoService.getTodos(companyId, userId, {
                status,
                category,
                priority,
            });
            return sendSuccess(res, todos, 'Personal to-dos retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch personal to-dos', 500, error.message);
        }
    }
    /**
     * POST /api/v1/personal-todos
     */
    static async create(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const { title, description, category, priority, dueDate, dueTime } = req.body;
            if (!title || !title.trim()) {
                return sendError(res, 'Title is required', 400);
            }
            const todo = await PersonalTodoService.createTodo(companyId, userId, {
                title,
                description,
                category,
                priority,
                dueDate,
                dueTime,
            });
            return sendSuccess(res, todo, 'Personal to-do created successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create personal to-do', 500, error.message);
        }
    }
    /**
     * PATCH /api/v1/personal-todos/:id
     */
    static async update(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await PersonalTodoService.updateTodo(companyId, userId, id, req.body);
            return sendSuccess(res, updated, 'Personal to-do updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update personal to-do', 500, error.message);
        }
    }
    /**
     * PATCH /api/v1/personal-todos/:id/toggle
     */
    static async toggle(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const updated = await PersonalTodoService.toggleTodo(companyId, userId, id);
            return sendSuccess(res, updated, 'To-do status updated');
        }
        catch (error) {
            return sendError(res, 'Failed to toggle to-do status', 500, error.message);
        }
    }
    /**
     * DELETE /api/v1/personal-todos/:id
     */
    static async delete(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const result = await PersonalTodoService.deleteTodo(companyId, userId, id);
            return sendSuccess(res, result, 'Personal to-do deleted successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to delete personal to-do', 500, error.message);
        }
    }
    /**
     * POST /api/v1/personal-todos/clear-completed
     */
    static async clearCompleted(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const result = await PersonalTodoService.clearCompleted(companyId, userId);
            return sendSuccess(res, result, 'Completed to-dos cleared successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to clear completed to-dos', 500, error.message);
        }
    }
    /**
     * POST /api/v1/personal-todos/reorder
     */
    static async reorder(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const { items } = req.body;
            if (!Array.isArray(items)) {
                return sendError(res, 'Items array is required', 400);
            }
            const result = await PersonalTodoService.reorderTodos(companyId, userId, items);
            return sendSuccess(res, result, 'To-dos reordered successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to reorder to-dos', 500, error.message);
        }
    }
}
