export interface CreateInterviewInput {
    round?: number;
    roundName?: string;
    scheduledAt: string;
    durationMinutes: number;
    mode: 'in_person' | 'phone' | 'video';
    location?: string;
    meetingLink?: string;
    panelistEmployeeIds: string[];
    notes?: string;
}
export interface RescheduleInterviewInput {
    scheduledAt?: string;
    durationMinutes?: number;
    mode?: 'in_person' | 'phone' | 'video';
    location?: string;
    meetingLink?: string;
    panelistEmployeeIds?: string[];
    notes?: string;
}
export interface InterviewFeedbackInput {
    rating: number;
    recommendation: 'select' | 'reject' | 'hold';
    strengths?: string;
    concerns?: string;
    comments?: string;
}
export interface ConflictWarning {
    panelistId: string;
    panelistName: string;
    type: 'leave' | 'interview';
    message: string;
    details?: any;
}
export declare class InterviewService {
    /**
     * Helper to resolve the employee record (with linked User) corresponding to an authenticated user.
     */
    static getEmployeeForUser(companyId: string, userId: string): Promise<({
        user: {
            id: string;
            email: string;
            name: string;
            avatar: string | null;
        };
    } & {
        shift: string;
        status: string;
        id: string;
        createdAt: Date;
        department: string;
        branch: string;
        companyId: string;
        userId: string;
        phone: string | null;
        updatedAt: Date;
        employeeCode: string;
        departmentId: string | null;
        designationId: string | null;
        designation: string;
        branchId: string | null;
        workingSite: string;
        workingSiteId: string | null;
        weeklyOff: string;
        reportingManagerId: string | null;
        reportingManagerName: string | null;
        joiningDate: Date;
        shiftId: string | null;
        payType: string;
        payTypeSource: string;
        alwaysPresent: boolean;
        allowMobilePunch: boolean;
        panNumber: string | null;
        aadharNumber: string | null;
        uanNumber: string | null;
        esicNumber: string | null;
        drivingLicense: string | null;
        passportNumber: string | null;
        voterId: string | null;
        kycStatus: string;
        kycVerifiedAt: Date | null;
        kycVerifiedBy: string | null;
        probationMonths: number;
        probationStartDate: Date | null;
        probationEndDate: Date | null;
        confirmationStatus: string;
        confirmedAt: Date | null;
        sourceCandidateId: string | null;
    }) | null>;
    /**
     * Check conflicts for prospective interview panelists:
     * 1. Panelist on APPROVED leave on the scheduled date.
     * 2. Panelist already has an overlapping scheduled interview.
     */
    static checkConflicts(companyId: string, panelistEmployeeIds: string[], scheduledAtStr: string, durationMinutes?: number, excludeInterviewId?: string): Promise<ConflictWarning[]>;
    /**
     * Schedule a new interview for a job application.
     */
    static scheduleInterview(companyId: string, userId: string, applicationId: string, data: CreateInterviewInput): Promise<{
        panelists: ({
            employee: {
                id: string;
                user: {
                    id: string;
                    name: string;
                    avatar: string | null;
                };
                department: string;
                userId: string;
                designation: string;
            };
        } & {
            id: string;
            createdAt: Date;
            companyId: string;
            employeeId: string;
            interviewId: string;
        })[];
    } & {
        status: string;
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        location: string | null;
        createdById: string | null;
        notes: string | null;
        durationMinutes: number;
        applicationId: string;
        mode: string;
        round: number;
        roundName: string | null;
        scheduledAt: Date;
        meetingLink: string | null;
    }>;
    /**
     * Reschedule an existing interview (new time, duration, mode, panelists, etc.)
     */
    static rescheduleInterview(companyId: string, userId: string, interviewId: string, data: RescheduleInterviewInput): Promise<{
        panelists: ({
            employee: {
                id: string;
                user: {
                    id: string;
                    name: string;
                    avatar: string | null;
                };
                department: string;
                userId: string;
                designation: string;
            };
        } & {
            id: string;
            createdAt: Date;
            companyId: string;
            employeeId: string;
            interviewId: string;
        })[];
    } & {
        status: string;
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        location: string | null;
        createdById: string | null;
        notes: string | null;
        durationMinutes: number;
        applicationId: string;
        mode: string;
        round: number;
        roundName: string | null;
        scheduledAt: Date;
        meetingLink: string | null;
    }>;
    /**
     * Cancel an interview with a stated reason.
     */
    static cancelInterview(companyId: string, userId: string, interviewId: string, reason?: string): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        location: string | null;
        createdById: string | null;
        notes: string | null;
        durationMinutes: number;
        applicationId: string;
        mode: string;
        round: number;
        roundName: string | null;
        scheduledAt: Date;
        meetingLink: string | null;
    }>;
    /**
     * Get all interviews for HR/Admin with filters.
     */
    static getInterviews(companyId: string, filters?: {
        startDate?: string;
        endDate?: string;
        status?: string;
        jobId?: string;
        interviewerId?: string;
    }): Promise<{
        id: string;
        applicationId: string;
        round: number;
        roundName: string | null;
        scheduledAt: Date;
        endsAt: Date;
        durationMinutes: number;
        mode: string;
        location: string | null;
        meetingLink: string | null;
        status: string;
        notes: string | null;
        createdAt: Date;
        totalPanelists: number;
        submittedFeedbackCount: number;
        feedbackProgress: string;
        canDecide: boolean;
        application: {
            id: string;
            stage: string;
            callStatus: string;
        };
        job: {
            id: string;
            title: string;
            department: string;
            location: string;
            description: string | null;
            requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            minExperienceYears: number | null;
            maxExperienceYears: number | null;
        } | null;
        candidate: {
            id: string;
            name: string;
            currentDesignation: string;
            currentCompany: any;
            currentLocation: string | null;
            totalExperienceYears: number | null;
            skills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            education: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            hasResume: boolean;
            email: string;
            phone: string;
            currentCtc: number | null;
            expectedCtc: number | null;
        } | null;
        panelists: {
            employeeId: string;
            name: string;
            department: string;
            designation: string;
            avatar: string | null;
        }[];
        feedbacks: {
            id: string;
            interviewerEmployeeId: string;
            interviewerName: string;
            rating: number;
            recommendation: string;
            strengths: string | null;
            concerns: string | null;
            comments: string | null;
            submittedAt: Date;
        }[];
    }[]>;
    /**
     * Get interviews for an individual panelist (Privacy-Safe Employee View).
     * STRICT HARD RULE: Do NOT expose candidate phone, email, current/expected CTC.
     * Only return interviews where caller is assigned as panelist.
     */
    static getMyInterviews(companyId: string, employeeId: string): Promise<{
        upcoming: {
            id: string;
            applicationId: string;
            round: number;
            roundName: string | null;
            scheduledAt: Date;
            endsAt: Date;
            durationMinutes: number;
            mode: string;
            location: string | null;
            meetingLink: string | null;
            status: string;
            notes: string | null;
            applicationStage: string;
            job: {
                id: string;
                title: string;
                department: string;
                location: string;
                description: string | null;
                requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
                minExperienceYears: number | null;
                maxExperienceYears: number | null;
            } | null;
            candidate: {
                id: string;
                name: string;
                currentDesignation: string;
                currentCompany: any;
                currentLocation: string | null;
                totalExperienceYears: number | null;
                skills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
                education: import("../../prisma/generated/client/runtime/library.js").JsonValue;
                hasResume: boolean;
            } | null;
            panelists: {
                employeeId: string;
                name: string;
                department: string;
                designation: string;
            }[];
            hrContact: {
                name: string;
            };
            myFeedbackSubmitted: boolean;
            myFeedback: {
                rating: number;
                recommendation: string;
                strengths: string | null;
                concerns: string | null;
                comments: string | null;
                submittedAt: Date;
            } | null;
        }[];
        past: {
            id: string;
            applicationId: string;
            round: number;
            roundName: string | null;
            scheduledAt: Date;
            endsAt: Date;
            durationMinutes: number;
            mode: string;
            location: string | null;
            meetingLink: string | null;
            status: string;
            notes: string | null;
            applicationStage: string;
            job: {
                id: string;
                title: string;
                department: string;
                location: string;
                description: string | null;
                requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
                minExperienceYears: number | null;
                maxExperienceYears: number | null;
            } | null;
            candidate: {
                id: string;
                name: string;
                currentDesignation: string;
                currentCompany: any;
                currentLocation: string | null;
                totalExperienceYears: number | null;
                skills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
                education: import("../../prisma/generated/client/runtime/library.js").JsonValue;
                hasResume: boolean;
            } | null;
            panelists: {
                employeeId: string;
                name: string;
                department: string;
                designation: string;
            }[];
            hrContact: {
                name: string;
            };
            myFeedbackSubmitted: boolean;
            myFeedback: {
                rating: number;
                recommendation: string;
                strengths: string | null;
                concerns: string | null;
                comments: string | null;
                submittedAt: Date;
            } | null;
        }[];
        pendingFeedbackCount: number;
        totalCount: number;
    }>;
    /**
     * Get single interview detail with authorization check.
     * 403 Forbidden unless caller is HR/Admin or an assigned panelist.
     */
    static getInterviewById(companyId: string, userId: string, userRole: string, interviewId: string): Promise<{
        id: string;
        applicationId: string;
        round: number;
        roundName: string | null;
        scheduledAt: Date;
        endsAt: Date;
        durationMinutes: number;
        mode: string;
        location: string | null;
        meetingLink: string | null;
        status: string;
        notes: string | null;
        applicationStage: string;
        job: {
            id: string;
            title: string;
            department: string;
            location: string;
            description: string | null;
            requiredSkills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            minExperienceYears: number | null;
            maxExperienceYears: number | null;
        } | null;
        candidate: {
            id: string;
            name: string;
            currentDesignation: string;
            currentCompany: any;
            currentLocation: string | null;
            totalExperienceYears: number | null;
            skills: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            education: import("../../prisma/generated/client/runtime/library.js").JsonValue;
            hasResume: boolean;
            email: string | undefined;
            phone: string | undefined;
            currentCtc: number | null | undefined;
            expectedCtc: number | null | undefined;
        } | null;
        panelists: {
            employeeId: string;
            name: string;
            department: string;
            designation: string;
        }[];
        hrContact: {
            name: string;
        };
        feedbacks: {
            id: string;
            interviewerEmployeeId: string;
            interviewerName: string;
            rating: number;
            recommendation: string;
            strengths: string | null;
            concerns: string | null;
            comments: string | null;
            submittedAt: Date;
        }[];
        myFeedbackSubmitted: boolean;
    }>;
    /**
     * Submit or update interview feedback (Panelists only).
     * One feedback per panelist. Editable until the application leaves 'interviewed'.
     * When first feedback arrives, or HR clicks "Mark completed", set interview to completed and application to interviewed.
     */
    static submitFeedback(companyId: string, userId: string, interviewId: string, data: InterviewFeedbackInput): Promise<{
        id: string;
        companyId: string;
        comments: string | null;
        interviewId: string;
        interviewerEmployeeId: string;
        rating: number;
        recommendation: string;
        strengths: string | null;
        concerns: string | null;
        submittedAt: Date;
    }>;
    /**
     * Final decision by HR (Selected / Rejected).
     * Feedback is advisory only. Allowed strictly from 'interviewed' stage.
     */
    static submitFinalDecision(companyId: string, userId: string, applicationId: string, decision: 'selected' | 'rejected', remarks?: string): Promise<{
        id: string;
        createdAt: Date;
        companyId: string;
        updatedAt: Date;
        rejectionReason: string | null;
        candidateId: string;
        stage: string;
        jobOpeningId: string;
        matchScore: number | null;
        shortlistedAt: Date | null;
        shortlistedById: string | null;
        callStatus: string;
        calledAt: Date | null;
        calledById: string | null;
        callNotes: string | null;
    }>;
    /**
     * Background Scanner Job:
     * 1. 1-hour pre-interview reminder to panelists.
     * 2. 2-hour post-interview feedback pending reminder to panelists.
     * Fully idempotent across server restarts by querying existing notifications.
     */
    static runInterviewReminders(): Promise<{
        preReminders: number;
        postReminders: number;
    }>;
}
