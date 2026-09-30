import { prisma } from '../config/prisma.js';

export interface CreateEventInput {
  title: string;
  description?: string;
  eventType?: string; // celebration, festival, townhall, cultural, sports, milestone
  eventDate: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  isAllDay?: boolean;
  venue?: string;
  targetAudience?: string; // all, branch, department
  branchId?: string;
  departmentId?: string;
  bannerUrl?: string;
  themeColor?: string;
  organizer?: string;
  dressCode?: string;
  createdById?: string;
  createdByName?: string;
}

export interface CreateAchievementInput {
  employeeId: string;
  employeeCode?: string;
  employeeName: string;
  department?: string;
  title: string;
  category?: string; // star_performer, milestone, innovation, zero_defect, leadership
  description?: string;
  awardDate: string; // YYYY-MM-DD
  badgeIcon?: string; // trophy, star, medal, award, crown
  awardedBy?: string;
}

export class EventService {
  /**
   * Retrieve all company events with filtering
   */
  static async getEvents(
    companyId: string,
    filters?: {
      eventType?: string;
      status?: string;
      search?: string;
    }
  ) {
    const where: any = { companyId };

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
  static async createEvent(companyId: string, input: CreateEventInput) {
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
  static async updateEvent(id: string, input: Partial<CreateEventInput> & { status?: string }) {
    const data: any = { ...input };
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
  static async deleteEvent(id: string) {
    return await prisma.companyEvent.delete({
      where: { id },
    });
  }

  /**
   * Increment RSVP count for an event
   */
  static async rsvpEvent(id: string) {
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
  static async getAchievements(
    companyId: string,
    filters?: {
      employeeId?: string;
      category?: string;
    }
  ) {
    const where: any = { companyId };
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
  static async createAchievement(companyId: string, input: CreateAchievementInput) {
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
  static async getCelebrationsSummary(companyId: string) {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth(); // 0-indexed

    // 1. Fetch upcoming company events
    const upcomingEvents = await prisma.companyEvent.findMany({
      where: {
        companyId,
        eventDate: {
          gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
        },
      },
      orderBy: { eventDate: 'asc' },
      take: 20,
    });

    // 2. Fetch all active employees with their master dossiers
    const employees = await prisma.employee.findMany({
      where: {
        companyId,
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
            // marriageAnniversaryDate: true, // Column not yet in production DB
            maritalStatus: true,
          },
        },
      },
    });

    // Helper: calculate days until next recurring annual date
    const getNextOccurrence = (originalDate: Date | null | undefined): { dateStr: string; daysLeft: number; milestoneYear?: number } | null => {
      if (!originalDate) return null;
      const orig = new Date(originalDate);
      if (isNaN(orig.getTime())) return null;

      const birthMonth = orig.getMonth();
      const birthDay = orig.getDate();

      // Check current year occurrence
      let nextDate = new Date(currentYear, birthMonth, birthDay);
      // If already passed this year (earlier than today), check next year
      const todayZero = new Date(currentYear, today.getMonth(), today.getDate());
      if (nextDate < todayZero) {
        nextDate = new Date(currentYear + 1, birthMonth, birthDay);
      }

      const diffTime = nextDate.getTime() - todayZero.getTime();
      const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      const milestoneYear = nextDate.getFullYear() - orig.getFullYear();

      const y = nextDate.getFullYear();
      const m = String(nextDate.getMonth() + 1).padStart(2, '0');
      const d = String(nextDate.getDate()).padStart(2, '0');

      return {
        dateStr: `${y}-${m}-${d}`,
        daysLeft,
        milestoneYear: milestoneYear > 0 ? milestoneYear : undefined,
      };
    };

    const upcomingBirthdays: any[] = [];
    const upcomingWorkAnniversaries: any[] = [];
    const upcomingMarriageAnniversaries: any[] = [];

    employees.forEach((emp) => {
      const empName = emp.user?.name || 'Staff Member';
      const avatar = emp.user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';

      // 1. Birthday
      const dob = emp.master?.dateOfBirth;
      if (dob) {
        const occ = getNextOccurrence(dob);
        if (occ && occ.daysLeft <= 90) { // within 90 days
          upcomingBirthdays.push({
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
          });
        }
      }

      // 2. Work / Joining Anniversary
      const jDate = emp.joiningDate;
      if (jDate) {
        const occ = getNextOccurrence(jDate);
        if (occ && occ.daysLeft <= 90) {
          upcomingWorkAnniversaries.push({
            employeeId: emp.id,
            employeeCode: emp.employeeCode,
            name: empName,
            avatar,
            department: emp.department,
            designation: emp.designation,
            branch: emp.branch,
            eventDate: occ.dateStr,
            daysLeft: occ.daysLeft,
            joiningDate: jDate.toISOString().split('T')[0],
            yearsCompleted: occ.milestoneYear || 1,
            milestone: `${occ.milestoneYear || 1} Year${(occ.milestoneYear || 1) > 1 ? 's' : ''} at CMK Electro Power`,
          });
        }
      }

      // 3. Marriage Anniversary
      const mDate = (emp.master as any)?.marriageAnniversaryDate; // May be undefined if column not yet in production
      if (mDate) {
        const occ = getNextOccurrence(mDate);
        if (occ && occ.daysLeft <= 90) {
          upcomingMarriageAnniversaries.push({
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
      where: { companyId },
      orderBy: { awardDate: 'desc' },
      take: 15,
    });

    return {
      companyEvents: upcomingEvents,
      birthdays: upcomingBirthdays,
      workAnniversaries: upcomingWorkAnniversaries,
      marriageAnniversaries: upcomingMarriageAnniversaries,
      achievements: recentAchievements,
      totalCelebrationsThisMonth:
        upcomingEvents.filter((e) => new Date(e.eventDate).getMonth() === currentMonth).length +
        upcomingBirthdays.filter((b) => b.daysLeft <= 30).length +
        upcomingWorkAnniversaries.filter((w) => w.daysLeft <= 30).length +
        upcomingMarriageAnniversaries.filter((m) => m.daysLeft <= 30).length,
    };
  }
}
