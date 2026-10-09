import { prisma } from '../config/prisma.js';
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
    static async getCelebrationsSummary(companyId) {
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth(); // 0-indexed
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
        const upcomingEvents = await prisma.companyEvent.findMany({
            where: {
                companyId: targetCompanyId,
                eventDate: {
                    gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
                },
            },
            orderBy: { eventDate: 'asc' },
            take: 20,
        });
        // 2. Fetch all active employees with their master dossiers
        let employees = await prisma.employee.findMany({
            where: {
                companyId: targetCompanyId,
                status: 'active',
            },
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
                master: {
                    select: {
                        dateOfBirth: true,
                        maritalStatus: true,
                    },
                },
            },
        });
        // If company had no employees, search across all active workforce as backup
        if (employees.length === 0) {
            employees = await prisma.employee.findMany({
                where: { status: 'active' },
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
                    master: {
                        select: {
                            dateOfBirth: true,
                            maritalStatus: true,
                        },
                    },
                },
            });
        }
        // Helper: timezone-safe component parsing (YYYY-MM-DD)
        const parseDateParts = (raw) => {
            if (!raw)
                return null;
            if (raw instanceof Date) {
                if (isNaN(raw.getTime()))
                    return null;
                const iso = raw.toISOString().split('T')[0];
                const [y, m, d] = iso.split('-').map(Number);
                return { year: y, month: m - 1, day: d };
            }
            const str = String(raw).trim();
            const match = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
            if (match) {
                return {
                    year: parseInt(match[1], 10),
                    month: parseInt(match[2], 10) - 1,
                    day: parseInt(match[3], 10),
                };
            }
            const dObj = new Date(str);
            if (isNaN(dObj.getTime()))
                return null;
            return { year: dObj.getFullYear(), month: dObj.getMonth(), day: dObj.getDate() };
        };
        // Helper: calculate days until next recurring annual date
        const getNextOccurrence = (rawDate) => {
            const parts = parseDateParts(rawDate);
            if (!parts)
                return null;
            const birthMonth = parts.month;
            const birthDay = parts.day;
            let nextDate = new Date(currentYear, birthMonth, birthDay);
            const todayZero = new Date(currentYear, today.getMonth(), today.getDate());
            // If earlier than today, check next year
            if (nextDate.getTime() < todayZero.getTime()) {
                nextDate = new Date(currentYear + 1, birthMonth, birthDay);
            }
            const diffTime = nextDate.getTime() - todayZero.getTime();
            const daysLeft = Math.max(0, Math.round(diffTime / (1000 * 60 * 60 * 24)));
            const milestoneYear = nextDate.getFullYear() - parts.year;
            const y = nextDate.getFullYear();
            const m = String(nextDate.getMonth() + 1).padStart(2, '0');
            const d = String(nextDate.getDate()).padStart(2, '0');
            return {
                dateStr: `${y}-${m}-${d}`,
                daysLeft,
                milestoneYear: milestoneYear > 0 ? milestoneYear : undefined,
            };
        };
        const upcomingBirthdays = [];
        const upcomingWorkAnniversaries = [];
        const upcomingMarriageAnniversaries = [];
        employees.forEach((emp) => {
            const empName = emp.user?.name || 'Staff Member';
            const avatar = emp.user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
            const code = emp.employeeCode || emp.id;
            // 1. Birthday
            const dob = emp.master?.dateOfBirth;
            if (dob) {
                const occ = getNextOccurrence(dob);
                if (occ && occ.daysLeft <= 90) { // within 90 days
                    upcomingBirthdays.push({
                        id: `bday-${code}-${occ.dateStr}`,
                        type: 'birthday',
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        name: empName,
                        avatar,
                        department: emp.department,
                        designation: emp.designation,
                        branch: emp.branch,
                        eventDate: occ.dateStr,
                        daysLeft: occ.daysLeft,
                        milestone: occ.milestoneYear ? `Turns ${occ.milestoneYear}` : 'Birthday',
                        ageTurned: occ.milestoneYear,
                        wished: false,
                    });
                }
            }
            // 2. Work / Joining Anniversary
            const jDate = emp.joiningDate;
            if (jDate) {
                const occ = getNextOccurrence(jDate);
                if (occ && occ.daysLeft <= 90) {
                    const jDateStr = jDate instanceof Date ? jDate.toISOString().split('T')[0] : String(jDate).split('T')[0];
                    upcomingWorkAnniversaries.push({
                        id: `work-${code}-${occ.dateStr}`,
                        type: 'work_anniversary',
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        name: empName,
                        avatar,
                        department: emp.department,
                        designation: emp.designation,
                        branch: emp.branch,
                        eventDate: occ.dateStr,
                        daysLeft: occ.daysLeft,
                        joiningDate: jDateStr,
                        yearsCompleted: occ.milestoneYear || 1,
                        milestone: `${occ.milestoneYear || 1} Year${(occ.milestoneYear || 1) > 1 ? 's' : ''} at CMK Electro Power`,
                        wished: false,
                    });
                }
            }
            // 3. Marriage Anniversary
            const mDate = emp.master?.marriageAnniversaryDate;
            if (mDate) {
                const occ = getNextOccurrence(mDate);
                if (occ && occ.daysLeft <= 90) {
                    upcomingMarriageAnniversaries.push({
                        id: `marr-${code}-${occ.dateStr}`,
                        type: 'marriage_anniversary',
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        name: empName,
                        avatar,
                        department: emp.department,
                        designation: emp.designation,
                        branch: emp.branch,
                        eventDate: occ.dateStr,
                        daysLeft: occ.daysLeft,
                        milestone: occ.milestoneYear ? `${occ.milestoneYear}th Wedding Anniversary` : 'Marriage Anniversary',
                        yearsCompleted: occ.milestoneYear || undefined,
                        wished: false,
                    });
                }
            }
        });
        // Sort by daysLeft ascending
        upcomingBirthdays.sort((a, b) => a.daysLeft - b.daysLeft);
        upcomingWorkAnniversaries.sort((a, b) => a.daysLeft - b.daysLeft);
        upcomingMarriageAnniversaries.sort((a, b) => a.daysLeft - b.daysLeft);
        // 4. Fetch recent achievements
        const recentAchievements = await prisma.employeeAchievement.findMany({
            where: { companyId: targetCompanyId },
            orderBy: { awardDate: 'desc' },
            take: 15,
        });
        return {
            companyEvents: upcomingEvents,
            birthdays: upcomingBirthdays,
            workAnniversaries: upcomingWorkAnniversaries,
            marriageAnniversaries: upcomingMarriageAnniversaries,
            achievements: recentAchievements,
            totalCelebrationsThisMonth: upcomingEvents.filter((e) => new Date(e.eventDate).getMonth() === currentMonth).length +
                upcomingBirthdays.filter((b) => b.daysLeft <= 30).length +
                upcomingWorkAnniversaries.filter((w) => w.daysLeft <= 30).length +
                upcomingMarriageAnniversaries.filter((m) => m.daysLeft <= 30).length,
        };
    }
}
