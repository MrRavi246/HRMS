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
     * Broadcast leave status update to employee and company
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
    getIO(): SocketIOServer | null;
}
export declare const SocketService: SocketManager;
export {};
