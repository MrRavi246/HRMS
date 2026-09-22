import { Request, Response } from 'express';
export declare class RecruitmentController {
    static getJobs(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createJob(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getCandidates(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createCandidate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateCandidateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
