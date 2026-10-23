import { Request, Response } from 'express';
export declare class RecruitmentController {
    static getJobs(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createJob(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateJob(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getCandidates(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static createCandidate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateCandidate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateCandidateStatus(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static archiveCandidate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static bulkUploadResumes(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static streamResume(req: Request, res: Response): Promise<Response<any, Record<string, any>> | undefined>;
    static getJobMatches(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static shortlistCandidates(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateApplicationCall(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateApplicationStage(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getJobApplications(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getCandidateActivities(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
