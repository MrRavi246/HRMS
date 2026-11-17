export interface SubstituteValidationResult {
    valid: boolean;
    errorCode?: 'SUBSTITUTE_INELIGIBLE' | 'SUBSTITUTE_UNAVAILABLE';
    errorMessage?: string;
    substitute?: {
        id: string;
        employeeCode: string;
        department: string;
        designation: string;
        name: string;
        userId: string;
        avatar?: string | null;
    };
}
/**
 * Validates whether a candidate colleague is eligible and available to cover for an applicant
 */
export declare function validateSubstitute(companyId: string, applicantEmployeeId: string, substituteEmployeeId: string, startDateStr: string, endDateStr: string, options?: {
    allowMultiple?: boolean;
}): Promise<SubstituteValidationResult>;
