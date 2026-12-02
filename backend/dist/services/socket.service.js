import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
function extractValidJwt(raw) {
    if (!raw || typeof raw !== 'string')
        return null;
    const cleaned = raw.replace(/^Bearer\s+/i, '').trim();
    if (!cleaned || cleaned === 'null' || cleaned === 'undefined')
        return null;
    const parts = cleaned.split('.');
    if (parts.length !== 3 || parts.some((p) => p.length === 0))
        return null;
    return cleaned;
}
class SocketManager {
    io = null;
    /**
     * Initialize Socket.IO with HTTP Server and configure CORS
     */
    init(httpServer, allowedOrigins) {
        this.io = new SocketIOServer(httpServer, {
            cors: {
                origin: (origin, callback) => {
                    if (!origin)
                        return callback(null, true);
                    if (allowedOrigins.includes(origin))
                        return callback(null, true);
                    if (env.NODE_ENV !== 'production') {
                        const isLocal = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin);
                        if (isLocal)
                            return callback(null, true);
                    }
                    return callback(null, true); // Allow mobile app connections
                },
                credentials: true,
                methods: ['GET', 'POST'],
            },
            transports: ['websocket', 'polling'],
            // Keep heartbeats frequent enough to prevent CDN/proxy idle disconnects (30s-60s)
            pingTimeout: 25000,
            pingInterval: 15000,
            connectTimeout: 20000,
            perMessageDeflate: false,
            httpCompression: false,
            maxHttpBufferSize: 1e6,
        });
        // Authentication Middleware
        this.io.use((socket, next) => {
            try {
                const rawToken = socket.handshake?.auth?.token ||
                    socket.handshake?.headers?.authorization ||
                    socket.handshake?.query?.token;
                const token = extractValidJwt(rawToken);
                if (token) {
                    const decoded = jwt.verify(token, env.JWT_SECRET);
                    socket.user = {
                        id: decoded.id || decoded.userId,
                        companyId: decoded.companyId,
                        role: decoded.role,
                        email: decoded.email,
                        name: decoded.name,
                    };
                }
                next();
            }
            catch (err) {
                logger.warn(`[SocketIO] Auth warning for socket ${socket?.id}: ${err.message}`);
                next(); // Allow anonymous connection, will join rooms when authenticated
            }
        });
        // Connection Handler
        this.io.on('connection', (socket) => {
            const user = socket.user;
            logger.info(`[SocketIO] Client connected: ${socket.id}${user ? ` (${user.email} - ${user.role})` : ' (Guest)'}`);
            if (user?.companyId) {
                socket.join(`company_${user.companyId}`);
                if (user?.role === 'super_admin' || user?.role === 'hr_manager') {
                    socket.join(`company_${user.companyId}:hr`);
                }
            }
            if (user?.id) {
                socket.join(`user_${user.id}`);
            }
            // Explicit authentication / room join event from client
            socket.on('authenticate', (data) => {
                try {
                    const validToken = extractValidJwt(data?.token);
                    if (validToken) {
                        const decoded = jwt.verify(validToken, env.JWT_SECRET);
                        socket.user = {
                            id: decoded.id || decoded.userId,
                            companyId: decoded.companyId,
                            role: decoded.role,
                            email: decoded.email,
                            name: decoded.name,
                        };
                        if (socket.user.companyId) {
                            socket.join(`company_${socket.user.companyId}`);
                            if (socket.user.role === 'super_admin' || socket.user.role === 'hr_manager') {
                                socket.join(`company_${socket.user.companyId}:hr`);
                            }
                        }
                        if (socket.user.id) {
                            socket.join(`user_${socket.user.id}`);
                        }
                        socket.emit('authenticated', { success: true, user: socket.user });
                        logger.info(`[SocketIO] Socket ${socket.id} authenticated as ${socket.user.email}`);
                    }
                    else if (data.companyId) {
                        socket.join(`company_${data.companyId}`);
                        socket.emit('authenticated', { success: true, companyId: data.companyId });
                    }
                }
                catch (e) {
                    socket.emit('auth_error', { message: e.message });
                }
            });
            socket.on('disconnect', (reason) => {
                logger.info(`[SocketIO] Client disconnected: ${socket.id} (${reason})`);
            });
        });
        logger.info('⚡ Socket.IO initialized successfully with WebSocket & Polling transports');
        return this.io;
    }
    /**
     * Broadcast punch event to company room
     */
    emitPunch(companyId, punchData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('attendance:punch', punchData);
        this.io.emit('attendance:punch:broadcast', punchData); // Also global for super admin
    }
    /**
     * Broadcast leave status update to employee, substitute, and company
     */
    emitLeaveStatusChange(companyId, userId, leaveData) {
        if (!this.io)
            return;
        if (userId) {
            this.io.to(`user_${userId}`).emit('leave:status_changed', leaveData);
        }
        if (leaveData?.substituteUserId && leaveData.substituteUserId !== userId) {
            this.io.to(`user_${leaveData.substituteUserId}`).emit('leave:status_changed', leaveData);
        }
        this.io.to(`company_${companyId}`).emit('leave:status_changed', leaveData);
    }
    /**
     * Broadcast payslip generated event to employee
     */
    emitPayslipGenerated(companyId, userId, payslipData) {
        if (!this.io)
            return;
        if (userId) {
            this.io.to(`user_${userId}`).emit('payslip:generated', payslipData);
        }
        this.io.to(`company_${companyId}`).emit('payslip:generated', payslipData);
    }
    /**
     * Broadcast real-time attendance stats update
     */
    emitStatsUpdate(companyId, statsData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('attendance:stats_updated', statsData);
    }
    /**
     * Broadcast task created event to company
     */
    emitTaskCreated(companyId, taskData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('task:created', taskData);
    }
    /**
     * Broadcast task status change event
     */
    emitTaskStatusChanged(companyId, taskData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('task:status_changed', taskData);
    }
    /**
     * Broadcast task review decided event
     */
    emitTaskReviewDecided(companyId, taskData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('task:review_decided', taskData);
    }
    /**
     * Broadcast subtask toggle
     */
    emitSubtaskToggled(companyId, subtaskData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('task:subtask_toggled', subtaskData);
    }
    /**
     * Broadcast task deleted event
     */
    emitTaskDeleted(companyId, taskId) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('task:deleted', { id: taskId });
    }
    /**
     * Broadcast employee updated event (e.g. mobile punch permission toggle)
     */
    emitEmployeeUpdated(companyId, employeeData) {
        if (!this.io)
            return;
        if (employeeData?.userId) {
            this.io.to(`user_${employeeData.userId}`).emit('employee:updated', employeeData);
        }
        this.io.to(`company_${companyId}`).emit('employee:updated', employeeData);
    }
    /**
     * Broadcast face biometric enrollment update
     */
    emitFaceEnrollmentUpdated(companyId, enrollmentData) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit('face:enrolled', enrollmentData);
    }
    /**
     * Deliver a new in-app notification to a specific user in real time.
     */
    emitNotification(userId, notification) {
        if (!this.io)
            return;
        this.io.to(`user_${userId}`).emit('notification:new', notification);
    }
    /**
     * Deliver real-time interview update to a specific panelist user
     * (e.g. interview scheduled, rescheduled, cancelled, or feedback requested).
     */
    emitInterviewUpdated(userId, data) {
        if (!this.io)
            return;
        this.io.to(`user_${userId}`).emit('interview:updated', data);
    }
    /**
     * Generic company-room broadcast. Use for non-attendance events
     * (e.g. missed punch-out flag updates from the midnight cron).
     */
    emitToCompany(companyId, event, payload) {
        if (!this.io)
            return;
        this.io.to(`company_${companyId}`).emit(event, payload);
    }
    emitDARSubmitted(companyId, darData, managerUserId) {
        if (!this.io)
            return;
        // Deliver strictly to HR/Super Admin room
        this.io.to(`company_${companyId}:hr`).emit('dar:submitted', darData);
        // If employee has a manager, deliver strictly to manager's private user room
        if (managerUserId) {
            this.io.to(`user_${managerUserId}`).emit('dar:submitted', darData);
        }
    }
    emitDARReviewed(companyId, employeeUserId, darData) {
        if (!this.io)
            return;
        if (employeeUserId) {
            this.io.to(`user_${employeeUserId}`).emit('dar:reviewed', darData);
        }
        // Deliver to HR/Admin room for real-time dashboard updates
        this.io.to(`company_${companyId}:hr`).emit('dar:reviewed', darData);
    }
    emitDARRejected(companyId, employeeUserId, darData) {
        if (!this.io)
            return;
        if (employeeUserId) {
            this.io.to(`user_${employeeUserId}`).emit('dar:rejected', darData);
        }
        // Deliver to HR/Admin room for real-time dashboard updates
        this.io.to(`company_${companyId}:hr`).emit('dar:rejected', darData);
    }
    emitDARReminder(userId, reminderData) {
        if (!this.io)
            return;
        this.io.to(`user_${userId}`).emit('dar:reminder', reminderData);
    }
    getIO() {
        return this.io;
    }
}
export const SocketService = new SocketManager();
