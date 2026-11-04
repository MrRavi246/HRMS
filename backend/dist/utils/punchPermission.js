import { isEmployedOn } from './employmentWindow.js';
import { AttendanceService } from '../services/attendance.service.js';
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
export function canUseMobilePunch(_user, employee, date) {
    if (!employee)
        return false;
    // 1. Status check: must be active
    if ((employee.status || '').toLowerCase() !== 'active') {
        return false;
    }
    // 2. Must be employed today
    const targetDate = date || AttendanceService.getISTDate();
    if (!isEmployedOn(employee, targetDate)) {
        return false;
    }
    // 3. Strict flag check: allowMobilePunch must be true
    return Boolean(employee.allowMobilePunch);
}
