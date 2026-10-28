export type WeekdayName = 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
export declare const WEEKDAY_MAP: Record<string, number>;
export declare const INDEX_TO_WEEKDAY: WeekdayName[];
export interface EmployeeWeeklyOffContext {
    id?: string;
    weeklyOff?: string | null;
    workingSite?: string | null;
    department?: string | null;
    branchId?: string | null;
    branch?: string | any | null;
    branchRel?: {
        weeklyOff?: string | null;
        name?: string | null;
        id?: string | null;
    } | null;
    master?: {
        weeklyOff?: string | null;
        workMode?: string | null;
    } | null;
}
/**
 * Authoritative resolver for employee weekly-off day name.
 * Rules:
 * 1. Explicit per-branch `employee.branchRel.weeklyOff` or `employee.branch.weeklyOff`.
 * 2. Explicit field on `employee.weeklyOff`.
 * 3. Explicit field on `employee.master.weeklyOff`.
 * 4. Classification from workingSite or department:
 *    - If workingSite is 'Office', weekly off is 'Sunday'.
 *    - If workingSite is 'Plant' or department is 'PRODUCTION', weekly off is 'Wednesday'.
 * 5. Default: 'Wednesday' for all remaining employees per business policy.
 */
export declare function getEmployeeWeeklyOffDay(emp?: EmployeeWeeklyOffContext | null): WeekdayName;
/**
 * Returns the numeric UTC day index (0 = Sunday, 1 = Monday ... 6 = Saturday) for an employee's weekly off
 */
export declare function getEmployeeWeeklyOffIndex(emp?: EmployeeWeeklyOffContext | null): number;
/**
 * Determines whether a given date is the weekly off for an employee.
 * Supports Date objects or 'YYYY-MM-DD' ISO date strings.
 */
export declare function isWeeklyOffForEmployee(date: Date | string, emp?: EmployeeWeeklyOffContext | null): boolean;
/**
 * Collects all dates in [startDate, endDate] that are weekly off days for this employee.
 */
export declare function getWeeklyOffDatesInRange(startDate: string, endDate: string, emp?: EmployeeWeeklyOffContext | null): string[];
