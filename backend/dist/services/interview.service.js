import { prisma } from '../config/prisma.js';
import { SocketService } from './socket.service.js';
import { NotificationService } from './notification.service.js';
export class InterviewService {
    /**
     * Helper to resolve the employee record (with linked User) corresponding to an authenticated user.
     */
    static async getEmployeeForUser(companyId, userId) {
        const user = await prisma.user.findFirst({
            where: { id: userId, companyId },
            include: {
                employee: {
                    include: {
                        user: {
                            select: { id: true, name: true, email: true, avatar: true },
                        },
                    },
                },
            },
        });
        if (user?.employee && user.employee.status === 'active') {
            return user.employee;
        }
        // Fallback: match by email in the same company
        if (user?.email) {
            const emp = await prisma.employee.findFirst({
                where: { user: { email: user.email }, companyId, status: 'active' },
                include: {
                    user: {
                        select: { id: true, name: true, email: true, avatar: true },
                    },
                },
            });
            if (emp)
                return emp;
        }
        return null;
    }
    /**
     * Check conflicts for prospective interview panelists:
     * 1. Panelist on APPROVED leave on the scheduled date.
     * 2. Panelist already has an overlapping scheduled interview.
     */
    static async checkConflicts(companyId, panelistEmployeeIds, scheduledAtStr, durationMinutes = 45, excludeInterviewId) {
        if (!panelistEmployeeIds || panelistEmployeeIds.length === 0) {
            return [];
        }
        const scheduledStart = new Date(scheduledAtStr);
        const scheduledEnd = new Date(scheduledStart.getTime() + durationMinutes * 60000);
        const warnings = [];
        // Fetch employee names via their user record
        const employees = await prisma.employee.findMany({
            where: { id: { in: panelistEmployeeIds }, companyId },
            select: {
                id: true,
                user: { select: { name: true } },
            },
        });
        const empMap = new Map(employees.map((e) => [e.id, e.user?.name || 'Employee']));
        // 1. Leave Check (Approved leaves overlapping the interview date)
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId: { in: panelistEmployeeIds },
                status: 'approved',
                startDate: { lte: scheduledStart },
                endDate: { gte: scheduledStart },
            },
            select: {
                id: true,
                employeeId: true,
                type: true,
                startDate: true,
                endDate: true,
            },
        });
        for (const leave of approvedLeaves) {
            const empName = empMap.get(leave.employeeId) || 'Employee';
            const startStr = new Date(leave.startDate).toISOString().slice(0, 10);
            const endStr = new Date(leave.endDate).toISOString().slice(0, 10);
            warnings.push({
                panelistId: leave.employeeId,
                panelistName: empName,
                type: 'leave',
                message: `${empName} is on approved ${leave.type} leave (${startStr} to ${endStr}).`,
                details: leave,
            });
        }
        // 2. Overlapping Interviews Check
        // An interview overlaps if (InterviewStart < ScheduledEnd) and (InterviewEnd > ScheduledStart)
        const activeInterviews = await prisma.interview.findMany({
            where: {
                companyId,
                id: excludeInterviewId ? { not: excludeInterviewId } : undefined,
                status: 'scheduled',
                panelists: {
                    some: {
                        employeeId: { in: panelistEmployeeIds },
                    },
                },
            },
            include: {
                panelists: {
                    where: { employeeId: { in: panelistEmployeeIds } },
                    include: {
                        employee: {
                            select: {
                                id: true,
                                user: { select: { name: true } },
                            },
                        },
                    },
                },
                application: {
                    include: {
                        candidate: { select: { name: true } },
                        jobOpening: { select: { title: true } },
                    },
                },
            },
        });
        for (const interview of activeInterviews) {
            const intStart = new Date(interview.scheduledAt);
            const intEnd = new Date(intStart.getTime() + interview.durationMinutes * 60000);
            // Overlap condition:
            if (intStart < scheduledEnd && intEnd > scheduledStart) {
                for (const p of interview.panelists) {
                    const empName = p.employee?.user?.name || empMap.get(p.employeeId) || 'Employee';
                    const timeStr = intStart.toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                        timeZone: 'Asia/Kolkata',
                    });
                    warnings.push({
                        panelistId: p.employeeId,
                        panelistName: empName,
                        type: 'interview',
                        message: `${empName} has an overlapping interview for "${interview.application?.jobOpening?.title || 'Job'}" with ${interview.application?.candidate?.name || 'Candidate'} at ${timeStr}.`,
                        details: {
                            interviewId: interview.id,
                            scheduledAt: interview.scheduledAt,
                            durationMinutes: interview.durationMinutes,
                        },
                    });
                }
            }
        }
        return warnings;
    }
    /**
     * Schedule a new interview for a job application.
     */
    static async scheduleInterview(companyId, userId, applicationId, data) {
        if (!data.panelistEmployeeIds || data.panelistEmployeeIds.length === 0) {
            throw new Error('At least one panelist must be assigned to the interview');
        }
        const scheduledAt = new Date(data.scheduledAt);
        if (isNaN(scheduledAt.getTime())) {
            throw new Error('Invalid scheduledAt timestamp');
        }
        if (scheduledAt.getTime() <= Date.now()) {
            throw new Error('Interview must be scheduled for a future date and time');
        }
        // Validate Application
        const application = await prisma.jobApplication.findFirst({
            where: { id: applicationId, companyId },
            include: {
                candidate: true,
                jobOpening: true,
                interviews: { where: { status: { not: 'cancelled' } } },
            },
        });
        if (!application) {
            throw new Error('Application not found');
        }
        // Validation rule: application is shortlisted with callStatus = 'called' (or an earlier non-cancelled round exists)
        const earlierRoundsCount = application.interviews.length;
        const isShortlistedCalled = application.stage === 'shortlisted' && application.callStatus === 'called';
        if (!isShortlistedCalled && earlierRoundsCount === 0) {
            throw new Error('Candidate must be in "shortlisted" stage with call status marked "called" to schedule an interview');
        }
        // Validate Panelists: active employees of same company; exclude candidate's own employee link if any
        const panelists = await prisma.employee.findMany({
            where: {
                id: { in: data.panelistEmployeeIds },
                companyId,
                status: 'active',
            },
            include: { user: { select: { id: true, email: true, name: true } } },
        });
        if (panelists.length === 0) {
            throw new Error('No valid active employees found for the specified panelist IDs');
        }
        // Determine round number
        const roundNumber = data.round || earlierRoundsCount + 1;
        const roundName = data.roundName?.trim() ||
            (roundNumber === 1
                ? 'Round 1 - Technical / Screening'
                : roundNumber === 2
                    ? 'Round 2 - Advanced Assessment'
                    : `Round ${roundNumber} - Final Discussion`);
        // Create interview record + panelists in transaction
        const interview = await prisma.$transaction(async (tx) => {
            const created = await tx.interview.create({
                data: {
                    companyId,
                    applicationId,
                    round: roundNumber,
                    roundName,
                    scheduledAt,
                    durationMinutes: data.durationMinutes || 45,
                    mode: data.mode || 'video',
                    location: data.location || null,
                    meetingLink: data.meetingLink || null,
                    notes: data.notes || null,
                    status: 'scheduled',
                    createdById: userId,
                    panelists: {
                        create: panelists.map((p) => ({
                            companyId,
                            employeeId: p.id,
                        })),
                    },
                },
                include: {
                    panelists: {
                        include: {
                            employee: {
                                select: {
                                    id: true,
                                    department: true,
                                    designation: true,
                                    userId: true,
                                    user: { select: { id: true, name: true, avatar: true } },
                                },
                            },
                        },
                    },
                },
            });
            // Update application stage to interview_scheduled
            await tx.jobApplication.update({
                where: { id: applicationId },
                data: {
                    stage: 'interview_scheduled',
                },
            });
            // Log Candidate Activity
            await tx.candidateActivity.create({
                data: {
                    companyId,
                    candidateId: application.candidateId,
                    applicationId: application.id,
                    type: 'INTERVIEW_SCHEDULED',
                    fromStage: application.stage,
                    toStage: 'interview_scheduled',
                    note: `Scheduled ${roundName} on ${scheduledAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} with ${panelists.map((p) => p.user?.name).join(', ')}.`,
                    performedById: userId,
                },
            });
            // Log AuditLog
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'INTERVIEW_SCHEDULED',
                    payload: {
                        interviewId: created.id,
                        applicationId,
                        candidateName: application.candidate?.name,
                        jobTitle: application.jobOpening?.title,
                        round: roundNumber,
                        scheduledAt,
                        panelists: panelists.map((p) => ({ id: p.id, name: p.user?.name })),
                    },
                },
            });
            return created;
        });
        // Notify Panelists: In-app Notification + Socket Events
        const recipientUserIds = panelists
            .map((p) => p.userId || p.user?.id)
            .filter((u) => !!u);
        const timeIST = scheduledAt.toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Kolkata',
        });
        await NotificationService.createForUsers(companyId, recipientUserIds, {
            type: 'interview_scheduled',
            title: `New Interview Scheduled: ${application.candidate?.name}`,
            body: `You are assigned as interviewer for "${application.jobOpening?.title}" (${roundName}) on ${timeIST} IST.`,
            entityType: 'interview',
            entityId: interview.id,
        });
        for (const p of panelists) {
            const uId = p.userId || p.user?.id;
            if (uId) {
                SocketService.emitInterviewUpdated(uId, {
                    interviewId: interview.id,
                    action: 'scheduled',
                    scheduledAt,
                });
            }
        }
        return interview;
    }
    /**
     * Reschedule an existing interview (new time, duration, mode, panelists, etc.)
     */
    static async rescheduleInterview(companyId, userId, interviewId, data) {
        const interview = await prisma.interview.findFirst({
            where: { id: interviewId, companyId },
            include: {
                application: {
                    include: {
                        candidate: true,
                        jobOpening: true,
                    },
                },
                panelists: {
                    include: {
                        employee: {
                            select: {
                                id: true,
                                userId: true,
                                user: { select: { id: true, name: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!interview) {
            throw new Error('Interview not found');
        }
        if (interview.status === 'cancelled') {
            throw new Error('Cannot reschedule a cancelled interview');
        }
        let newScheduledAt = interview.scheduledAt;
        if (data.scheduledAt) {
            newScheduledAt = new Date(data.scheduledAt);
            if (isNaN(newScheduledAt.getTime())) {
                throw new Error('Invalid scheduledAt timestamp');
            }
            if (newScheduledAt.getTime() <= Date.now()) {
                throw new Error('Rescheduled time must be in the future');
            }
        }
        const previousPanelistEmpIds = interview.panelists.map((p) => p.employeeId);
        let targetPanelistEmpIds = previousPanelistEmpIds;
        if (data.panelistEmployeeIds && data.panelistEmployeeIds.length > 0) {
            targetPanelistEmpIds = data.panelistEmployeeIds;
        }
        // Fetch active employees for updated panelists
        const activePanelists = await prisma.employee.findMany({
            where: {
                id: { in: targetPanelistEmpIds },
                companyId,
                status: 'active',
            },
            include: { user: { select: { id: true, name: true } } },
        });
        if (activePanelists.length === 0) {
            throw new Error('At least one active panelist must remain assigned');
        }
        const updated = await prisma.$transaction(async (tx) => {
            // Synchronize panelists if changed
            if (data.panelistEmployeeIds) {
                await tx.interviewPanelist.deleteMany({
                    where: { interviewId },
                });
                await tx.interviewPanelist.createMany({
                    data: activePanelists.map((p) => ({
                        companyId,
                        interviewId,
                        employeeId: p.id,
                    })),
                });
            }
            const res = await tx.interview.update({
                where: { id: interviewId },
                data: {
                    scheduledAt: newScheduledAt,
                    durationMinutes: data.durationMinutes ?? interview.durationMinutes,
                    mode: data.mode ?? interview.mode,
                    location: data.location !== undefined ? data.location : interview.location,
                    meetingLink: data.meetingLink !== undefined ? data.meetingLink : interview.meetingLink,
                    notes: data.notes !== undefined ? data.notes : interview.notes,
                    status: 'scheduled',
                },
                include: {
                    panelists: {
                        include: {
                            employee: {
                                select: {
                                    id: true,
                                    department: true,
                                    designation: true,
                                    userId: true,
                                    user: { select: { id: true, name: true, avatar: true } },
                                },
                            },
                        },
                    },
                },
            });
            // Activity log
            await tx.candidateActivity.create({
                data: {
                    companyId,
                    candidateId: interview.application.candidateId,
                    applicationId: interview.applicationId,
                    type: 'INTERVIEW_RESCHEDULED',
                    note: `Interview rescheduled to ${newScheduledAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}.`,
                    performedById: userId,
                },
            });
            // Audit log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'INTERVIEW_RESCHEDULED',
                    payload: {
                        interviewId,
                        previousScheduledAt: interview.scheduledAt,
                        newScheduledAt,
                        panelists: activePanelists.map((p) => p.user?.name),
                    },
                },
            });
            return res;
        });
        // Notify all affected panelists (both previous and current)
        const allAffectedEmpIds = Array.from(new Set([...previousPanelistEmpIds, ...targetPanelistEmpIds]));
        const affectedEmployees = await prisma.employee.findMany({
            where: { id: { in: allAffectedEmpIds } },
            select: { id: true, userId: true },
        });
        const recipientUserIds = affectedEmployees
            .map((e) => e.userId)
            .filter((u) => !!u);
        const timeIST = newScheduledAt.toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Kolkata',
        });
        await NotificationService.createForUsers(companyId, recipientUserIds, {
            type: 'interview_rescheduled',
            title: `Interview Rescheduled: ${interview.application?.candidate?.name}`,
            body: `Interview for "${interview.application?.jobOpening?.title}" has been updated to ${timeIST} IST.`,
            entityType: 'interview',
            entityId: interview.id,
        });
        for (const uId of recipientUserIds) {
            SocketService.emitInterviewUpdated(uId, {
                interviewId,
                action: 'rescheduled',
                scheduledAt: newScheduledAt,
            });
        }
        return updated;
    }
    /**
     * Cancel an interview with a stated reason.
     */
    static async cancelInterview(companyId, userId, interviewId, reason) {
        const interview = await prisma.interview.findFirst({
            where: { id: interviewId, companyId },
            include: {
                application: {
                    include: {
                        candidate: true,
                        jobOpening: true,
                    },
                },
                panelists: {
                    include: {
                        employee: { select: { id: true, userId: true } },
                    },
                },
            },
        });
        if (!interview) {
            throw new Error('Interview not found');
        }
        if (interview.status === 'cancelled') {
            return interview;
        }
        const updated = await prisma.$transaction(async (tx) => {
            const res = await tx.interview.update({
                where: { id: interviewId },
                data: {
                    status: 'cancelled',
                    notes: reason ? `${interview.notes ? `${interview.notes}\n` : ''}[Cancelled]: ${reason}` : interview.notes,
                },
            });
            // Activity log
            await tx.candidateActivity.create({
                data: {
                    companyId,
                    candidateId: interview.application.candidateId,
                    applicationId: interview.applicationId,
                    type: 'INTERVIEW_CANCELLED',
                    note: `Interview cancelled${reason ? `: ${reason}` : '.'}`,
                    performedById: userId,
                },
            });
            // Audit log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'INTERVIEW_CANCELLED',
                    payload: {
                        interviewId,
                        reason: reason || 'Not specified',
                    },
                },
            });
            return res;
        });
        // Notify panelists of cancellation
        const recipientUserIds = interview.panelists
            .map((p) => p.employee?.userId)
            .filter((u) => !!u);
        await NotificationService.createForUsers(companyId, recipientUserIds, {
            type: 'interview_cancelled',
            title: `Interview Cancelled: ${interview.application?.candidate?.name}`,
            body: `The interview for "${interview.application?.jobOpening?.title}" has been cancelled${reason ? `: "${reason}"` : '.'}`,
            entityType: 'interview',
            entityId: interview.id,
        });
        for (const uId of recipientUserIds) {
            SocketService.emitInterviewUpdated(uId, {
                interviewId,
                action: 'cancelled',
            });
        }
        return updated;
    }
    /**
     * Get all interviews for HR/Admin with filters.
     */
    static async getInterviews(companyId, filters = {}) {
        const where = { companyId };
        if (filters.status) {
            where.status = filters.status;
        }
        if (filters.jobId) {
            where.application = { jobOpeningId: filters.jobId };
        }
        if (filters.interviewerId) {
            where.panelists = { some: { employeeId: filters.interviewerId } };
        }
        if (filters.startDate || filters.endDate) {
            where.scheduledAt = {};
            if (filters.startDate)
                where.scheduledAt.gte = new Date(filters.startDate);
            if (filters.endDate)
                where.scheduledAt.lte = new Date(filters.endDate);
        }
        const interviews = await prisma.interview.findMany({
            where,
            orderBy: { scheduledAt: 'asc' },
            include: {
                application: {
                    include: {
                        candidate: true,
                        jobOpening: true,
                    },
                },
                panelists: {
                    include: {
                        employee: {
                            select: {
                                id: true,
                                department: true,
                                designation: true,
                                user: { select: { name: true, avatar: true } },
                            },
                        },
                    },
                },
                feedback: {
                    include: {
                        interviewer: {
                            select: {
                                id: true,
                                department: true,
                                user: { select: { name: true } },
                            },
                        },
                    },
                },
            },
        });
        return interviews.map((item) => {
            const scheduledStart = new Date(item.scheduledAt);
            const endsAt = new Date(scheduledStart.getTime() + item.durationMinutes * 60000);
            const totalPanelists = item.panelists.length;
            const submittedFeedbackCount = item.feedback.length;
            return {
                id: item.id,
                applicationId: item.applicationId,
                round: item.round,
                roundName: item.roundName,
                scheduledAt: item.scheduledAt,
                endsAt,
                durationMinutes: item.durationMinutes,
                mode: item.mode,
                location: item.location,
                meetingLink: item.meetingLink,
                status: item.status,
                notes: item.notes,
                createdAt: item.createdAt,
                totalPanelists,
                submittedFeedbackCount,
                feedbackProgress: `${submittedFeedbackCount} of ${totalPanelists}`,
                canDecide: item.application?.stage === 'interviewed',
                application: {
                    id: item.application.id,
                    stage: item.application.stage,
                    callStatus: item.application.callStatus,
                },
                job: item.application.jobOpening
                    ? {
                        id: item.application.jobOpening.id,
                        title: item.application.jobOpening.title,
                        department: item.application.jobOpening.department,
                        location: item.application.jobOpening.location,
                        description: item.application.jobOpening.description,
                        requiredSkills: item.application.jobOpening.requiredSkills,
                        minExperienceYears: item.application.jobOpening.minExperienceYears,
                        maxExperienceYears: item.application.jobOpening.maxExperienceYears,
                    }
                    : null,
                candidate: item.application.candidate
                    ? {
                        id: item.application.candidate.id,
                        name: item.application.candidate.name,
                        currentDesignation: item.application.candidate.currentDesignation || item.application.candidate.role,
                        currentCompany: item.application.candidate.currentCompany || null,
                        currentLocation: item.application.candidate.currentLocation,
                        totalExperienceYears: item.application.candidate.totalExperienceYears,
                        skills: item.application.candidate.skills,
                        education: item.application.candidate.education,
                        hasResume: Boolean(item.application.candidate.resumeFileName),
                        // HR can view contact info
                        email: item.application.candidate.email,
                        phone: item.application.candidate.phone,
                        currentCtc: item.application.candidate.currentCtc,
                        expectedCtc: item.application.candidate.expectedCtc,
                    }
                    : null,
                panelists: item.panelists.map((p) => ({
                    employeeId: p.employeeId,
                    name: p.employee?.user?.name,
                    department: p.employee?.department,
                    designation: p.employee?.designation,
                    avatar: p.employee?.user?.avatar,
                })),
                feedbacks: item.feedback.map((f) => ({
                    id: f.id,
                    interviewerEmployeeId: f.interviewerEmployeeId,
                    interviewerName: f.interviewer?.user?.name,
                    rating: f.rating,
                    recommendation: f.recommendation,
                    strengths: f.strengths,
                    concerns: f.concerns,
                    comments: f.comments,
                    submittedAt: f.submittedAt,
                })),
            };
        });
    }
    /**
     * Get interviews for an individual panelist (Privacy-Safe Employee View).
     * STRICT HARD RULE: Do NOT expose candidate phone, email, current/expected CTC.
     * Only return interviews where caller is assigned as panelist.
     */
    static async getMyInterviews(companyId, employeeId) {
        const now = new Date();
        const interviews = await prisma.interview.findMany({
            where: {
                companyId,
                panelists: {
                    some: { employeeId },
                },
            },
            orderBy: { scheduledAt: 'asc' },
            include: {
                application: {
                    include: {
                        candidate: true,
                        jobOpening: true,
                    },
                },
                panelists: {
                    include: {
                        employee: {
                            select: {
                                id: true,
                                department: true,
                                designation: true,
                                user: { select: { name: true } },
                            },
                        },
                    },
                },
                feedback: {
                    where: { interviewerEmployeeId: employeeId },
                },
            },
        });
        const mapped = interviews.map((item) => {
            const scheduledStart = new Date(item.scheduledAt);
            const endsAt = new Date(scheduledStart.getTime() + item.durationMinutes * 60000);
            const myFeedback = item.feedback.length > 0 ? item.feedback[0] : null;
            return {
                id: item.id,
                applicationId: item.applicationId,
                round: item.round,
                roundName: item.roundName,
                scheduledAt: item.scheduledAt,
                endsAt,
                durationMinutes: item.durationMinutes,
                mode: item.mode,
                location: item.location,
                meetingLink: item.meetingLink,
                status: item.status,
                notes: item.notes,
                applicationStage: item.application.stage,
                job: item.application.jobOpening
                    ? {
                        id: item.application.jobOpening.id,
                        title: item.application.jobOpening.title,
                        department: item.application.jobOpening.department,
                        location: item.application.jobOpening.location,
                        description: item.application.jobOpening.description, // full JD
                        requiredSkills: item.application.jobOpening.requiredSkills,
                        minExperienceYears: item.application.jobOpening.minExperienceYears,
                        maxExperienceYears: item.application.jobOpening.maxExperienceYears,
                    }
                    : null,
                // STRICT PRIVACY SAFE CANDIDATE PAYLOAD
                candidate: item.application.candidate
                    ? {
                        id: item.application.candidate.id,
                        name: item.application.candidate.name,
                        currentDesignation: item.application.candidate.currentDesignation || item.application.candidate.role,
                        currentCompany: item.application.candidate.currentCompany || null,
                        currentLocation: item.application.candidate.currentLocation,
                        totalExperienceYears: item.application.candidate.totalExperienceYears,
                        skills: item.application.candidate.skills,
                        education: item.application.candidate.education,
                        hasResume: Boolean(item.application.candidate.resumeFileName),
                        // NO phone, NO phoneNormalized, NO email, NO currentCtc, NO expectedCtc
                    }
                    : null,
                panelists: item.panelists.map((p) => ({
                    employeeId: p.employeeId,
                    name: p.employee?.user?.name,
                    department: p.employee?.department,
                    designation: p.employee?.designation,
                })),
                hrContact: {
                    name: 'HR Team',
                },
                myFeedbackSubmitted: Boolean(myFeedback),
                myFeedback: myFeedback
                    ? {
                        rating: myFeedback.rating,
                        recommendation: myFeedback.recommendation,
                        strengths: myFeedback.strengths,
                        concerns: myFeedback.concerns,
                        comments: myFeedback.comments,
                        submittedAt: myFeedback.submittedAt,
                    }
                    : null,
            };
        });
        const upcoming = mapped.filter((m) => m.status === 'scheduled' &&
            new Date(m.endsAt).getTime() >= now.getTime() - 30 * 60000 // up to 30 mins after end time
        );
        const past = mapped.filter((m) => m.status === 'completed' ||
            m.status === 'cancelled' ||
            new Date(m.endsAt).getTime() < now.getTime() - 30 * 60000);
        const pendingFeedbackCount = mapped.filter((m) => m.status !== 'cancelled' &&
            !m.myFeedbackSubmitted &&
            new Date(m.scheduledAt).getTime() <= now.getTime() + 15 * 60000).length;
        return {
            upcoming,
            past,
            pendingFeedbackCount,
            totalCount: mapped.length,
        };
    }
    /**
     * Get single interview detail with authorization check.
     * 403 Forbidden unless caller is HR/Admin or an assigned panelist.
     */
    static async getInterviewById(companyId, userId, userRole, interviewId) {
        const interview = await prisma.interview.findFirst({
            where: { id: interviewId, companyId },
            include: {
                application: {
                    include: {
                        candidate: true,
                        jobOpening: true,
                    },
                },
                panelists: {
                    include: {
                        employee: {
                            select: {
                                id: true,
                                department: true,
                                designation: true,
                                userId: true,
                                user: { select: { id: true, name: true } },
                            },
                        },
                    },
                },
                feedback: {
                    include: {
                        interviewer: {
                            select: {
                                id: true,
                                department: true,
                                user: { select: { name: true } },
                            },
                        },
                    },
                },
            },
        });
        if (!interview) {
            throw new Error('Interview not found');
        }
        const isHrOrAdmin = ['super_admin', 'hr_manager'].includes(userRole);
        const emp = await this.getEmployeeForUser(companyId, userId);
        const isPanelist = emp
            ? interview.panelists.some((p) => p.employeeId === emp.id)
            : false;
        if (!isHrOrAdmin && !isPanelist) {
            const err = new Error('Access denied: you are not an assigned panelist for this interview');
            err.statusCode = 403;
            throw err;
        }
        const scheduledStart = new Date(interview.scheduledAt);
        const endsAt = new Date(scheduledStart.getTime() + interview.durationMinutes * 60000);
        // If caller is regular panelist, filter feedback to only their own and mask candidate phone/email/CTC
        const myFeedback = emp
            ? interview.feedback.find((f) => f.interviewerEmployeeId === emp.id)
            : null;
        const visibleFeedbacks = isHrOrAdmin
            ? interview.feedback.map((f) => ({
                id: f.id,
                interviewerEmployeeId: f.interviewerEmployeeId,
                interviewerName: f.interviewer?.user?.name,
                rating: f.rating,
                recommendation: f.recommendation,
                strengths: f.strengths,
                concerns: f.concerns,
                comments: f.comments,
                submittedAt: f.submittedAt,
            }))
            : myFeedback
                ? [
                    {
                        id: myFeedback.id,
                        interviewerEmployeeId: myFeedback.interviewerEmployeeId,
                        interviewerName: myFeedback.interviewer?.user?.name,
                        rating: myFeedback.rating,
                        recommendation: myFeedback.recommendation,
                        strengths: myFeedback.strengths,
                        concerns: myFeedback.concerns,
                        comments: myFeedback.comments,
                        submittedAt: myFeedback.submittedAt,
                    },
                ]
                : [];
        return {
            id: interview.id,
            applicationId: interview.applicationId,
            round: interview.round,
            roundName: interview.roundName,
            scheduledAt: interview.scheduledAt,
            endsAt,
            durationMinutes: interview.durationMinutes,
            mode: interview.mode,
            location: interview.location,
            meetingLink: interview.meetingLink,
            status: interview.status,
            notes: interview.notes,
            applicationStage: interview.application.stage,
            job: interview.application.jobOpening
                ? {
                    id: interview.application.jobOpening.id,
                    title: interview.application.jobOpening.title,
                    department: interview.application.jobOpening.department,
                    location: interview.application.jobOpening.location,
                    description: interview.application.jobOpening.description,
                    requiredSkills: interview.application.jobOpening.requiredSkills,
                    minExperienceYears: interview.application.jobOpening.minExperienceYears,
                    maxExperienceYears: interview.application.jobOpening.maxExperienceYears,
                }
                : null,
            candidate: interview.application.candidate
                ? {
                    id: interview.application.candidate.id,
                    name: interview.application.candidate.name,
                    currentDesignation: interview.application.candidate.currentDesignation || interview.application.candidate.role,
                    currentCompany: interview.application.candidate.currentCompany || null,
                    currentLocation: interview.application.candidate.currentLocation,
                    totalExperienceYears: interview.application.candidate.totalExperienceYears,
                    skills: interview.application.candidate.skills,
                    education: interview.application.candidate.education,
                    hasResume: Boolean(interview.application.candidate.resumeFileName),
                    // Disclose contact info ONLY to HR/Admin
                    email: isHrOrAdmin ? interview.application.candidate.email : undefined,
                    phone: isHrOrAdmin ? interview.application.candidate.phone : undefined,
                    currentCtc: isHrOrAdmin ? interview.application.candidate.currentCtc : undefined,
                    expectedCtc: isHrOrAdmin ? interview.application.candidate.expectedCtc : undefined,
                }
                : null,
            panelists: interview.panelists.map((p) => ({
                employeeId: p.employeeId,
                name: p.employee?.user?.name,
                department: p.employee?.department,
                designation: p.employee?.designation,
            })),
            hrContact: {
                name: 'HR Recruitment Team',
            },
            feedbacks: visibleFeedbacks,
            myFeedbackSubmitted: Boolean(myFeedback),
        };
    }
    /**
     * Submit or update interview feedback (Panelists only).
     * One feedback per panelist. Editable until the application leaves 'interviewed'.
     * When first feedback arrives, or HR clicks "Mark completed", set interview to completed and application to interviewed.
     */
    static async submitFeedback(companyId, userId, interviewId, data) {
        if (!data.rating || data.rating < 1 || data.rating > 5) {
            throw new Error('Rating must be an integer between 1 and 5');
        }
        if (!['select', 'reject', 'hold'].includes(data.recommendation)) {
            throw new Error('Recommendation must be "select", "reject", or "hold"');
        }
        const employee = await this.getEmployeeForUser(companyId, userId);
        if (!employee) {
            const err = new Error('No active employee profile associated with your account');
            err.statusCode = 403;
            throw err;
        }
        const interview = await prisma.interview.findFirst({
            where: { id: interviewId, companyId },
            include: {
                application: true,
                panelists: true,
            },
        });
        if (!interview) {
            throw new Error('Interview not found');
        }
        // Verify caller is an assigned panelist
        const isPanelist = interview.panelists.some((p) => p.employeeId === employee.id);
        if (!isPanelist) {
            const err = new Error('You are not assigned as a panelist for this interview');
            err.statusCode = 403;
            throw err;
        }
        if (interview.status === 'cancelled') {
            throw new Error('Cannot submit feedback for a cancelled interview');
        }
        // Editable until the application leaves 'interviewed'
        const allowedStages = ['interview_scheduled', 'interviewed'];
        if (!allowedStages.includes(interview.application.stage)) {
            throw new Error(`Feedback can no longer be edited because the application has progressed to "${interview.application.stage}"`);
        }
        const result = await prisma.$transaction(async (tx) => {
            // Upsert feedback
            const feedback = await tx.interviewFeedback.upsert({
                where: {
                    interviewId_interviewerEmployeeId: {
                        interviewId,
                        interviewerEmployeeId: employee.id,
                    },
                },
                create: {
                    companyId,
                    interviewId,
                    interviewerEmployeeId: employee.id,
                    rating: data.rating,
                    recommendation: data.recommendation,
                    strengths: data.strengths?.trim() || null,
                    concerns: data.concerns?.trim() || null,
                    comments: data.comments?.trim() || null,
                },
                update: {
                    rating: data.rating,
                    recommendation: data.recommendation,
                    strengths: data.strengths?.trim() || null,
                    concerns: data.concerns?.trim() || null,
                    comments: data.comments?.trim() || null,
                    submittedAt: new Date(),
                },
            });
            // When first feedback arrives, automatically mark interview as completed and application stage as interviewed
            if (interview.status !== 'completed') {
                await tx.interview.update({
                    where: { id: interviewId },
                    data: { status: 'completed' },
                });
            }
            if (interview.application.stage === 'interview_scheduled') {
                await tx.jobApplication.update({
                    where: { id: interview.applicationId },
                    data: { stage: 'interviewed' },
                });
                await tx.candidateActivity.create({
                    data: {
                        companyId,
                        candidateId: interview.application.candidateId,
                        applicationId: interview.applicationId,
                        type: 'STAGE_CHANGED',
                        fromStage: 'interview_scheduled',
                        toStage: 'interviewed',
                        note: `Candidate interviewed (${interview.roundName || 'Round ' + interview.round}). Feedback submitted by ${employee.user?.name || 'Interviewer'}.`,
                        performedById: userId,
                    },
                });
            }
            // Log AuditLog
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'INTERVIEW_FEEDBACK_SUBMITTED',
                    payload: {
                        interviewId,
                        interviewerName: employee.user?.name,
                        rating: data.rating,
                        recommendation: data.recommendation,
                    },
                },
            });
            return feedback;
        });
        return result;
    }
    /**
     * Final decision by HR (Selected / Rejected).
     * Feedback is advisory only. Allowed strictly from 'interviewed' stage.
     */
    static async submitFinalDecision(companyId, userId, applicationId, decision, remarks) {
        if (!['selected', 'rejected'].includes(decision)) {
            throw new Error('Decision must be "selected" or "rejected"');
        }
        if (decision === 'rejected' && (!remarks || !remarks.trim())) {
            throw new Error('Remarks are required when rejecting an application');
        }
        const application = await prisma.jobApplication.findFirst({
            where: { id: applicationId, companyId },
            include: {
                candidate: true,
                jobOpening: true,
            },
        });
        if (!application) {
            throw new Error('Application not found');
        }
        // Guard: Decision allowed strictly from 'interviewed' stage
        if (application.stage !== 'interviewed') {
            throw new Error(`Final decision can only be made when the application is in "interviewed" stage. Current stage: "${application.stage}"`);
        }
        const updated = await prisma.$transaction(async (tx) => {
            const app = await tx.jobApplication.update({
                where: { id: applicationId },
                data: {
                    stage: decision,
                    rejectionReason: decision === 'rejected' ? remarks?.trim() || 'Rejected after interview' : null,
                },
            });
            // Activity log
            await tx.candidateActivity.create({
                data: {
                    companyId,
                    candidateId: application.candidateId,
                    applicationId,
                    type: decision === 'selected' ? 'CANDIDATE_SELECTED' : 'CANDIDATE_REJECTED',
                    fromStage: 'interviewed',
                    toStage: decision,
                    note: decision === 'selected'
                        ? `Candidate selected for role "${application.jobOpening?.title}"${remarks ? `: ${remarks}` : ''}`
                        : `Candidate rejected after interview: "${remarks}"`,
                    performedById: userId,
                },
            });
            // Audit log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId,
                    event: 'APPLICATION_DECISION',
                    payload: {
                        applicationId,
                        candidateName: application.candidate?.name,
                        jobTitle: application.jobOpening?.title,
                        decision,
                        remarks: remarks || null,
                    },
                },
            });
            return app;
        });
        return updated;
    }
    /**
     * Background Scanner Job:
     * 1. 1-hour pre-interview reminder to panelists.
     * 2. 2-hour post-interview feedback pending reminder to panelists.
     * Fully idempotent across server restarts by querying existing notifications.
     */
    static async runInterviewReminders() {
        const now = new Date();
        let preReminders = 0;
        let postReminders = 0;
        // 1. Pre-interview Reminder (between 45m and 75m from now, centered on 1 hour)
        const minPre = new Date(now.getTime() + 45 * 60000);
        const maxPre = new Date(now.getTime() + 75 * 60000);
        const upcomingInterviews = await prisma.interview.findMany({
            where: {
                status: 'scheduled',
                scheduledAt: { gte: minPre, lte: maxPre },
            },
            include: {
                application: { include: { candidate: true, jobOpening: true } },
                panelists: {
                    include: {
                        employee: {
                            select: {
                                id: true,
                                userId: true,
                                user: { select: { name: true } },
                            },
                        },
                    },
                },
            },
        });
        for (const interview of upcomingInterviews) {
            for (const p of interview.panelists) {
                const uId = p.employee?.userId;
                if (!uId)
                    continue;
                // Check deduplication
                const alreadyNotified = await prisma.notification.findFirst({
                    where: {
                        userId: uId,
                        entityId: interview.id,
                        type: 'interview_reminder_1h',
                    },
                    select: { id: true },
                });
                if (!alreadyNotified) {
                    const timeStr = new Date(interview.scheduledAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                        timeZone: 'Asia/Kolkata',
                    });
                    await NotificationService.createForUsers(interview.companyId, [uId], {
                        type: 'interview_reminder_1h',
                        title: `Reminder: Interview in 1 Hour`,
                        body: `Interview with ${interview.application?.candidate?.name || 'Candidate'} for "${interview.application?.jobOpening?.title || 'Job'}" begins at ${timeStr} IST.`,
                        entityType: 'interview',
                        entityId: interview.id,
                    });
                    preReminders++;
                }
            }
        }
        // 2. Post-interview Feedback Reminder (ended ~2 hours ago, feedback pending)
        // Looking for interviews where endsAt is between 1h 45m and 2h 30m ago
        const minEnded = new Date(now.getTime() - 150 * 60000);
        const maxEnded = new Date(now.getTime() - 105 * 60000);
        const pastInterviews = await prisma.interview.findMany({
            where: {
                status: { in: ['scheduled', 'completed'] },
                scheduledAt: { gte: new Date(minEnded.getTime() - 120 * 60000), lte: maxEnded },
            },
            include: {
                application: { include: { candidate: true, jobOpening: true } },
                panelists: {
                    include: {
                        employee: {
                            select: {
                                id: true,
                                userId: true,
                                user: { select: { name: true } },
                            },
                        },
                    },
                },
                feedback: true,
            },
        });
        for (const interview of pastInterviews) {
            const endsAt = new Date(new Date(interview.scheduledAt).getTime() + interview.durationMinutes * 60000);
            if (endsAt >= minEnded && endsAt <= maxEnded) {
                for (const p of interview.panelists) {
                    const uId = p.employee?.userId;
                    if (!uId)
                        continue;
                    // Check if feedback already submitted
                    const feedbackGiven = interview.feedback.some((f) => f.interviewerEmployeeId === p.employeeId);
                    if (feedbackGiven)
                        continue;
                    // Deduplication check
                    const alreadyNotified = await prisma.notification.findFirst({
                        where: {
                            userId: uId,
                            entityId: interview.id,
                            type: 'interview_feedback_reminder',
                        },
                        select: { id: true },
                    });
                    if (!alreadyNotified) {
                        await NotificationService.createForUsers(interview.companyId, [uId], {
                            type: 'interview_feedback_reminder',
                            title: `Feedback Pending: ${interview.application?.candidate?.name}`,
                            body: `Please take a moment to submit your interview feedback for "${interview.application?.jobOpening?.title || 'Job'}".`,
                            entityType: 'interview',
                            entityId: interview.id,
                        });
                        postReminders++;
                    }
                }
            }
        }
        return { preReminders, postReminders };
    }
}
