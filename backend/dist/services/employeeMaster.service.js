import { prisma } from '../config/prisma.js';
import { updateMarriageDateSchema } from '../validators/employee.validator.js';
import { resolveCanonicalEmployeeAvatar } from '../utils/avatar.js';
import { SocketService } from './socket.service.js';
import { NotificationService } from './notification.service.js';
export class EmployeeMasterService {
    /**
     * Helper to recalculate completion percentage & pending checklist
     */
    static computeCompletion(master) {
        const pending = [];
        let totalPoints = 0;
        let earnedPoints = 0;
        function check(cond, pts, itemDesc) {
            totalPoints += pts;
            if (cond) {
                earnedPoints += pts;
            }
            else {
                pending.push(itemDesc);
            }
        }
        // Section 1: Identity & Basic (28 pts)
        check(Boolean(master.fullName || (master.firstName && master.lastName)), 4, 'Full Name (Section 1)');
        check(Boolean(master.gender), 3, 'Gender (Section 1)');
        check(Boolean(master.dateOfBirth), 4, 'Date of Birth (Section 1)');
        check(Boolean(master.bloodGroup), 3, 'Blood Group (Section 1)');
        check(Boolean(master.maritalStatus), 3, 'Marital Status (Section 1)');
        if (master.maritalStatus === 'Married') {
            check(Boolean(master.marriageDate || master.marriageAnniversaryDate), 2, 'Marriage Date (Section 1)');
        }
        check(Boolean(master.personalMobile), 4, 'Personal Mobile (Section 1)');
        check(Boolean(master.personalEmail), 3, 'Personal Email (Section 1)');
        check(Boolean(master.aadhaarNumber && String(master.aadhaarNumber).trim().length >= 10), 4, 'Aadhaar Card Number (Section 1)');
        check(Boolean(master.panNumber && String(master.panNumber).trim().length >= 8), 4, 'PAN Card Number (Section 1)');
        // Section 2: Contact & Address (16 pts)
        check(Boolean(master.currentCity && master.currentAddressLine1), 8, 'Current Residential Address (Section 2)');
        check(Boolean(master.permanentCity || master.isPermanentSameAsCurrent), 8, 'Permanent Home Address (Section 2)');
        // Section 3: Emergency Contact (16 pts)
        check(Boolean(master.emergencyContact1Name && master.emergencyContact1Mobile), 10, 'Primary Emergency Contact (Section 3)');
        check(Boolean(master.emergencyContact2Name && master.emergencyContact2Mobile), 6, 'Secondary Emergency Contact (Optional / Section 3)');
        // Section 4: Employment Information (15 pts)
        check(Boolean(master.employmentType), 3, 'Employment Type (Section 4)');
        check(Boolean(master.grade), 3, 'Grade & Band (Section 4)');
        check(Boolean(master.weeklyOff), 3, 'Weekly Off (Section 4)');
        check(Boolean(master.workMode), 3, 'Work Mode (Section 4)');
        check(Boolean(master.confirmationDate || master.probationPeriod), 3, 'Probation / Confirmation Status (Section 4)');
        // Section 5: Hierarchy (5 pts)
        check(Boolean(master.companyName), 3, 'Company Name (Section 5)');
        check(Boolean(master.departmentHead || master.hrBusinessPartner), 2, 'Department Head / HRBP (Section 5)');
        // Section 6: Recruitment & Joining (10 pts)
        check(Boolean(master.recruitmentSource), 4, 'Recruitment Source (Section 6)');
        check(Boolean(master.joiningLocation), 3, 'Joining Location (Section 6)');
        const docs = master.joiningDocuments;
        const hasDocs = docs && typeof docs === 'object' && Object.keys(docs).length > 0;
        check(Boolean(hasDocs), 3, 'Joining Documents Verification (Section 6)');
        // Section 7: Education & Qualification (10 pts)
        const hasEdu = Array.isArray(master.educationList) && master.educationList.length > 0;
        check(hasEdu, 10, 'Educational Qualifications (Section 7)');
        const percentage = Math.min(100, Math.round((earnedPoints / totalPoints) * 100));
        const isCompleted = percentage >= 95;
        return { percentage, pendingItems: pending, isCompleted };
    }
    /**
     * Find employee record by UUID or employeeCode
     */
    static async resolveEmployee(companyId, idOrCode) {
        const clean = String(idOrCode).trim();
        return prisma.employee.findFirst({
            where: {
                companyId,
                OR: [
                    { id: clean },
                    { userId: clean },
                    { employeeCode: clean },
                    { employeeCode: clean.replace(/^#/, '') },
                    { employeeCode: clean.replace(/^emp-cmk-/, '') },
                    { id: `emp-cmk-${clean}` },
                    { user: { email: clean } }
                ]
            },
            include: {
                user: { select: { id: true, name: true, email: true, phone: true, avatar: true, role: true } },
                master: true,
                faceEnrollment: { select: { id: true, facePhotoUrl: true } },
            }
        });
    }
    /**
     * Get employee master dossier. Auto-creates default if not yet created.
     */
    static async getMaster(companyId, idOrCode, caller) {
        const emp = await this.resolveEmployee(companyId, idOrCode);
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        let master = emp.master;
        if (!master) {
            // Lazy initialize master
            const nameParts = (emp.user.name || '').trim().split(/\s+/);
            const firstName = nameParts[0] || '';
            const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
            const middleName = nameParts.length > 2 ? nameParts.slice(1, -1).join(' ') : '';
            const initialData = {
                companyId,
                employeeId: emp.id,
                firstName,
                middleName,
                lastName,
                fullName: emp.user.name,
                gender: 'Male',
                personalMobile: emp.phone || emp.user.phone || '+91 98765 43210',
                personalEmail: emp.user.email,
                officialEmail: `${emp.employeeCode.toLowerCase()}@cmkindia.com`,
                aadhaarNumber: emp.aadharNumber || '',
                panNumber: emp.panNumber || '',
                drivingLicenseNumber: emp.drivingLicense || '',
                passportNumber: emp.passportNumber || '',
                employmentType: 'Permanent',
                grade: 'STAFF',
                weeklyOff: 'Sunday',
                workMode: emp.workingSite === 'Office' ? 'Office' : 'Office',
                companyName: 'CMK Electro Power Pvt. Ltd.',
                joiningLocation: emp.branch || 'Rajkot',
                recruitmentSource: 'Walk-in',
                verificationStatus: 'pending'
            };
            const metrics = this.computeCompletion(initialData);
            initialData.completionPercentage = metrics.percentage;
            initialData.pendingItems = metrics.pendingItems;
            initialData.isCompleted = metrics.isCompleted;
            master = await prisma.employeeMaster.create({
                data: initialData
            });
        }
        const { avatar: resolvedAvatar, facePhotoUrl } = resolveCanonicalEmployeeAvatar({
            id: emp.id,
            user: { avatar: emp.user.avatar },
            faceEnrollment: emp.faceEnrollment || null,
        });
        return {
            employee: {
                id: emp.id,
                employee_code: emp.employeeCode,
                name: emp.user.name,
                email: emp.user.email,
                avatar: resolvedAvatar,
                facePhotoUrl,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                joining_date: emp.joiningDate ? emp.joiningDate.toISOString().split('T')[0] : '',
                shift: emp.shift,
                status: emp.status,
                role: emp.user.role.name
            },
            master: {
                ...master,
                marriageDate: master.marriageDate ? master.marriageDate.toISOString() : null,
                marriageAnniversaryDate: master.marriageDate ? master.marriageDate.toISOString() : null,
                avatar: resolvedAvatar,
                facePhotoUrl
            }
        };
    }
    /**
     * Update employee master record
     */
    static async updateMaster(companyId, idOrCode, payload, updater) {
        const emp = await this.resolveEmployee(companyId, idOrCode);
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        const isElevated = updater.role === 'super_admin' || updater.role === 'hr_manager';
        const isSelf = updater.employeeId === emp.id;
        if (!isElevated && !isSelf) {
            throw new Error('ACCESS_DENIED');
        }
        // Existing master
        let master = emp.master;
        if (!master) {
            master = await prisma.employeeMaster.create({
                data: {
                    companyId,
                    employeeId: emp.id,
                    fullName: emp.user.name,
                    officialEmail: `${emp.employeeCode.toLowerCase()}@cmkindia.com`,
                    verificationStatus: 'pending'
                }
            });
        }
        // Separate privileged fields if regular employee is editing
        const updateData = {};
        // Alias normalization for marriage date / marriage anniversary date
        if (payload.marriageAnniversaryDate !== undefined && payload.marriageDate === undefined) {
            payload.marriageDate = payload.marriageAnniversaryDate;
        }
        if (payload.marriageDate !== undefined && payload.marriageAnniversaryDate === undefined) {
            payload.marriageAnniversaryDate = payload.marriageDate;
        }
        // Fields anyone (self or elevated) can edit
        const editableFields = [
            'avatar',
            'firstName', 'middleName', 'lastName', 'fullName', 'gender', 'dateOfBirth', 'age',
            'bloodGroup', 'maritalStatus', 'marriageDate', 'nationality', 'personalMobile', 'personalEmail',
            'aadhaarNumber', 'panNumber', 'drivingLicenseNumber', 'passportNumber', 'passportExpiryDate',
            'currentAddressLine1', 'currentAddressLine2', 'currentCity', 'currentState', 'currentDistrict', 'currentPincode', 'currentCountry',
            'permanentAddressLine1', 'permanentAddressLine2', 'permanentCity', 'permanentState', 'permanentDistrict', 'permanentPincode', 'permanentCountry',
            'isPermanentSameAsCurrent',
            'emergencyContact1Name', 'emergencyContact1Relation', 'emergencyContact1Mobile', 'emergencyContact1Alternate', 'emergencyContact1Address', 'emergencyContact1Email', 'emergencyContact1Priority',
            'emergencyContact2Name', 'emergencyContact2Relation', 'emergencyContact2Mobile', 'emergencyContact2Alternate', 'emergencyContact2Address', 'emergencyContact2Email', 'emergencyContact2Priority',
            'educationList', 'certificationsList', 'previousEmployments', 'joiningDocuments'
        ];
        for (const f of editableFields) {
            if (payload[f] !== undefined) {
                if (f === 'dateOfBirth' || f === 'passportExpiryDate' || f === 'marriageDate') {
                    if (payload[f] && typeof payload[f] === 'string') {
                        const parsed = new Date(payload[f]);
                        updateData[f] = isNaN(parsed.getTime()) ? null : parsed;
                    }
                    else if (payload[f] instanceof Date) {
                        updateData[f] = payload[f];
                    }
                    else {
                        updateData[f] = null;
                    }
                }
                else {
                    updateData[f] = payload[f];
                }
            }
        }
        // Validation for marriageDate: only editable when maritalStatus is 'Married', not in future, after DOB
        const effectiveMaritalStatus = updateData.maritalStatus !== undefined ? updateData.maritalStatus : master.maritalStatus;
        const effectiveDob = updateData.dateOfBirth !== undefined ? updateData.dateOfBirth : master.dateOfBirth;
        if (payload.marriageDate !== undefined && payload.marriageDate !== null && payload.marriageDate !== '') {
            const valResult = updateMarriageDateSchema.safeParse({
                maritalStatus: effectiveMaritalStatus,
                marriageDate: payload.marriageDate,
                dateOfBirth: effectiveDob,
            });
            if (!valResult.success) {
                const firstError = valResult.error.issues[0]?.message || 'Validation error for marriage date';
                throw new Error(`VALIDATION_ERROR: ${firstError}`);
            }
        }
        // Clearing marital status away from 'Married' preserves the stored marriage date (do not delete data silently)
        if (updateData.maritalStatus !== undefined && updateData.maritalStatus !== 'Married') {
            delete updateData.marriageDate;
        }
        // Auto-calculate full name if not explicitly passed
        if (updateData.firstName || updateData.lastName) {
            const fn = updateData.firstName || master.firstName || '';
            const mn = updateData.middleName || master.middleName || '';
            const ln = updateData.lastName || master.lastName || '';
            updateData.fullName = [fn, mn, ln].filter(Boolean).join(' ');
        }
        // Auto-calculate age if DOB is provided
        if (updateData.dateOfBirth) {
            const diff = Date.now() - new Date(updateData.dateOfBirth).getTime();
            const ageDate = new Date(diff);
            updateData.age = Math.abs(ageDate.getUTCFullYear() - 1970);
        }
        // Automatically sync permanent address if isPermanentSameAsCurrent is enabled
        if (updateData.isPermanentSameAsCurrent) {
            updateData.permanentAddressLine1 = updateData.currentAddressLine1 !== undefined ? updateData.currentAddressLine1 : master.currentAddressLine1;
            updateData.permanentAddressLine2 = updateData.currentAddressLine2 !== undefined ? updateData.currentAddressLine2 : master.currentAddressLine2;
            updateData.permanentCity = updateData.currentCity !== undefined ? updateData.currentCity : master.currentCity;
            updateData.permanentState = updateData.currentState !== undefined ? updateData.currentState : master.currentState;
            updateData.permanentDistrict = updateData.currentDistrict !== undefined ? updateData.currentDistrict : master.currentDistrict;
            updateData.permanentPincode = updateData.currentPincode !== undefined ? updateData.currentPincode : master.currentPincode;
            updateData.permanentCountry = updateData.currentCountry !== undefined ? updateData.currentCountry : master.currentCountry;
        }
        // Elevated-only fields (official employment, hierarchy & HR verification)
        if (isElevated) {
            const elevatedFields = [
                'officialEmail', 'employmentType', 'subDepartment', 'grade', 'jobLevel', 'functionalHead',
                'location', 'zone', 'costCentre', 'businessUnit', 'probationPeriod', 'probationEndDate',
                'confirmationDate', 'employmentCategory', 'weeklyOff', 'workMode',
                'companyName', 'division', 'region', 'secondLevelManager', 'departmentHead', 'hrBusinessPartner',
                'recruitmentSource', 'referredBy', 'recruitmentAgency', 'applicationDate', 'interviewDate',
                'selectedDate', 'offerLetterDate', 'offerLetterNumber', 'joiningLocation', 'joiningDesignation',
                'previousExperienceYears', 'totalExperienceYears', 'relevantExperienceYears',
                'verificationStatus', 'verifiedBy', 'verifiedAt', 'rejectionReason', 'notes'
            ];
            for (const f of elevatedFields) {
                if (payload[f] !== undefined) {
                    if (['probationEndDate', 'confirmationDate', 'applicationDate', 'interviewDate', 'selectedDate', 'offerLetterDate', 'verifiedAt'].includes(f)) {
                        updateData[f] = payload[f] ? new Date(payload[f]) : null;
                    }
                    else {
                        updateData[f] = payload[f];
                    }
                }
            }
            // If status changed to verified, record timestamp & verifier
            if (payload.verificationStatus === 'verified' && master.verificationStatus !== 'verified') {
                updateData.verifiedAt = new Date();
                updateData.verifiedBy = updater.userId || 'HR Administrator';
            }
        }
        else {
            // If employee updated their details, set status back to in_review if it was rejected/pending
            if (master.verificationStatus === 'rejected') {
                updateData.verificationStatus = 'in_review';
            }
        }
        // Merge with existing for completion evaluation
        const merged = { ...master, ...updateData };
        const completionResult = this.computeCompletion(merged);
        updateData.completionPercentage = completionResult.percentage;
        updateData.pendingItems = completionResult.pendingItems;
        updateData.isCompleted = completionResult.isCompleted;
        const updatedMaster = await prisma.employeeMaster.update({
            where: { id: master.id },
            data: updateData
        });
        // Synchronize corresponding core fields to Employee & User records
        const empSyncData = {};
        if (updateData.panNumber !== undefined)
            empSyncData.panNumber = updateData.panNumber;
        if (updateData.aadhaarNumber !== undefined)
            empSyncData.aadharNumber = updateData.aadhaarNumber;
        if (updateData.drivingLicenseNumber !== undefined)
            empSyncData.drivingLicense = updateData.drivingLicenseNumber;
        if (updateData.passportNumber !== undefined)
            empSyncData.passportNumber = updateData.passportNumber;
        if (updateData.personalMobile !== undefined)
            empSyncData.phone = updateData.personalMobile;
        if (isElevated) {
            if (payload.department)
                empSyncData.department = payload.department;
            if (payload.designation)
                empSyncData.designation = payload.designation;
            if (payload.branch)
                empSyncData.branch = payload.branch;
            if (payload.shift)
                empSyncData.shift = payload.shift;
            if (payload.status)
                empSyncData.status = payload.status;
        }
        if (Object.keys(empSyncData).length > 0) {
            await prisma.employee.update({
                where: { id: emp.id },
                data: empSyncData
            });
        }
        // Sync User name / phone / avatar if updated
        const finalAvatar = payload.avatar || updateData.avatar || undefined;
        if (updateData.fullName || updateData.personalMobile || finalAvatar) {
            await prisma.user.update({
                where: { id: emp.userId },
                data: {
                    name: updateData.fullName || undefined,
                    phone: updateData.personalMobile || undefined,
                    avatar: finalAvatar,
                }
            });
        }
        try {
            const refreshedUser = await prisma.user.findUnique({
                where: { id: emp.userId },
                include: { role: true },
            });
            const refreshedEmp = await prisma.employee.findUnique({
                where: { id: emp.id },
                include: { faceEnrollment: { select: { id: true, facePhotoUrl: true } } },
            });
            if (refreshedUser && refreshedEmp) {
                const canonical = resolveCanonicalEmployeeAvatar({
                    id: refreshedEmp.id,
                    user: { avatar: refreshedUser.avatar },
                    faceEnrollment: refreshedEmp.faceEnrollment || null,
                });
                SocketService.emitEmployeeUpdated(companyId, {
                    id: refreshedEmp.id,
                    userId: refreshedEmp.userId,
                    employee_code: refreshedEmp.employeeCode,
                    employeeCode: refreshedEmp.employeeCode,
                    name: refreshedUser.name,
                    email: refreshedUser.email,
                    avatar: canonical.avatar,
                    facePhotoUrl: canonical.facePhotoUrl,
                    phone: refreshedEmp.phone || refreshedUser.phone,
                    department: refreshedEmp.department,
                    designation: refreshedEmp.designation,
                    branch: refreshedEmp.branch,
                    shift: refreshedEmp.shift,
                    status: refreshedEmp.status,
                    role: refreshedUser.role.name,
                    allowMobilePunch: Boolean(refreshedEmp.allowMobilePunch),
                });
            }
        }
        catch (e) {
            console.warn('[EmployeeMaster] Notice: could not emit employee update socket:', e.message);
        }
        if (payload.dateOfBirth !== undefined || payload.marriageDate !== undefined || payload.maritalStatus !== undefined) {
            NotificationService.invalidateCelebrationCache(companyId);
            NotificationService.runDailyCelebrationNotifications(companyId, true).catch(() => { });
        }
        const canonicalReturn = resolveCanonicalEmployeeAvatar({
            id: emp.id,
            user: { avatar: finalAvatar || emp.user.avatar },
            faceEnrollment: emp.faceEnrollment || null,
        });
        return {
            ...updatedMaster,
            marriageDate: updatedMaster.marriageDate ? updatedMaster.marriageDate.toISOString() : null,
            marriageAnniversaryDate: updatedMaster.marriageDate ? updatedMaster.marriageDate.toISOString() : null,
            avatar: canonicalReturn.avatar,
            facePhotoUrl: canonicalReturn.facePhotoUrl,
        };
    }
    /**
     * Pending Tracker for HR & Super Admin: List all employees with comprehensive master completion audit
     */
    static async getPendingTracker(companyId, filters) {
        const where = filters.scope && !filters.scope.isCompanyWide
            ? filters.scope.employeeWhere({ companyId })
            : { companyId };
        where.status = { notIn: ['terminated', 'resigned'] };
        if (filters.department && filters.department !== 'all') {
            where.department = filters.department;
        }
        const employees = await prisma.employee.findMany({
            where,
            include: {
                user: { select: { id: true, name: true, email: true, phone: true, avatar: true, role: true } },
                master: true,
                faceEnrollment: { select: { id: true, facePhotoUrl: true } },
            },
            orderBy: { employeeCode: 'asc' }
        });
        let records = employees.map((emp) => {
            let master = emp.master;
            if (!master) {
                // Fallback synthetic calculation
                const hasAadhaar = Boolean(emp.aadharNumber);
                const hasPan = Boolean(emp.panNumber);
                const pendingItems = [];
                if (!hasAadhaar)
                    pendingItems.push('Aadhaar Card Number (Section 1)');
                if (!hasPan)
                    pendingItems.push('PAN Card Number (Section 1)');
                pendingItems.push('Current Residential Address (Section 2)');
                pendingItems.push('Primary Emergency Contact (Section 3)');
                pendingItems.push('Educational Qualifications (Section 7)');
                return {
                    id: emp.id,
                    masterId: null,
                    employeeCode: emp.employeeCode,
                    name: emp.user.name,
                    email: emp.user.email,
                    avatar: resolveCanonicalEmployeeAvatar(emp).avatar,
                    department: emp.department,
                    designation: emp.designation,
                    branch: emp.branch,
                    phone: emp.phone || emp.user.phone || '+91 98765 43210',
                    joiningDate: emp.joiningDate ? emp.joiningDate.toISOString().split('T')[0] : '',
                    status: emp.status,
                    completionPercentage: 55,
                    isCompleted: false,
                    verificationStatus: 'pending',
                    verifiedBy: null,
                    verifiedAt: null,
                    pendingItems,
                    pendingCount: pendingItems.length,
                    lastRemindedAt: null
                };
            }
            const pendingItems = master.pendingItems || [];
            return {
                id: emp.id,
                masterId: master.id,
                employeeCode: emp.employeeCode,
                name: master.fullName || emp.user.name,
                email: master.personalEmail || emp.user.email,
                officialEmail: master.officialEmail,
                avatar: emp.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                phone: master.personalMobile || emp.phone || emp.user.phone || '+91 98765 43210',
                joiningDate: emp.joiningDate ? emp.joiningDate.toISOString().split('T')[0] : '',
                status: emp.status,
                completionPercentage: master.completionPercentage,
                isCompleted: master.isCompleted,
                verificationStatus: master.verificationStatus,
                verifiedBy: master.verifiedBy,
                verifiedAt: master.verifiedAt,
                pendingItems,
                pendingCount: pendingItems.length,
                lastRemindedAt: master.lastRemindedAt,
                aadhaarNumber: master.aadhaarNumber,
                panNumber: master.panNumber,
                hasEmergencyContact: Boolean(master.emergencyContact1Name && master.emergencyContact1Mobile),
                hasAddress: Boolean(master.currentCity && master.currentAddressLine1),
                hasEducation: Array.isArray(master.educationList) && master.educationList.length > 0,
                hasPreviousExp: Array.isArray(master.previousEmployments) && master.previousEmployments.length > 0,
                updatedAt: master.updatedAt
            };
        });
        // Apply search filter
        if (filters.search && filters.search.trim()) {
            const q = filters.search.trim().toLowerCase();
            records = records.filter((r) => r.name.toLowerCase().includes(q) ||
                r.employeeCode.toLowerCase().includes(q) ||
                r.department.toLowerCase().includes(q) ||
                r.designation.toLowerCase().includes(q) ||
                r.email.toLowerCase().includes(q));
        }
        // Apply completion/verification status filter
        if (filters.status && filters.status !== 'all') {
            if (filters.status === 'complete') {
                records = records.filter((r) => r.completionPercentage >= 95);
            }
            else if (filters.status === 'incomplete') {
                records = records.filter((r) => r.completionPercentage < 95);
            }
            else {
                records = records.filter((r) => r.verificationStatus === filters.status);
            }
        }
        // Apply missing section filter
        if (filters.missingSection && filters.missingSection !== 'all') {
            switch (filters.missingSection) {
                case 'address':
                    records = records.filter((r) => !r.hasAddress || r.pendingItems.some((i) => i.toLowerCase().includes('address')));
                    break;
                case 'emergency':
                    records = records.filter((r) => !r.hasEmergencyContact || r.pendingItems.some((i) => i.toLowerCase().includes('emergency')));
                    break;
                case 'education':
                    records = records.filter((r) => !r.hasEducation || r.pendingItems.some((i) => i.toLowerCase().includes('education')));
                    break;
                case 'statutory':
                    records = records.filter((r) => !r.aadhaarNumber || !r.panNumber || r.pendingItems.some((i) => i.includes('Aadhaar') || i.includes('PAN')));
                    break;
                case 'docs':
                    records = records.filter((r) => r.pendingItems.some((i) => i.toLowerCase().includes('document')));
                    break;
            }
        }
        // Calculate executive KPIs
        const totalCount = records.length;
        const completedCount = records.filter((r) => r.completionPercentage >= 95).length;
        const pendingCount = records.filter((r) => r.completionPercentage < 95).length;
        const inReviewCount = records.filter((r) => r.verificationStatus === 'in_review').length;
        const verifiedCount = records.filter((r) => r.verificationStatus === 'verified').length;
        const missingEmergencyCount = records.filter((r) => !r.hasEmergencyContact).length;
        const missingAddressCount = records.filter((r) => !r.hasAddress).length;
        const missingStatutoryCount = records.filter((r) => !r.aadhaarNumber || !r.panNumber).length;
        const missingEducationCount = records.filter((r) => !r.hasEducation).length;
        const avgCompletion = totalCount > 0
            ? Math.round(records.reduce((sum, r) => sum + r.completionPercentage, 0) / totalCount)
            : 0;
        return {
            metrics: {
                totalEmployees: totalCount,
                completedDossiers: completedCount,
                pendingDossiers: pendingCount,
                inReviewQueue: inReviewCount,
                verifiedDossiers: verifiedCount,
                averageCompletion: avgCompletion,
                missingEmergency: missingEmergencyCount,
                missingAddress: missingAddressCount,
                missingStatutory: missingStatutoryCount,
                missingEducation: missingEducationCount
            },
            records
        };
    }
    /**
     * Verify master dossier (HR approval/rejection)
     */
    static async verifyMaster(companyId, idOrCode, status, options) {
        const emp = await this.resolveEmployee(companyId, idOrCode);
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        let master = emp.master;
        if (!master)
            throw new Error('MASTER_RECORD_NOT_FOUND');
        const updated = await prisma.employeeMaster.update({
            where: { id: master.id },
            data: {
                verificationStatus: status,
                verifiedAt: status === 'verified' ? new Date() : null,
                verifiedBy: status === 'verified' ? (options?.verifiedBy || 'HR Lead') : null,
                rejectionReason: status === 'rejected' ? (options?.rejectionReason || 'Incomplete statutory documents') : null,
                notes: options?.notes || master.notes
            }
        });
        return updated;
    }
    /**
     * Send reminder nudge to employee
     */
    static async sendReminder(companyId, idOrCode, note) {
        const emp = await this.resolveEmployee(companyId, idOrCode);
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        let master = emp.master;
        if (!master)
            throw new Error('MASTER_RECORD_NOT_FOUND');
        await prisma.employeeMaster.update({
            where: { id: master.id },
            data: {
                lastRemindedAt: new Date(),
                notes: note ? `${master.notes ? master.notes + '\n' : ''}[Reminder Sent ${new Date().toLocaleDateString('en-IN')}]: ${note}` : master.notes
            }
        });
        return {
            success: true,
            employeeName: emp.user.name,
            employeeCode: emp.employeeCode,
            remindedAt: new Date().toISOString()
        };
    }
}
