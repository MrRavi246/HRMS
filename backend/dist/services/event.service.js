import { prisma } from '../config/prisma.js';
import { getIstToday, getNextOccurrence, yearsCompleted, parseMonthDay } from '../utils/celebrationDates.js';
export class EventService {
    /**
     * Retrieve all company events with filtering
     */
    static async getEvents(companyId, filters) {
        const where = { companyId };
        if (filters?.eventType && filters.eventType !== 'all') {
            where.eventType = filters.eventType;
        }
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters?.search && filters.search.trim()) {
            where.OR = [
                { title: { contains: filters.search.trim(), mode: 'insensitive' } },
                { description: { contains: filters.search.trim(), mode: 'insensitive' } },
                { venue: { contains: filters.search.trim(), mode: 'insensitive' } },
            ];
        }
        const events = await prisma.companyEvent.findMany({
            where,
            orderBy: { eventDate: 'asc' },
        });
        return events;
    }
    /**
     * Create a new company upcoming event (e.g. Holi Celebration, Townhall)
     */
    static async createEvent(companyId, input) {
        const event = await prisma.companyEvent.create({
            data: {
                companyId,
                title: input.title,
                description: input.description,
                eventType: input.eventType || 'celebration',
                eventDate: new Date(input.eventDate),
                startTime: input.startTime || '10:00 AM',
                endTime: input.endTime || '05:00 PM',
                isAllDay: input.isAllDay || false,
                venue: input.venue || 'Corporate Campus & Lawns',
                targetAudience: input.targetAudience || 'all',
                branchId: input.branchId,
                departmentId: input.departmentId,
                bannerUrl: input.bannerUrl,
                themeColor: input.themeColor || '#EC4899',
                organizer: input.organizer || 'HR & Employee Engagement Team',
                dressCode: input.dressCode,
                status: 'upcoming',
                createdById: input.createdById,
                createdByName: input.createdByName,
            },
        });
        return event;
    }
    /**
     * Update an existing event
     */
    static async updateEvent(id, input) {
        const data = { ...input };
        if (input.eventDate) {
            data.eventDate = new Date(input.eventDate);
        }
        const updated = await prisma.companyEvent.update({
            where: { id },
            data,
        });
        return updated;
    }
    /**
     * Delete an event
     */
    static async deleteEvent(id) {
        return await prisma.companyEvent.delete({
            where: { id },
        });
    }
    /**
     * Increment RSVP count for an event
     */
    static async rsvpEvent(id) {
        return await prisma.companyEvent.update({
            where: { id },
            data: {
                rsvpCount: { increment: 1 },
            },
        });
    }
    /**
     * Retrieve employee achievements
     */
    static async getAchievements(companyId, filters) {
        const where = { companyId };
        if (filters?.employeeId) {
            where.employeeId = filters.employeeId;
        }
        if (filters?.category && filters.category !== 'all') {
            where.category = filters.category;
        }
        return await prisma.employeeAchievement.findMany({
            where,
            orderBy: { awardDate: 'desc' },
            include: {
                employee: {
                    select: {
                        employeeCode: true,
                        user: {
                            select: {
                                name: true,
                                avatar: true,
                            },
                        },
                    },
                },
            },
        });
    }
    /**
     * Record a new employee achievement
     */
    static async createAchievement(companyId, input) {
        return await prisma.employeeAchievement.create({
            data: {
                companyId,
                employeeId: input.employeeId,
                employeeCode: input.employeeCode,
                employeeName: input.employeeName,
                department: input.department,
                title: input.title,
                category: input.category || 'excellence',
                description: input.description,
                awardDate: new Date(input.awardDate),
                badgeIcon: input.badgeIcon || 'trophy',
                awardedBy: input.awardedBy || 'Management & HR Committee',
            },
        });
    }
    /**
     * Aggregate Upcoming Celebrations Summary:
     * 1. Company Upcoming Events (Festivals like Holi, Townhalls, Milestones)
     * 2. Upcoming Employee Birthdays (Calculated from Date of Birth)
     * 3. Upcoming Work Anniversaries (Calculated from Joining Date)
     * 4. Upcoming Marriage Anniversaries (Calculated from Wedding Date)
     * 5. Recent Achievements
     */
    static async getCelebrationsSummary(companyId, options) {
        const todayIst = getIstToday();
        const rawDays = options?.days ? parseInt(String(options.days), 10) : 30;
        const windowDays = [7, 30, 90].includes(rawDays) ? rawDays : 30;
        // Resolve valid companyId fallback (default to CMK Enterprise HQ if unset or placeholder)
        let targetCompanyId = companyId;
        if (!targetCompanyId || targetCompanyId === 'company-1') {
            const defaultCompany = await prisma.company.findFirst({
                where: {
                    OR: [{ id: 'comp-cmk-01' }, { slug: 'cmk-enterprise' }, { status: 'active' }],
                },
                select: { id: true },
            });
            targetCompanyId = defaultCompany?.id || 'comp-cmk-01';
        }
        // 1. Fetch upcoming company events
        const todayUtc = new Date(Date.UTC(todayIst.year, todayIst.month - 1, todayIst.day));
        const upcomingEvents = await prisma.companyEvent.findMany({
            where: {
                companyId: targetCompanyId,
                eventDate: {
                    gte: todayUtc,
                },
            },
            orderBy: { eventDate: 'asc' },
            take: 20,
        });
        // 2. Build where filter for active employees
        const employeeWhere = {
            companyId: targetCompanyId,
            status: 'active',
        };
        if (options?.department && options.department !== 'all') {
            employeeWhere.department = options.department;
        }
        if (options?.branch && options.branch !== 'all') {
            employeeWhere.branch = options.branch;
        }
        // Fetch active employees with needed fields (privacy: NEVER select age or return birth/marriage years)
        const employees = await prisma.employee.findMany({
            where: employeeWhere,
            select: {
                id: true,
                employeeCode: true,
                department: true,
                designation: true,
                branch: true,
                joiningDate: true,
                user: {
                    select: {
                        name: true,
                        avatar: true,
                    },
                },
                faceEnrollment: {
                    select: {
                        facePhotoUrl: true,
                    },
                },
                master: {
                    select: {
                        dateOfBirth: true,
                        maritalStatus: true,
                        marriageDate: true,
                    },
                },
            },
        });
        const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const upcomingBirthdays = [];
        const upcomingWorkAnniversaries = [];
        const upcomingMarriageAnniversaries = [];
        for (const emp of employees) {
            const empName = emp.user?.name || 'Staff Member';
            const userAv = emp.user?.avatar?.trim() || null;
            const isPlaceholder = !userAv || userAv.includes('photo-1534528741775-53994a69daeb') || userAv.includes('api.dicebear.com');
            const facePhoto = emp.faceEnrollment?.facePhotoUrl?.trim() || null;
            let avatar = null;
            if (userAv && !isPlaceholder) {
                avatar = userAv;
            }
            else if (facePhoto && facePhoto !== 'null' && facePhoto !== 'undefined') {
                avatar = facePhoto;
            }
            const code = emp.employeeCode || emp.id;
            const dept = emp.department || 'General';
            const desig = emp.designation || 'Staff';
            const branch = emp.branch || 'Headquarters';
            // 1. Birthday: Day and month only; NEVER expose birth year or age
            if (emp.master?.dateOfBirth) {
                const dobParts = parseMonthDay(emp.master.dateOfBirth);
                if (dobParts) {
                    const occ = getNextOccurrence(dobParts.month, dobParts.day, todayIst);
                    if (occ.daysAway <= windowDays) {
                        const dateStr = `${String(occ.celebrationDay).padStart(2, '0')} ${MONTH_NAMES[occ.celebrationMonth - 1]}`;
                        upcomingBirthdays.push({
                            employeeId: emp.id,
                            employeeCode: code,
                            employeeName: empName,
                            name: empName,
                            avatar,
                            photoUrl: avatar || `/api/v1/employees/${emp.id}/photo`,
                            department: dept,
                            designation: desig,
                            branch,
                            day: occ.celebrationDay,
                            month: occ.celebrationMonth,
                            nextDate: occ.nextDate,
                            daysAway: occ.daysAway,
                            dateStr,
                            isToday: occ.daysAway === 0,
                            // Backwards compatibility keys
                            id: `bday-${code}-${occ.nextDate}`,
                            type: 'birthday',
                            eventDate: occ.nextDate,
                            daysLeft: occ.daysAway,
                            milestone: 'Birthday',
                            wished: false,
                        });
                    }
                }
            }
            // 2. Work Anniversaries: Show only employees completing 1 or more full years (exclude joining year 0)
            if (emp.joiningDate) {
                const jParts = parseMonthDay(emp.joiningDate);
                if (jParts) {
                    const occ = getNextOccurrence(jParts.month, jParts.day, todayIst);
                    if (occ.daysAway <= windowDays) {
                        const years = yearsCompleted(emp.joiningDate, occ);
                        if (years >= 1) {
                            const dateStr = `${String(occ.celebrationDay).padStart(2, '0')} ${MONTH_NAMES[occ.celebrationMonth - 1]}`;
                            upcomingWorkAnniversaries.push({
                                employeeId: emp.id,
                                employeeCode: code,
                                employeeName: empName,
                                name: empName,
                                avatar,
                                photoUrl: avatar || `/api/v1/employees/${emp.id}/photo`,
                                department: dept,
                                designation: desig,
                                branch,
                                day: occ.celebrationDay,
                                month: occ.celebrationMonth,
                                years,
                                yearsCompleted: years,
                                milestoneYear: years,
                                nextDate: occ.nextDate,
                                daysAway: occ.daysAway,
                                dateStr,
                                isToday: occ.daysAway === 0,
                                // Backwards compatibility keys
                                id: `work-${code}-${occ.nextDate}`,
                                type: 'work_anniversary',
                                eventDate: occ.nextDate,
                                daysLeft: occ.daysAway,
                                milestone: `${years} Year${years > 1 ? 's' : ''}`,
                                joiningDate: emp.joiningDate instanceof Date ? emp.joiningDate.toISOString().split('T')[0] : String(emp.joiningDate).split('T')[0],
                                wished: false,
                            });
                        }
                    }
                }
            }
            // 3. Marriage Anniversaries: Show only employees who have a marriage date; show number of years and day/month, NEVER the marriage year
            if (emp.master?.marriageDate && emp.master.maritalStatus?.trim().toLowerCase() === 'married') {
                const mParts = parseMonthDay(emp.master.marriageDate);
                if (mParts) {
                    const occ = getNextOccurrence(mParts.month, mParts.day, todayIst);
                    if (occ.daysAway <= windowDays) {
                        const years = yearsCompleted(emp.master.marriageDate, occ);
                        const dateStr = `${String(occ.celebrationDay).padStart(2, '0')} ${MONTH_NAMES[occ.celebrationMonth - 1]}`;
                        upcomingMarriageAnniversaries.push({
                            employeeId: emp.id,
                            employeeCode: code,
                            employeeName: empName,
                            name: empName,
                            avatar,
                            photoUrl: avatar || `/api/v1/employees/${emp.id}/photo`,
                            department: dept,
                            designation: desig,
                            branch,
                            day: occ.celebrationDay,
                            month: occ.celebrationMonth,
                            years,
                            yearsCompleted: years,
                            milestoneYear: years,
                            nextDate: occ.nextDate,
                            daysAway: occ.daysAway,
                            dateStr,
                            isToday: occ.daysAway === 0,
                            // Backwards compatibility keys
                            id: `marr-${code}-${occ.nextDate}`,
                            type: 'marriage_anniversary',
                            eventDate: occ.nextDate,
                            daysLeft: occ.daysAway,
                            milestone: `${years} Year${years > 1 ? 's' : ''} Anniversary`,
                            wished: false,
                        });
                    }
                }
            }
        }
        // Sort by daysAway ascending
        upcomingBirthdays.sort((a, b) => a.daysAway - b.daysAway);
        upcomingWorkAnniversaries.sort((a, b) => a.daysAway - b.daysAway);
        upcomingMarriageAnniversaries.sort((a, b) => a.daysAway - b.daysAway);
        const todayCount = upcomingBirthdays.filter((b) => b.daysAway === 0).length +
            upcomingWorkAnniversaries.filter((w) => w.daysAway === 0).length +
            upcomingMarriageAnniversaries.filter((m) => m.daysAway === 0).length;
        const counts = {
            birthdays: upcomingBirthdays.length,
            workAnniversaries: upcomingWorkAnniversaries.length,
            marriageAnniversaries: upcomingMarriageAnniversaries.length,
        };
        // 4. Fetch recent achievements
        const recentAchievements = await prisma.employeeAchievement.findMany({
            where: { companyId: targetCompanyId },
            orderBy: { awardDate: 'desc' },
            take: 15,
        });
        return {
            windowDays,
            generatedFor: todayIst.dateStr,
            todayCount,
            counts,
            birthdays: upcomingBirthdays,
            workAnniversaries: upcomingWorkAnniversaries,
            marriageAnniversaries: upcomingMarriageAnniversaries,
            companyEvents: upcomingEvents,
            achievements: recentAchievements,
            totalCelebrationsThisMonth: upcomingBirthdays.length + upcomingWorkAnniversaries.length + upcomingMarriageAnniversaries.length,
        };
    }
}
