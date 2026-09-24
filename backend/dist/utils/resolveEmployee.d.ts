/**
 * Robust utility to resolve an employee's primary ID (e.g. emp-cmk-12)
 * regardless of whether the caller supplied an employeeCode ('12'),
 * direct ID ('emp-cmk-12'), userId, email, or user name.
 */
export declare function resolveEmployeeId(companyId: string, targetId?: string | null): Promise<string | null>;
