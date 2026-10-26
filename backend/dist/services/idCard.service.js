import { prisma } from '../config/prisma.js';
import { AdminService } from './admin.service.js';
import { AuditService } from './audit.service.js';
export const DEFAULT_COMPANY_CARD_CONFIG = {
    name: 'CMK ELECTRO POWER PVT LTD',
    address: 'Survey No. 150, Plot no. 11, J K Industrial, Lothda, Kotda Sangani State Highway, Rajkot, Gujarat – 360002',
    contactNo: '9512700227',
    email: 'hr@cmkindia.com',
    website: 'www.cmkelectropower.com',
    logoUrl: '/cmk-card-logo.png',
    isoLine: '(An ISO 9001:2015 Certified Company)',
};
/**
 * Format date strictly using UTC components to prevent any timezone shift (e.g. 1st of month shifting to previous day)
 */
export function formatUtcDate(date) {
    if (!date)
        return '-';
    const d = new Date(date);
    if (isNaN(d.getTime()))
        return '-';
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}/${month}/${year}`;
}
/**
 * Format mobile number: if exactly 10 digits without leading +, prefix with +91. Otherwise keep as stored.
 */
export function formatMobile(phone) {
    if (!phone || !phone.trim())
        return '-';
    const trimmed = phone.trim();
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length === 10 && !trimmed.startsWith('+')) {
        return `+91${digitsOnly}`;
    }
    return trimmed;
}
/**
 * Derive salutation from gender: Male -> 'Mr.', Female -> 'Ms.', else null
 */
export function deriveSalutation(gender) {
    if (!gender || typeof gender !== 'string')
        return null;
    const g = gender.trim().toLowerCase();
    if (g === 'male' || g === 'm')
        return 'Mr.';
    if (g === 'female' || g === 'f')
        return 'Ms.';
    return null;
}
export class IdCardService {
    /**
     * Generates official card data for an employee (single source of truth for Web & Mobile)
     */
    static async getIdCardData(companyId, targetIdentifier, caller, apiBase) {
        const isMe = targetIdentifier === 'me';
        const lookupId = isMe ? (caller.employeeId || caller.userId) : targetIdentifier;
        if (!lookupId) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        const emp = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [
                    { id: lookupId },
                    { employeeCode: lookupId },
                    { userId: lookupId },
                ],
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                        avatar: true,
                        status: true,
                    },
                },
                master: true,
                faceEnrollment: {
                    select: {
                        facePhotoUrl: true,
                    },
                },
            },
        });
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        // Role Access Checks
        const isElevated = caller.role === 'super_admin' || caller.role === 'hr_manager';
        const isSelf = isMe ||
            caller.employeeId === emp.id ||
            caller.userId === emp.userId ||
            caller.userId === emp.user.id;
        if (!isElevated && !isSelf) {
            throw new Error('FORBIDDEN');
        }
        // Deactivated / terminated employees: blocked for self-service, allowed for HR / Super Admin
        const isTerminated = emp.status === 'terminated' || emp.status === 'resigned' || emp.user.status === 'suspended';
        if (isTerminated && !isElevated) {
            throw new Error('INACTIVE_EMPLOYEE_FORBIDDEN');
        }
        // Audit log when HR / admin views someone else's ID card
        if (isElevated && !isSelf) {
            await AuditService.log({
                companyId,
                userId: caller.userId,
                event: 'employee.id_card_viewed',
                payload: {
                    targetEmployeeId: emp.id,
                    targetEmployeeCode: emp.employeeCode,
                    targetEmployeeName: emp.user.name,
                    viewedByRole: caller.role,
                },
                ipAddress: caller.ipAddress,
                userAgent: caller.userAgent,
            });
        }
        // Map Master & Employee fields
        const master = emp.master;
        const fullName = master?.fullName?.trim() ||
            [master?.firstName, master?.lastName].filter(Boolean).join(' ').trim() ||
            emp.user.name.trim();
        const salutation = deriveSalutation(master?.gender);
        const employeeCode = emp.employeeCode; // Preserves leading zeros e.g. "07"
        const designation = emp.designation?.trim() || '-';
        const rawMobile = master?.personalMobile || emp.phone || emp.user.phone;
        const mobile = formatMobile(rawMobile);
        const photoUrl = `${apiBase}/employees/${emp.id}/photo`;
        const bloodGroup = master?.bloodGroup?.trim() || '-';
        const dateOfBirth = formatUtcDate(master?.dateOfBirth);
        const dateOfJoining = formatUtcDate(emp.joiningDate);
        // Emergency Contact
        const emergencyName = master?.emergencyContact1Name?.trim() || master?.emergencyContact2Name?.trim() || '-';
        const emergencyRelation = master?.emergencyContact1Relation?.trim() || master?.emergencyContact2Relation?.trim() || '-';
        const emergencyPhone = master?.emergencyContact1Mobile?.trim() || master?.emergencyContact2Mobile?.trim() || '-';
        // Resident address (fallback to permanent address with note)
        const notes = [];
        const currentAddressParts = [
            master?.currentAddressLine1,
            master?.currentAddressLine2,
            master?.currentCity,
            master?.currentState,
            master?.currentPincode,
        ].filter(Boolean).map((s) => s.trim()).filter(Boolean);
        let residentAddress = '-';
        if (currentAddressParts.length > 0) {
            residentAddress = currentAddressParts.join(', ');
        }
        else {
            const permanentAddressParts = [
                master?.permanentAddressLine1,
                master?.permanentAddressLine2,
                master?.permanentCity,
                master?.permanentState,
                master?.permanentPincode,
            ].filter(Boolean).map((s) => s.trim()).filter(Boolean);
            if (permanentAddressParts.length > 0) {
                residentAddress = permanentAddressParts.join(', ');
                notes.push('Using permanent address as fallback');
            }
        }
        // Company settings block
        let companyConfig = { ...DEFAULT_COMPANY_CARD_CONFIG };
        try {
            const settings = await AdminService.getSettings(companyId);
            if (settings?.generalConfig) {
                if (settings.generalConfig.companyName && settings.generalConfig.companyName !== 'CMK Enterprise HQ') {
                    companyConfig.name = settings.generalConfig.companyName;
                }
                if (settings.generalConfig.hqAddress && !settings.generalConfig.hqAddress.includes('CMK Enterprise HQ')) {
                    companyConfig.address = settings.generalConfig.hqAddress;
                }
                if (settings.generalConfig.contactNo) {
                    companyConfig.contactNo = settings.generalConfig.contactNo;
                }
                if (settings.generalConfig.email) {
                    companyConfig.email = settings.generalConfig.email;
                }
                if (settings.generalConfig.website) {
                    companyConfig.website = settings.generalConfig.website;
                }
            }
        }
        catch {
            // Keep DEFAULT_COMPANY_CARD_CONFIG on error
        }
        // Missing fields checklist
        const missingFields = [];
        const hasPhoto = Boolean(emp.user.avatar || master?.avatar || emp.faceEnrollment?.facePhotoUrl);
        if (!hasPhoto)
            missingFields.push('photo');
        if (!master?.bloodGroup)
            missingFields.push('bloodGroup');
        if (!master?.dateOfBirth)
            missingFields.push('dateOfBirth');
        if (!emp.joiningDate)
            missingFields.push('dateOfJoining');
        if (!master?.emergencyContact1Mobile && !master?.emergencyContact2Mobile)
            missingFields.push('emergencyContact');
        if (residentAddress === '-')
            missingFields.push('residentAddress');
        return {
            employeeId: emp.id,
            fullName,
            salutation,
            employeeCode,
            designation,
            mobile,
            photoUrl,
            bloodGroup,
            dateOfBirth,
            dateOfJoining,
            emergencyContact: {
                name: emergencyName,
                relation: emergencyRelation,
                phone: emergencyPhone,
            },
            residentAddress,
            company: companyConfig,
            missingFields,
            notes: notes.length > 0 ? notes : undefined,
            generatedAt: new Date().toISOString(),
        };
    }
}
