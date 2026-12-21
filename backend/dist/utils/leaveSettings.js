import { AdminService } from '../services/admin.service.js';
const DEFAULT_EXEMPT_TYPES = ['Outdoor Duty', 'OD'];
/**
 * Retrieves the effective leave substitute settings for a company.
 * Reads from AdminService settings store, falling back to process.env and typed defaults.
 */
export async function getLeaveSettings(companyId) {
    let enforcement = 'required';
    let exemptTypes = [...DEFAULT_EXEMPT_TYPES];
    let allowMultiple = false;
    try {
        const settings = await AdminService.getSettings(companyId);
        const leaveConfig = settings?.leaveConfig || settings?.generalConfig?.leaveConfig;
        if (leaveConfig) {
            if (['off', 'optional', 'required'].includes(leaveConfig.enforcement)) {
                enforcement = leaveConfig.enforcement;
            }
            if (Array.isArray(leaveConfig.exemptTypes) && leaveConfig.exemptTypes.length > 0) {
                exemptTypes = leaveConfig.exemptTypes;
            }
            if (typeof leaveConfig.allowMultiple === 'boolean') {
                allowMultiple = leaveConfig.allowMultiple;
            }
        }
    }
    catch (err) {
        // fallback gracefully
    }
    // Fallback to environment variables if not set in company settings
    if (process.env.LEAVE_SUBSTITUTE_ENFORCEMENT && ['off', 'optional', 'required'].includes(process.env.LEAVE_SUBSTITUTE_ENFORCEMENT)) {
        enforcement = process.env.LEAVE_SUBSTITUTE_ENFORCEMENT;
    }
    if (process.env.LEAVE_SUBSTITUTE_EXEMPT_TYPES) {
        exemptTypes = process.env.LEAVE_SUBSTITUTE_EXEMPT_TYPES.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (process.env.SUBSTITUTE_ALLOW_MULTIPLE !== undefined) {
        allowMultiple = process.env.SUBSTITUTE_ALLOW_MULTIPLE === 'true';
    }
    return {
        enforcement,
        exemptTypes,
        allowMultiple,
    };
}
/**
 * Checks whether a leave type is exempt from requiring a substitute
 */
export function isLeaveTypeExemptFromSubstitute(leaveType, exemptTypes = DEFAULT_EXEMPT_TYPES) {
    if (!leaveType)
        return false;
    const lower = leaveType.trim().toLowerCase();
    return exemptTypes.some((ex) => {
        const exLower = ex.trim().toLowerCase();
        return lower === exLower || lower.includes(exLower);
    });
}
