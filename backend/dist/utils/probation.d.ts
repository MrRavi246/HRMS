export declare const DEFAULT_PROBATION_MONTHS = 3;
/**
 * Adds `months` calendar months to a joining date in UTC, clamping to end-of-month if needed.
 */
export declare function computeProbationEndDate(joiningDate: Date | string, months?: number): Date;
export interface ProbationCheckContext {
    joiningDate?: Date | string | null;
    confirmationStatus?: string | null;
    probationEndDate?: Date | string | null;
    confirmedAt?: Date | string | null;
}
/**
 * Determines whether an employee is currently within their 3-month probation period.
 * - If `confirmedAt` is set and <= `now`, probation is complete (confirmed).
 * - If `joiningDate` + 3 months (or `probationEndDate`) > `now`, employee is automatically on probation.
 */
export declare function isEmployeeOnProbation(emp?: ProbationCheckContext | null, now?: Date): boolean;
/**
 * Resolves initial confirmationStatus and probationEndDate for a given joining date.
 */
export declare function resolveProbationFieldsForJoiningDate(joiningDate: Date | string, now?: Date): {
    confirmationStatus: 'probation' | 'confirmed';
    probationEndDate: Date;
};
