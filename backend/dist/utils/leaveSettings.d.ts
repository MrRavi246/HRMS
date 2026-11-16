export type LeaveSubstituteEnforcement = 'off' | 'optional' | 'required';
export interface LeaveCompanySettings {
    enforcement: LeaveSubstituteEnforcement;
    exemptTypes: string[];
    allowMultiple: boolean;
}
/**
 * Retrieves the effective leave substitute settings for a company.
 * Reads from AdminService settings store, falling back to process.env and typed defaults.
 */
export declare function getLeaveSettings(companyId: string): Promise<LeaveCompanySettings>;
/**
 * Checks whether a leave type is exempt from requiring a substitute
 */
export declare function isLeaveTypeExemptFromSubstitute(leaveType: string, exemptTypes?: string[]): boolean;
