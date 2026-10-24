export interface CreateEventInput {
    title: string;
    description?: string;
    eventType?: string;
    eventDate: string;
    startTime?: string;
    endTime?: string;
    isAllDay?: boolean;
    venue?: string;
    targetAudience?: string;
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
    category?: string;
    description?: string;
    awardDate: string;
    badgeIcon?: string;
    awardedBy?: string;
}
export declare class EventService {
    /**
     * Retrieve all company events with filtering
     */
    static getEvents(companyId: string, filters?: {
        eventType?: string;
        status?: string;
        search?: string;
    }): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        departmentId: string | null;
        branchId: string | null;
        title: string;
        createdById: string | null;
        eventType: string;
        venue: string | null;
        eventDate: Date;
        startTime: string | null;
        endTime: string | null;
        isAllDay: boolean;
        targetAudience: string;
        bannerUrl: string | null;
        themeColor: string | null;
        organizer: string | null;
        dressCode: string | null;
        createdByName: string | null;
        rsvpCount: number;
    }[]>;
    /**
     * Create a new company upcoming event (e.g. Holi Celebration, Townhall)
     */
    static createEvent(companyId: string, input: CreateEventInput): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        departmentId: string | null;
        branchId: string | null;
        title: string;
        createdById: string | null;
        eventType: string;
        venue: string | null;
        eventDate: Date;
        startTime: string | null;
        endTime: string | null;
        isAllDay: boolean;
        targetAudience: string;
        bannerUrl: string | null;
        themeColor: string | null;
        organizer: string | null;
        dressCode: string | null;
        createdByName: string | null;
        rsvpCount: number;
    }>;
    /**
     * Update an existing event
     */
    static updateEvent(id: string, input: Partial<CreateEventInput> & {
        status?: string;
    }): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        departmentId: string | null;
        branchId: string | null;
        title: string;
        createdById: string | null;
        eventType: string;
        venue: string | null;
        eventDate: Date;
        startTime: string | null;
        endTime: string | null;
        isAllDay: boolean;
        targetAudience: string;
        bannerUrl: string | null;
        themeColor: string | null;
        organizer: string | null;
        dressCode: string | null;
        createdByName: string | null;
        rsvpCount: number;
    }>;
    /**
     * Delete an event
     */
    static deleteEvent(id: string): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        departmentId: string | null;
        branchId: string | null;
        title: string;
        createdById: string | null;
        eventType: string;
        venue: string | null;
        eventDate: Date;
        startTime: string | null;
        endTime: string | null;
        isAllDay: boolean;
        targetAudience: string;
        bannerUrl: string | null;
        themeColor: string | null;
        organizer: string | null;
        dressCode: string | null;
        createdByName: string | null;
        rsvpCount: number;
    }>;
    /**
     * Increment RSVP count for an event
     */
    static rsvpEvent(id: string): Promise<{
        status: string;
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        departmentId: string | null;
        branchId: string | null;
        title: string;
        createdById: string | null;
        eventType: string;
        venue: string | null;
        eventDate: Date;
        startTime: string | null;
        endTime: string | null;
        isAllDay: boolean;
        targetAudience: string;
        bannerUrl: string | null;
        themeColor: string | null;
        organizer: string | null;
        dressCode: string | null;
        createdByName: string | null;
        rsvpCount: number;
    }>;
    /**
     * Retrieve employee achievements
     */
    static getAchievements(companyId: string, filters?: {
        employeeId?: string;
        category?: string;
    }): Promise<({
        employee: {
            employeeCode: string;
            user: {
                name: string;
                avatar: string | null;
            };
        };
    } & {
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeCode: string | null;
        department: string | null;
        employeeId: string;
        title: string;
        category: string;
        employeeName: string;
        awardDate: Date;
        badgeIcon: string | null;
        awardedBy: string | null;
    })[]>;
    /**
     * Record a new employee achievement
     */
    static createAchievement(companyId: string, input: CreateAchievementInput): Promise<{
        description: string | null;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeCode: string | null;
        department: string | null;
        employeeId: string;
        title: string;
        category: string;
        employeeName: string;
        awardDate: Date;
        badgeIcon: string | null;
        awardedBy: string | null;
    }>;
    /**
     * Aggregate Upcoming Celebrations Summary:
     * 1. Company Upcoming Events (Festivals like Holi, Townhalls, Milestones)
     * 2. Upcoming Employee Birthdays (Calculated from Date of Birth)
     * 3. Upcoming Work Anniversaries (Calculated from Joining Date)
     * 4. Upcoming Marriage Anniversaries (Calculated from Wedding Date)
     * 5. Recent Achievements
     */
    static getCelebrationsSummary(companyId: string, options?: {
        days?: number | string;
        department?: string;
        branch?: string;
    }): Promise<{
        windowDays: number;
        generatedFor: string;
        todayCount: number;
        counts: {
            birthdays: number;
            workAnniversaries: number;
            marriageAnniversaries: number;
        };
        birthdays: any[];
        workAnniversaries: any[];
        marriageAnniversaries: any[];
        companyEvents: {
            status: string;
            description: string | null;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            departmentId: string | null;
            branchId: string | null;
            title: string;
            createdById: string | null;
            eventType: string;
            venue: string | null;
            eventDate: Date;
            startTime: string | null;
            endTime: string | null;
            isAllDay: boolean;
            targetAudience: string;
            bannerUrl: string | null;
            themeColor: string | null;
            organizer: string | null;
            dressCode: string | null;
            createdByName: string | null;
            rsvpCount: number;
        }[];
        achievements: {
            description: string | null;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            employeeCode: string | null;
            department: string | null;
            employeeId: string;
            title: string;
            category: string;
            employeeName: string;
            awardDate: Date;
            badgeIcon: string | null;
            awardedBy: string | null;
        }[];
        totalCelebrationsThisMonth: number;
    }>;
}
