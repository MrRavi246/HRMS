export interface PunchEmployeeRecord {
    id: string;
    status: string;
    allowMobilePunch?: boolean | null;
    updatedAt?: Date | string;
    lifecycleEvents?: any[];
    [key: string]: any;
}
export interface PunchUserRecord {
    id?: string;
    role?: any;
    [key: string]: any;
}
/**
 * Pure helper enforcing mobile punch access rules.
 * Returns true ONLY if:
 * 1. Employee record exists
 * 2. Employee status is active
 * 3. Employee is employed today (via isEmployedOn)
 * 4. employee.allowMobilePunch === true
 *
 * NO role bypass for any role (super_admin, hr_manager, and department_manager all require flag).
 */
export declare function canUseMobilePunch(_user: PunchUserRecord | null | undefined, employee: PunchEmployeeRecord | null | undefined, date?: Date): boolean;
