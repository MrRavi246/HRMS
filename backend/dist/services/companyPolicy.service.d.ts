import { CompanyWorkerPolicy } from '../utils/workerPolicy.js';
export declare const WORKER_POLICY_KEYS: readonly ["WORKER_JOB_ROLES", "WORKER_PRESENT_ON_HOLIDAY", "WORKER_WEEKLY_OFF_PAID", "WORKER_PAY_WEEKLY_OFF_WORK", "WORKER_PAID_LEAVE", "WORKER_LATE_PENALTY", "WORKER_LATE_POLICY_CONFIRMED", "WORKER_DEFAULT_APPLY_PF", "WORKER_DEFAULT_APPLY_ESIC", "WORKER_DEFAULT_APPLY_PT"];
export declare function isSchemaNotPatchedError(err: any): boolean;
export declare class CompanyPolicyService {
    static getWorkerPolicy(companyId: string): Promise<CompanyWorkerPolicy>;
    static updateWorkerPolicy(companyId: string, partial: Partial<CompanyWorkerPolicy>, actor?: {
        id: string;
        email?: string;
    }): Promise<CompanyWorkerPolicy>;
    static getSettingValue<T = any>(companyId: string, key: string): Promise<T | null>;
    static setSettingValue(companyId: string, key: string, value: any, actorId?: string): Promise<void>;
}
