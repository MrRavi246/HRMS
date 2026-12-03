import { Request, Response } from 'express';
export declare class PayrollController {
    static getPayslips(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getPayslipById(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static generate(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static disburse(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getDiwaliBonusSummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static previewStructure(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static setMonthlyOverride(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static recalculateStructures(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getSalaryStructure(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static updateSalaryStructure(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static previewSpineReconciliation(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static applySpineReconciliation(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getReconciliationOverrides(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static getEligibilitySummary(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static previewRegeneration(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
    static applyRegeneration(req: Request, res: Response): Promise<Response<any, Record<string, any>>>;
}
