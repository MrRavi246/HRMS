export const WEEKDAY_MAP = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
};
export const INDEX_TO_WEEKDAY = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
];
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
export function getEmployeeWeeklyOffDay(emp) {
    if (!emp)
        return 'Wednesday';
    // 1. Explicit field on employee's branch (branchRel or branch object)
    const branchObj = emp.branchRel ||
        (typeof emp.branch === 'object' && emp.branch !== null ? emp.branch : null);
    if (branchObj?.weeklyOff && typeof branchObj.weeklyOff === 'string') {
        const cleaned = branchObj.weeklyOff.trim().toLowerCase();
        if (cleaned in WEEKDAY_MAP) {
            return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
        }
    }
    // 2. Explicit field on employee
    if (emp.weeklyOff && typeof emp.weeklyOff === 'string') {
        const cleaned = emp.weeklyOff.trim().toLowerCase();
        if (cleaned === 'sunday')
            return 'Sunday';
        if (cleaned === 'wednesday')
            return 'Wednesday';
        if (cleaned in WEEKDAY_MAP) {
            return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
        }
    }
    // 3. Explicit field on employee.master
    if (emp.master?.weeklyOff && typeof emp.master.weeklyOff === 'string') {
        const cleaned = emp.master.weeklyOff.trim().toLowerCase();
        if (cleaned === 'sunday')
            return 'Sunday';
        if (cleaned === 'wednesday')
            return 'Wednesday';
        if (cleaned in WEEKDAY_MAP) {
            return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1));
        }
    }
    // 4. Classification from workingSite or department
    const site = (emp.workingSite || '').trim().toLowerCase();
    const dept = (emp.department || '').trim().toLowerCase();
    if (site === 'office') {
        return 'Sunday';
    }
    if (site === 'plant' || dept === 'production') {
        return 'Wednesday';
    }
    // 5. Policy fallback default: Wednesday
    return 'Wednesday';
}
/**
 * Returns the numeric UTC day index (0 = Sunday, 1 = Monday ... 6 = Saturday) for an employee's weekly off
 */
export function getEmployeeWeeklyOffIndex(emp) {
    const dayName = getEmployeeWeeklyOffDay(emp);
    return WEEKDAY_MAP[dayName.toLowerCase()] ?? 3;
}
/**
 * Determines whether a given date is the weekly off for an employee.
 * Supports Date objects or 'YYYY-MM-DD' ISO date strings.
 */
export function isWeeklyOffForEmployee(date, emp) {
    const offIndex = getEmployeeWeeklyOffIndex(emp);
    let dayIndex;
    if (typeof date === 'string') {
        const datePart = date.split('T')[0];
        const [y, m, d] = datePart.split('-').map(Number);
        dayIndex = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    }
    else {
        dayIndex = date.getUTCDay();
    }
    return dayIndex === offIndex;
}
/**
 * Collects all dates in [startDate, endDate] that are weekly off days for this employee.
 */
export function getWeeklyOffDatesInRange(startDate, endDate, emp) {
    const offDates = [];
    let cur = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);
    while (cur <= end) {
        const dStr = cur.toISOString().split('T')[0];
        if (isWeeklyOffForEmployee(cur, emp)) {
            offDates.push(dStr);
        }
        cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return offDates;
}
