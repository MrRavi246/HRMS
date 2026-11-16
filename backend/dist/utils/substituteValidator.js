import { prisma } from '../config/prisma.js';
import { toISODateStr } from './leaveValidator.js';
import { getExitDate } from './employmentWindow.js';
/**
 * Validates whether a candidate colleague is eligible and available to cover for an applicant
 */
export async function validateSubstitute(companyId, applicantEmployeeId, substituteEmployeeId, startDateStr, endDateStr, options = {}) {
    if (!substituteEmployeeId) {
        return {
            valid: false,
            errorCode: 'SUBSTITUTE_INELIGIBLE',
            errorMessage: 'Substitute colleague must be specified.',
        };
    }
    // 1. Cannot choose self
    if (substituteEmployeeId === applicantEmployeeId) {
        return {
            valid: false,
            errorCode: 'SUBSTITUTE_INELIGIBLE',
            errorMessage: 'You cannot select yourself as a covering substitute employee.',
        };
    }
    // 2. Fetch substitute employee record with user & lifecycle events
    const substitute = await prisma.employee.findFirst({
        where: {
            companyId,
            OR: [{ id: substituteEmployeeId }, { employeeCode: substituteEmployeeId }],
        },
        include: {
            user: true,
            lifecycleEvents: true,
        },
    });
    if (!substitute) {
        return {
            valid: false,
            errorCode: 'SUBSTITUTE_INELIGIBLE',
            errorMessage: 'The selected substitute colleague was not found in this company.',
        };
    }
    // Double check self-match by resolved ID
    if (substitute.id === applicantEmployeeId) {
        return {
            valid: false,
            errorCode: 'SUBSTITUTE_INELIGIBLE',
            errorMessage: 'You cannot select yourself as a covering substitute employee.',
        };
    }
    // 3. Active employment status
    if (substitute.status !== 'active') {
        return {
            valid: false,
            errorCode: 'SUBSTITUTE_INELIGIBLE',
            errorMessage: `Selected substitute colleague (${substitute.user?.name || substitute.employeeCode}) is currently inactive (${substitute.status}).`,
        };
    }
    // 4. Employment exit check via exit-window helper
    const exitDate = getExitDate(substitute, substitute.lifecycleEvents);
    if (exitDate) {
        const exitDateStr = toISODateStr(exitDate);
        if (exitDateStr <= endDateStr) {
            return {
                valid: false,
                errorCode: 'SUBSTITUTE_INELIGIBLE',
                errorMessage: `Selected substitute colleague has a scheduled exit date (${exitDateStr}) overlapping or preceding this leave.`,
            };
        }
    }
    const reqStart = new Date(startDateStr);
    const reqEnd = new Date(endDateStr);
    // 5. Overlapping leaves taken by the substitute
    const overlappingLeaves = await prisma.leaveRequest.findMany({
        where: {
            companyId,
            employeeId: substitute.id,
            status: { in: ['pending_substitute', 'pending_manager', 'pending_hr', 'approved'] },
            startDate: { lte: reqEnd },
            endDate: { gte: reqStart },
        },
        select: {
            id: true,
            startDate: true,
            endDate: true,
            status: true,
            type: true,
        },
    });
    if (overlappingLeaves.length > 0) {
        const firstLeave = overlappingLeaves[0];
        const oStart = toISODateStr(firstLeave.startDate);
        const oEnd = toISODateStr(firstLeave.endDate);
        return {
            valid: false,
            errorCode: 'SUBSTITUTE_UNAVAILABLE',
            errorMessage: `${substitute.user?.name || substitute.employeeCode} is already on leave (or has pending leave) from ${oStart} to ${oEnd}.`,
        };
    }
    // 6. Overlapping coverage commitments already accepted by this substitute
    if (!options.allowMultiple) {
        const existingCoverages = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                substituteEmployeeId: substitute.id,
                substituteApprovalStatus: 'approved',
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
                startDate: { lte: reqEnd },
                endDate: { gte: reqStart },
            },
            include: {
                employee: {
                    include: { user: true },
                },
            },
        });
        if (existingCoverages.length > 0) {
            const cov = existingCoverages[0];
            const covStart = toISODateStr(cov.startDate);
            const covEnd = toISODateStr(cov.endDate);
            const covApplicantName = cov.employee.user?.name || cov.employee.employeeCode;
            return {
                valid: false,
                errorCode: 'SUBSTITUTE_UNAVAILABLE',
                errorMessage: `${substitute.user?.name || substitute.employeeCode} has already committed to cover for ${covApplicantName} from ${covStart} to ${covEnd}.`,
            };
        }
    }
    return {
        valid: true,
        substitute: {
            id: substitute.id,
            employeeCode: substitute.employeeCode,
            department: substitute.department,
            designation: substitute.designation,
            name: substitute.user?.name || substitute.employeeCode,
            userId: substitute.userId,
            avatar: substitute.user?.avatar || null,
        },
    };
}
