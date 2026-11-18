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

class SocketManager {
  private socket: Socket | null = null;
  private isConnecting: boolean = false;

  public getSocket(): Socket {
    if (!this.socket) {
      const token = localStorage.getItem('hrms_auth_token') || localStorage.getItem('cmk_auth_token') || localStorage.getItem('token');
      this.socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        auth: { token },
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 2000,
      });

      this.socket.on('connect', () => {
        console.log('[Web Socket] Connected to realtime backend at', SOCKET_URL, 'ID:', this.socket?.id);
      });

      this.socket.on('disconnect', (reason) => {
        console.log('[Web Socket] Disconnected:', reason);
      });

      this.socket.on('connect_error', (err) => {
        console.warn('[Web Socket] Connection notice:', err.message);
      });

      // Realtime cache invalidation listeners for single source of truth across views
      this.socket.on('attendance:punch', () => {
        queryClient.invalidateQueries({ queryKey: ['attendance'] });
        queryClient.invalidateQueries({ queryKey: ['attendance-stats'] });
        queryClient.invalidateQueries({ queryKey: ['missed-punch-outs'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-manager'] });
        queryClient.invalidateQueries({ queryKey: ['monthly-attendance-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
      });

      this.socket.on('missed_punch_outs_updated', () => {
        queryClient.invalidateQueries({ queryKey: ['missed-punch-outs'] });
        queryClient.invalidateQueries({ queryKey: ['attendance'] });
        queryClient.invalidateQueries({ queryKey: ['attendance-stats'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-manager'] });
        queryClient.invalidateQueries({ queryKey: ['monthly-attendance-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
      });

      this.socket.on('attendance:stats_updated', () => {
        queryClient.invalidateQueries({ queryKey: ['attendance'] });
        queryClient.invalidateQueries({ queryKey: ['attendance-stats'] });
        queryClient.invalidateQueries({ queryKey: ['missed-punch-outs'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-manager'] });
        queryClient.invalidateQueries({ queryKey: ['monthly-attendance-summary'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-me'] });
      });

      this.socket.on('leave:status_changed', () => {
        queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
        queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
        queryClient.invalidateQueries({ queryKey: ['attendance'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      });

      this.socket.on('payslip:generated', () => {
        queryClient.invalidateQueries({ queryKey: ['payslips'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      });

      this.socket.on('employee:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['employees'] });
        queryClient.invalidateQueries({ queryKey: ['admin-users'] });
        queryClient.invalidateQueries({ queryKey: ['departments'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      });

      /**
       * Phase 3: Realtime Interview Updates
       * Emitted to room `user_${userId}` whenever an interview is scheduled, rescheduled,
       * cancelled, or marked completed. Invalidates:
       * - 'my-interviews': Interviewer self-dashboard widget
       * - 'interviews': HR management calendar & list tabs
       * - 'job-applications': Recruitment pipeline stage boards
       * - 'interview-detail': Modal details
       */
      this.socket.on('interview:updated', (payload: any) => {
        queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
        queryClient.invalidateQueries({ queryKey: ['interviews'] });
        queryClient.invalidateQueries({ queryKey: ['job-applications'] });
        if (payload?.interviewId) {
          queryClient.invalidateQueries({ queryKey: ['interview-detail', payload.interviewId] });
        }
      });

      /**
       * In-app notification delivery event. Invalidate my-interviews if notification is an interview entity.
       */
      this.socket.on('notification:new', (notif: any) => {
        if (notif?.entityType === 'interview') {
          queryClient.invalidateQueries({ queryKey: ['my-interviews'] });
          queryClient.invalidateQueries({ queryKey: ['interviews'] });
          queryClient.invalidateQueries({ queryKey: ['job-applications'] });
        }
      });

      /**
       * Realtime Daily Activity Report (DAR) sync
       */
      this.socket.on('dar:submitted', () => {
        queryClient.invalidateQueries({ queryKey: ['daily-activity-reports'] });
        queryClient.invalidateQueries({ queryKey: ['dars'] });
      });

      this.socket.on('dar:reviewed', () => {
        queryClient.invalidateQueries({ queryKey: ['daily-activity-reports'] });
        queryClient.invalidateQueries({ queryKey: ['dars'] });
      });

      this.socket.on('dar:rejected', () => {
        queryClient.invalidateQueries({ queryKey: ['daily-activity-reports'] });
        queryClient.invalidateQueries({ queryKey: ['dars'] });
      });
    }
    return this.socket;
  }

  public authenticate(token: string) {
    if (this.socket && this.socket.connected) {
      this.socket.emit('authenticate', { token });
    }
  }

  public disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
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

