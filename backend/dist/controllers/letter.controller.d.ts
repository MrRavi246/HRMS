import { Request, Response } from 'express';
export declare class LetterController {
    /**
     * GET /letters/prefill?type=&applicationId=|employeeId=
     */
    static prefillLetter(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * POST /letters/generate
     */
    static generateLetter(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /letters?applicationId=&employeeId=&type=
     */
    static getLetterHistory(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    /**
     * GET /letters/:id/download
     */
    static downloadLetter(req: Request, res: Response): Promise<void | Response<any, Record<string, any>>>;
}
