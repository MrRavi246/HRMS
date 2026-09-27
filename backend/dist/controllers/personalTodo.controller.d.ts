import { Request, Response } from 'express';
export declare class PersonalTodoController {
    /**
     * GET /api/v1/personal-todos
     */
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/personal-todos
     */
    static create(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/v1/personal-todos/:id
     */
    static update(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PATCH /api/v1/personal-todos/:id/toggle
     */
    static toggle(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /api/v1/personal-todos/:id
     */
    static delete(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/personal-todos/clear-completed
     */
    static clearCompleted(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /api/v1/personal-todos/reorder
     */
    static reorder(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
