import { Request, Response } from 'express';
export declare class TaskController {
    /**
     * GET /api/tasks
     * List tasks filtered by role and query params
     */
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /api/tasks/:id
     * Get single task details
     */
    static show(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/tasks
     * Create new task with role validation
     */
    static create(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /api/tasks/:id
     * Update task (role-validated)
     */
    static update(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /api/tasks/:id
     * Soft delete task (role-validated)
     */
    static delete(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/tasks/:id/status
     * Update task status (role-validated, linear forward progression for employee)
     */
    static updateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/tasks/:id/comments
     * Add comment to task
     */
    static addComment(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/tasks/:id/attachments
     * Upload and attach files to task
     */
    static uploadAttachments(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * Backward compatibility methods
     */
    static toggle(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateReview(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static toggleSubtask(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
