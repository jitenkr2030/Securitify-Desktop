import { io, Socket } from 'socket.io-client';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { storage } from '../App';
import { Alert, Incident } from '@securitify/shared-types';

// Socket event types
export interface SocketEvents {
  // Server -> Client events
  'alert:broadcast': (alert: Alert) => void;
  'alert:new': (alert: Alert) => void;
  'incident:acknowledged': (data: { incidentId: string; status: string }) => void;
  'incident:update': (incident: Incident) => void;
  'shift:updated': (data: { shiftId: string; updates: Partial<Shift> }) => void;
  'status:update': (data: { userId: string; status: string }) => void;
  'geo:update': (data: { userId: string; coordinates: { lat: number; lng: number } }) => void;
  'server:announcement': (message: string) => void;
  
  // Connection events
  'connect': () => void;
  'disconnect': (reason: string) => void;
  'connect_error': (error: Error) => void;
  'reconnect': (attemptNumber: number) => void;
  'reconnect_attempt': (attemptNumber: number) => void;
}

// Shift type for socket events
interface Shift {
  id: string;
  status: string;
  [key: string]: unknown;
}

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private isConnecting = false;
  private listeners: Map<string, Set<(...args: unknown[]) => void>> = new Map();
  private userId: string | null = null;

  // Get socket instance
  getSocket(): Socket | null {
    return this.socket;
  }

  // Check if connected
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  // Connect to socket server
  async connect(): Promise<void> {
    if (this.socket?.connected || this.isConnecting) {
      return;
    }

    this.isConnecting = true;

    try {
      const token = await SecureStore.getItemAsync('auth_token');
      const serverUrl = storage.getString('server_url') || 'http://localhost:3000';

      this.socket = io(serverUrl, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
        reconnectionDelayMax: 30000,
        timeout: 20000,
        autoConnect: true,
        forceNew: true,
      });

      this.setupEventListeners();
      this.setupCustomListeners();
    } catch (error) {
      console.error('Socket connection failed:', error);
      this.isConnecting = false;
    }
  }

  // Setup built-in event listeners
  private setupEventListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      this.isConnecting = false;
      this.reconnectAttempts = 0;
      
      // Join user-specific room
      if (this.userId) {
        this.socket?.emit('auth:join', { userId: this.userId });
      }

      // Re-join any site rooms
      const siteRooms = storage.getString('site_rooms');
      if (siteRooms) {
        const rooms = JSON.parse(siteRooms);
        rooms.forEach((room: string) => {
          this.socket?.emit('room:join', { room });
        });
      }
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      
      // Notify listeners
      this.emitToListeners('disconnect', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message);
      this.isConnecting = false;
      this.reconnectAttempts++;
      
      this.emitToListeners('connect_error', error);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('Socket reconnected after', attemptNumber, 'attempts');
      this.emitToListeners('reconnect', attemptNumber);
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log('Socket reconnection attempt:', attemptNumber);
      this.emitToListeners('reconnect_attempt', attemptNumber);
    });
  }

  // Setup application-specific event listeners
  private setupCustomListeners(): void {
    if (!this.socket) return;

    // Alert events
    this.socket.on('alert:broadcast', (alert: Alert) => {
      this.emitToListeners('alert:broadcast', alert);
      this.showLocalNotification('Security Alert', alert.title);
    });

    this.socket.on('alert:new', (alert: Alert) => {
      this.emitToListeners('alert:new', alert);
    });

    // Incident events
    this.socket.on('incident:acknowledged', (data: { incidentId: string; status: string }) => {
      this.emitToListeners('incident:acknowledged', data);
    });

    this.socket.on('incident:update', (incident: Incident) => {
      this.emitToListeners('incident:update', incident);
    });

    // Shift events
    this.socket.on('shift:updated', (data: { shiftId: string; updates: Partial<Shift> }) => {
      this.emitToListeners('shift:updated', data);
    });

    // Status updates from other guards
    this.socket.on('status:update', (data: { userId: string; status: string }) => {
      this.emitToListeners('status:update', data);
    });

    // Location updates from other guards
    this.socket.on('geo:update', (data: { userId: string; coordinates: { lat: number; lng: number } }) => {
      this.emitToListeners('geo:update', data);
    });

    // Server announcements
    this.socket.on('server:announcement', (message: string) => {
      this.emitToListeners('server:announcement', message);
      this.showLocalNotification('Announcement', message);
    });
  }

  // Disconnect from socket server
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnecting = false;
      this.listeners.clear();
    }
  }

  // Send location update
  sendLocationUpdate(coordinates: { lat: number; lng: number }): void {
    if (this.socket?.connected) {
      this.socket.emit('geo:update', { coordinates });
    }
  }

  // Send status change
  sendStatusChange(status: 'on_duty' | 'on_break' | 'off_duty'): void {
    if (this.socket?.connected) {
      this.socket.emit('status:change', { status });
    }
  }

  // Send incident creation notification
  sendIncidentCreated(incidentId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('incident:create', { incidentId });
    }
  }

  // Join a site room
  joinSiteRoom(siteId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('room:join', { room: `site_${siteId}` });
      
      // Persist room membership
      const siteRooms = storage.getString('site_rooms');
      const rooms = siteRooms ? JSON.parse(siteRooms) : [];
      if (!rooms.includes(`site_${siteId}`)) {
        rooms.push(`site_${siteId}`);
        storage.set('site_rooms', JSON.stringify(rooms));
      }
    }
  }

  // Leave a site room
  leaveSiteRoom(siteId: string): void {
    if (this.socket?.connected) {
      this.socket.emit('room:leave', { room: `site_${siteId}` });
      
      // Remove from persisted rooms
      const siteRooms = storage.getString('site_rooms');
      if (siteRooms) {
        const rooms = JSON.parse(siteRooms).filter((r: string) => r !== `site_${siteId}`);
        storage.set('site_rooms', JSON.stringify(rooms));
      }
    }
  }

  // Set user ID for authentication
  setUserId(userId: string): void {
    this.userId = userId;
    if (this.socket?.connected) {
      this.socket.emit('auth:join', { userId });
    }
  }

  // Subscribe to events
  on<K extends keyof SocketEvents>(event: K, callback: SocketEvents[K]): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)?.add(callback as (...args: unknown[]) => void);

    // Also subscribe to socket if not already subscribed
    if (this.socket) {
      this.socket.on(event, callback as (...args: unknown[]) => void);
    }

    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback as (...args: unknown[]) => void);
      if (this.socket) {
        this.socket.off(event, callback as (...args: unknown[]) => void);
      }
    };
  }

  // Unsubscribe from events
  off<K extends keyof SocketEvents>(event: K, callback?: SocketEvents[K]): void {
    this.listeners.delete(event);
    if (this.socket && callback) {
      this.socket.off(event, callback as (...args: unknown[]) => void);
    } else if (this.socket) {
      this.socket.off(event);
    }
  }

  // Emit to local listeners
  private emitToListeners(event: string, ...args: unknown[]): void {
    this.listeners.get(event)?.forEach((callback) => callback(...args));
  }

  // Show local notification (placeholder)
  private showLocalNotification(title: string, body: string): void {
    // This would use expo-notifications in a real implementation
    console.log('Local notification:', title, body);
  }
}

export const socketService = new SocketService();
export default socketService;
