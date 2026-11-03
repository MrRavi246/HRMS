import { Request, Response } from 'express';
export declare class EmployeeDocumentController {
    /**
     * GET /employees/:id/documents OR /me/documents
     */
    static index(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /employees/:id/documents OR /me/documents
     */
    static upload(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /employees/:id/documents/:docId OR /me/documents/:docId
     */
    static replace(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * DELETE /employees/:id/documents/:docId OR /me/documents/:docId
     */
    static destroy(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /employees/:id/documents/:docId/download OR /me/documents/:docId/download
     */
    static download(req: Request, res: Response): Promise<void | Response<any, Record<string, any>>>;
    /**
     * PATCH /employees/:id/documents/:docId/verify (HR Only)
     */
    static verify(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /document-types
     */
    static listTypes(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /document-types (HR Only)
     */
    static createType(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * PUT /document-types/:id (HR Only)
     */
    static updateType(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
