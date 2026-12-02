import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

interface AuthenticatedSocket extends Socket {
  user?: {
    id: string;
    companyId: string;
    role: string;
    email: string;
    name?: string;
  };
}

function extractValidJwt(raw: unknown): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/^Bearer\s+/i, '').trim();
  if (!cleaned || cleaned === 'null' || cleaned === 'undefined') return null;
  const parts = cleaned.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) return null;
  return cleaned;
}

class SocketManager {
  private io: SocketIOServer | null = null;

  /**
   * Initialize Socket.IO with HTTP Server and configure CORS
   */
  public init(httpServer: HttpServer, allowedOrigins: string[]): SocketIOServer {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
          if (!origin) return callback(null, true);
          if (allowedOrigins.includes(origin)) return callback(null, true);
          if (env.NODE_ENV !== 'production') {
            const isLocal = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin);
            if (isLocal) return callback(null, true);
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
    this.io.use((socket: any, next: (err?: Error) => void) => {
      try {
        const rawToken =
          socket.handshake?.auth?.token ||
          socket.handshake?.headers?.authorization ||
          socket.handshake?.query?.token;
        const token = extractValidJwt(rawToken);

        if (token) {
          const decoded = jwt.verify(token, env.JWT_SECRET) as any;
          socket.user = {
            id: decoded.id || decoded.userId,
            companyId: decoded.companyId,
            role: decoded.role,
            email: decoded.email,
            name: decoded.name,
          };
        }
        next();
      } catch (err: any) {
        logger.warn(`[SocketIO] Auth warning for socket ${socket?.id}: ${err.message}`);
        next(); // Allow anonymous connection, will join rooms when authenticated
      }
    });

    // Connection Handler
    this.io.on('connection', (socket: any) => {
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
      socket.on('authenticate', (data: { token?: string; companyId?: string }) => {
        try {
          const validToken = extractValidJwt(data?.token);
          if (validToken) {
            const decoded = jwt.verify(validToken, env.JWT_SECRET) as any;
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
          } else if (data.companyId) {
            socket.join(`company_${data.companyId}`);
            socket.emit('authenticated', { success: true, companyId: data.companyId });
          }
        } catch (e: any) {
          socket.emit('auth_error', { message: e.message });
        }
      });

      socket.on('disconnect', (reason: string) => {
        logger.info(`[SocketIO] Client disconnected: ${socket.id} (${reason})`);
      });
    });

    logger.info('⚡ Socket.IO initialized successfully with WebSocket & Polling transports');
    return this.io;
  }

  /**
   * Broadcast punch event to company room
   */
  public emitPunch(companyId: string, punchData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('attendance:punch', punchData);
    this.io.emit('attendance:punch:broadcast', punchData); // Also global for super admin
  }

  /**
   * Broadcast leave status update to employee, substitute, and company
   */
  public emitLeaveStatusChange(companyId: string, userId: string, leaveData: any) {
    if (!this.io) return;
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
  public emitPayslipGenerated(companyId: string, userId: string, payslipData: any) {
    if (!this.io) return;
    if (userId) {
      this.io.to(`user_${userId}`).emit('payslip:generated', payslipData);
    }
    this.io.to(`company_${companyId}`).emit('payslip:generated', payslipData);
  }

  /**
   * Broadcast real-time attendance stats update
   */
  public emitStatsUpdate(companyId: string, statsData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('attendance:stats_updated', statsData);
  }

  /**
   * Broadcast task created event to company
   */
  public emitTaskCreated(companyId: string, taskData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('task:created', taskData);
  }

  /**
   * Broadcast task status change event
   */
  public emitTaskStatusChanged(companyId: string, taskData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('task:status_changed', taskData);
  }

  /**
   * Broadcast task review decided event
   */
  public emitTaskReviewDecided(companyId: string, taskData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('task:review_decided', taskData);
  }

  /**
   * Broadcast subtask toggle
   */
  public emitSubtaskToggled(companyId: string, subtaskData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('task:subtask_toggled', subtaskData);
  }

  /**
   * Broadcast task deleted event
   */
  public emitTaskDeleted(companyId: string, taskId: string) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('task:deleted', { id: taskId });
  }

  /**
   * Broadcast employee updated event (e.g. mobile punch permission toggle)
   */
  public emitEmployeeUpdated(companyId: string, employeeData: any) {
    if (!this.io) return;
    if (employeeData?.userId) {
      this.io.to(`user_${employeeData.userId}`).emit('employee:updated', employeeData);
    }
    this.io.to(`company_${companyId}`).emit('employee:updated', employeeData);
  }

  /**
   * Broadcast face biometric enrollment update
   */
  public emitFaceEnrollmentUpdated(companyId: string, enrollmentData: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit('face:enrolled', enrollmentData);
  }

  /**
   * Deliver a new in-app notification to a specific user in real time.
   */
  public emitNotification(userId: string, notification: any) {
    if (!this.io) return;
    this.io.to(`user_${userId}`).emit('notification:new', notification);
  }

  /**
   * Deliver real-time interview update to a specific panelist user
   * (e.g. interview scheduled, rescheduled, cancelled, or feedback requested).
   */
  public emitInterviewUpdated(userId: string, data: any) {
    if (!this.io) return;
    this.io.to(`user_${userId}`).emit('interview:updated', data);
  }

  /**
   * Generic company-room broadcast. Use for non-attendance events
   * (e.g. missed punch-out flag updates from the midnight cron).
   */
  public emitToCompany(companyId: string, event: string, payload: any) {
    if (!this.io) return;
    this.io.to(`company_${companyId}`).emit(event, payload);
  }

  public emitDARSubmitted(companyId: string, darData: any, managerUserId?: string | null) {
    if (!this.io) return;
    // Deliver strictly to HR/Super Admin room
    this.io.to(`company_${companyId}:hr`).emit('dar:submitted', darData);
    // If employee has a manager, deliver strictly to manager's private user room
    if (managerUserId) {
      this.io.to(`user_${managerUserId}`).emit('dar:submitted', darData);
    }
  }

  public emitDARReviewed(companyId: string, employeeUserId: string, darData: any) {
    if (!this.io) return;
    if (employeeUserId) {
      this.io.to(`user_${employeeUserId}`).emit('dar:reviewed', darData);
    }
    // Deliver to HR/Admin room for real-time dashboard updates
    this.io.to(`company_${companyId}:hr`).emit('dar:reviewed', darData);
  }

  public emitDARRejected(companyId: string, employeeUserId: string, darData: any) {
    if (!this.io) return;
    if (employeeUserId) {
      this.io.to(`user_${employeeUserId}`).emit('dar:rejected', darData);
    }
    // Deliver to HR/Admin room for real-time dashboard updates
    this.io.to(`company_${companyId}:hr`).emit('dar:rejected', darData);
  }

  public emitDARReminder(userId: string, reminderData: any) {
    if (!this.io) return;
    this.io.to(`user_${userId}`).emit('dar:reminder', reminderData);
  }

  public getIO(): SocketIOServer | null {
    return this.io;
  }
}

export const SocketService = new SocketManager();
