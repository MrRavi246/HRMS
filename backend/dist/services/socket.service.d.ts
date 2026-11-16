import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';
declare class SocketManager {
    private io;
    /**
     * Initialize Socket.IO with HTTP Server and configure CORS
     */
    init(httpServer: HttpServer, allowedOrigins: string[]): SocketIOServer;
    /**
     * Broadcast punch event to company room
     */
    emitPunch(companyId: string, punchData: any): void;
    /**
     * Broadcast leave status update to employee, substitute, and company
     */
    emitLeaveStatusChange(companyId: string, userId: string, leaveData: any): void;
    /**
     * Broadcast payslip generated event to employee
     */
    emitPayslipGenerated(companyId: string, userId: string, payslipData: any): void;
    /**
     * Broadcast real-time attendance stats update
     */
    emitStatsUpdate(companyId: string, statsData: any): void;
    /**
     * Broadcast task created event to company
     */
    emitTaskCreated(companyId: string, taskData: any): void;
    /**
     * Broadcast task status change event
     */
    emitTaskStatusChanged(companyId: string, taskData: any): void;
    /**
     * Broadcast task review decided event
     */
    emitTaskReviewDecided(companyId: string, taskData: any): void;
    /**
     * Broadcast subtask toggle
     */
    emitSubtaskToggled(companyId: string, subtaskData: any): void;
    /**
     * Broadcast task deleted event
     */
    emitTaskDeleted(companyId: string, taskId: string): void;
    /**
     * Broadcast employee updated event (e.g. mobile punch permission toggle)
     */
    emitEmployeeUpdated(companyId: string, employeeData: any): void;
    /**
     * Broadcast face biometric enrollment update
     */
    emitFaceEnrollmentUpdated(companyId: string, enrollmentData: any): void;
    /**
     * Deliver a new in-app notification to a specific user in real time.
     */
    emitNotification(userId: string, notification: any): void;
    /**
     * Deliver real-time interview update to a specific panelist user
     * (e.g. interview scheduled, rescheduled, cancelled, or feedback requested).
     */
    emitInterviewUpdated(userId: string, data: any): void;
    /**
     * Generic company-room broadcast. Use for non-attendance events
     * (e.g. missed punch-out flag updates from the midnight cron).
     */
    emitToCompany(companyId: string, event: string, payload: any): void;
    emitDARSubmitted(companyId: string, darData: any, managerUserId?: string | null): void;
    emitDARReviewed(companyId: string, employeeUserId: string, darData: any): void;
    emitDARRejected(companyId: string, employeeUserId: string, darData: any): void;
    emitDARReminder(userId: string, reminderData: any): void;
    getIO(): SocketIOServer | null;
}
export declare const SocketService: SocketManager;
export {};
