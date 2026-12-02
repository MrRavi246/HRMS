import { io, Socket } from 'socket.io-client';
import { useEffect, useState, useRef } from 'react';
import { API_BASE_URL } from './api';
import { queryClient } from '../queryClient';

// Derive WebSocket URL from API_BASE_URL or window location
const getSocketUrl = (): string => {
  if (typeof window === 'undefined') return 'http://localhost:5000';

  if (API_BASE_URL.startsWith('http')) {
    const url = new URL(API_BASE_URL);
    return url.origin;
  }
  return window.location.origin;
};

export const SOCKET_URL = getSocketUrl();

function normalizeJwtToken(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/^Bearer\s+/i, '').trim();
  if (!cleaned || cleaned === 'null' || cleaned === 'undefined') return null;
  const parts = cleaned.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) return null;
  return cleaned;
}

function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    normalizeJwtToken(localStorage.getItem('hrms_auth_token')) ||
    normalizeJwtToken(localStorage.getItem('cmk_auth_token')) ||
    normalizeJwtToken(localStorage.getItem('token'))
  );
}

class SocketManager {
  private socket: Socket | null = null;
  private connectedAt: number = 0;
  private shortDisconnectCount: number = 0;
  private healthyTimer: ReturnType<typeof setTimeout> | null = null;
  private backoffTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingInvalidateKeys = new Set<string>();
  private invalidateTimer: ReturnType<typeof setTimeout> | null = null;
  private onOfflineHandler: (() => void) | null = null;
  private onOnlineHandler: (() => void) | null = null;

  /** Coalesce burst query invalidations across rapid socket events to avoid HTTP/2 stream congestion */
  private scheduleInvalidate(keys: string[]) {
    for (const k of keys) {
      this.pendingInvalidateKeys.add(k);
    }
    if (this.invalidateTimer) return;
    this.invalidateTimer = setTimeout(() => {
      this.invalidateTimer = null;
      const toInvalidate = Array.from(this.pendingInvalidateKeys);
      this.pendingInvalidateKeys.clear();
      for (const queryKey of toInvalidate) {
        queryClient.invalidateQueries({ queryKey: [queryKey] });
      }
    }, 350);
  }

  private clearTimers() {
    if (this.healthyTimer) {
      clearTimeout(this.healthyTimer);
      this.healthyTimer = null;
    }
    if (this.backoffTimer) {
      clearTimeout(this.backoffTimer);
      this.backoffTimer = null;
    }
  }

  public getSocket(): Socket {
    if (!this.socket) {
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      this.socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        auth: (cb) => {
          cb({ token: getStoredToken() });
        },
        autoConnect: isOnline,
        reconnection: true,
        reconnectionAttempts: 15,
        reconnectionDelay: 3000,
        reconnectionDelayMax: 30000,
        randomizationFactor: 0.5,
        timeout: 20000,
      });

      this.socket.on('connect', () => {
        this.connectedAt = Date.now();
        console.log('[Web Socket] Connected to realtime backend at', SOCKET_URL, 'ID:', this.socket?.id);

        if (this.healthyTimer) clearTimeout(this.healthyTimer);
        this.healthyTimer = setTimeout(() => {
          this.shortDisconnectCount = 0;
        }, 15000);
      });

      this.socket.on('disconnect', (reason) => {
        if (this.healthyTimer) {
          clearTimeout(this.healthyTimer);
          this.healthyTimer = null;
        }
        console.log('[Web Socket] Disconnected:', reason);

        // Do not loop retries while client has intentionally disconnected or browser is offline
        if (reason === 'io client disconnect') return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          if (this.socket?.io) {
            this.socket.io.reconnection(false);
          }
          return;
        }

        // Guard against rapid connect -> immediate disconnect flaps (e.g. proxy restart / LVE recycle)
        const sessionDuration = this.connectedAt > 0 ? Date.now() - this.connectedAt : 0;
        if (sessionDuration < 5000) {
          this.shortDisconnectCount += 1;
          if (this.shortDisconnectCount >= 3 && this.socket) {
            this.socket.io.reconnection(false);
            const cooldownMs = Math.min(60000, 10000 * Math.pow(2, this.shortDisconnectCount - 3));
            if (this.backoffTimer) clearTimeout(this.backoffTimer);
            this.backoffTimer = setTimeout(() => {
              this.backoffTimer = null;
              if (!this.socket) return;
              if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
              this.socket.io.reconnection(true);
              this.socket.connect();
            }, cooldownMs);
          }
        }
      });

      this.socket.on('connect_error', (err) => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          return;
        }
        console.warn('[Web Socket] Connection notice:', err.message);
      });

      if (typeof window !== 'undefined') {
        this.onOfflineHandler = () => {
          this.clearTimers();
          if (this.socket) {
            this.socket.io.reconnection(false);
          }
        };
        this.onOnlineHandler = () => {
          this.clearTimers();
          this.shortDisconnectCount = 0;
          if (this.socket) {
            this.socket.io.reconnection(true);
            if (!this.socket.connected) {
              this.socket.connect();
            }
          }
        };
        window.addEventListener('offline', this.onOfflineHandler);
        window.addEventListener('online', this.onOnlineHandler);
      }

      // Realtime cache invalidation listeners for single source of truth across views
      const syncAttendanceQueries = () =>
        this.scheduleInvalidate([
          'attendance',
          'attendance-stats',
          'missed-punch-outs',
          'dashboard-overview',
          'dashboard-manager',
          'monthly-attendance-summary',
          'dashboard-me',
        ]);

      this.socket.on('attendance:punch', syncAttendanceQueries);
      this.socket.on('missed_punch_outs_updated', syncAttendanceQueries);
      this.socket.on('attendance:stats_updated', syncAttendanceQueries);

      this.socket.on('leave:status_changed', () => {
        this.scheduleInvalidate(['leave-requests', 'leave-balances', 'attendance', 'dashboard-overview']);
      });

      this.socket.on('payslip:generated', () => {
        this.scheduleInvalidate(['payslips', 'dashboard-overview']);
      });

      this.socket.on('employee:updated', () => {
        this.scheduleInvalidate(['employees', 'admin-users', 'departments', 'dashboard-overview']);
      });

      /**
       * Phase 3: Realtime Interview Updates
       * Emitted to room `user_${userId}` whenever an interview is scheduled, rescheduled,
       * cancelled, or marked completed.
       */
      this.socket.on('interview:updated', (payload: any) => {
        this.scheduleInvalidate(['my-interviews', 'interviews', 'job-applications']);
        if (payload?.interviewId) {
          queryClient.invalidateQueries({ queryKey: ['interview-detail', payload.interviewId] });
        }
      });

      /**
       * In-app notification delivery event. Invalidate my-interviews if notification is an interview entity.
       */
      this.socket.on('notification:new', (notif: any) => {
        if (notif?.entityType === 'interview') {
          this.scheduleInvalidate(['my-interviews', 'interviews', 'job-applications']);
        }
      });

      /**
       * Realtime Daily Activity Report (DAR) sync
       */
      const syncDarQueries = () => this.scheduleInvalidate(['daily-activity-reports', 'dars']);
      this.socket.on('dar:submitted', syncDarQueries);
      this.socket.on('dar:reviewed', syncDarQueries);
      this.socket.on('dar:rejected', syncDarQueries);
    }
    return this.socket;
  }

  public authenticate(token: string) {
    const validToken = normalizeJwtToken(token);
    if (!this.socket) {
      this.getSocket();
    }
    if (this.socket) {
      if (this.socket.connected) {
        if (validToken) {
          this.socket.emit('authenticate', { token: validToken });
        }
      } else if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        this.shortDisconnectCount = 0;
        this.socket.io.reconnection(true);
        this.socket.connect();
      }
    }
  }

  public disconnect() {
    this.clearTimers();
    if (this.invalidateTimer) {
      clearTimeout(this.invalidateTimer);
      this.invalidateTimer = null;
    }
    this.pendingInvalidateKeys.clear();
    if (typeof window !== 'undefined') {
      if (this.onOfflineHandler) window.removeEventListener('offline', this.onOfflineHandler);
      if (this.onOnlineHandler) window.removeEventListener('online', this.onOnlineHandler);
      this.onOfflineHandler = null;
      this.onOnlineHandler = null;
    }
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.connectedAt = 0;
    this.shortDisconnectCount = 0;
  }
}

export const socketManager = new SocketManager();

/**
 * React Hook for Realtime Live Turnstile Feed
 */
export const useLiveSocket = (onPunch?: (punchRecord: any) => void) => {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const callbackRef = useRef(onPunch);
  callbackRef.current = onPunch;

  useEffect(() => {
    const socket = socketManager.getSocket();

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);
    const handlePunch = (data: any) => {
      console.log('⚡ [Realtime Punch Received]:', data);
      if (callbackRef.current) {
        callbackRef.current(data);
      }
    };

    if (socket.connected) {
      setIsConnected(true);
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('attendance:punch', handlePunch);
    socket.on('attendance:punch:broadcast', handlePunch);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('attendance:punch', handlePunch);
      socket.off('attendance:punch:broadcast', handlePunch);
    };
  }, []);

  return { isConnected, socket: socketManager.getSocket() };
};
