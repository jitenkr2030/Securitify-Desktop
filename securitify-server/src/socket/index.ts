import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyToken } from '../lib/auth.js';

interface ServerToClientEvents {
  'alert:broadcast': (alert: AlertPayload) => void;
  'alert:new': (alert: AlertPayload) => void;
  'incident:acknowledged': (data: { incidentId: string; status: string }) => void;
  'incident:update': (incident: IncidentPayload) => void;
  'shift:updated': (data: { shiftId: string; updates: ShiftPayload }) => void;
  'status:update': (data: { userId: string; status: string }) => void;
  'geo:update': (data: { userId: string; coordinates: { lat: number; lng: number } }) => void;
  'server:announcement': (message: string) => void;
  connect: () => void;
  disconnect: (reason: string) => void;
  connect_error: (error: Error) => void;
  reconnect: (attemptNumber: number) => void;
  reconnect_attempt: (attemptNumber: number) => void;
}

interface ClientToServerEvents {
  'auth:join': (data: { userId: string }) => void;
  'geo:update': (data: { coordinates: { lat: number; lng: number } }) => void;
  'incident:create': (data: { incidentId: string }) => void;
  'status:change': (data: { status: string }) => void;
  'room:join': (data: { room: string }) => void;
  'room:leave': (data: { room: string }) => void;
}

interface InterServerEvents {
  ping: () => void;
}

interface SocketData {
  userId: string;
  userRole: string;
  siteId?: string;
  connectedAt: Date;
}

// Type definitions
interface AlertPayload {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  location?: string;
  timestamp: string;
  acknowledged: boolean;
}

interface IncidentPayload {
  id: string;
  type: string;
  severity: string;
  title: string;
  status: string;
  location?: string;
  timestamp: string;
}

interface ShiftPayload {
  status: string;
  startTime?: string;
  endTime?: string;
  locationId?: string;
}

class SocketService {
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData> | null = null;
  private connectedUsers: Map<string, { socketId: string; userId: string; role: string; siteId?: string; status: string }> = new Map();

  initialize(httpServer: HttpServer): Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData> {
    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.CLIENT_URL || 'exp://localhost:8081',
        methods: ['GET', 'POST'],
        credentials: true,
      },
      transports: ['websocket', 'polling'],
      pingTimeout: 60000,
      pingInterval: 25000,
    });

    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        
        if (!token) {
          return next(new Error('Authentication token required'));
        }

        const decoded = await verifyToken(token as string);
        
        socket.data.userId = decoded.id;
        socket.data.userRole = decoded.role || 'guard';
        socket.data.connectedAt = new Date();
        
        next();
      } catch (error) {
        console.error('Socket authentication error:', error);
        next(new Error('Invalid authentication token'));
      }
    });

    // Connection handler
    this.io.on('connection', (socket) => {
      console.log(`Socket connected: ${socket.id} (User: ${socket.data.userId})`);
      
      this.connectedUsers.set(socket.id, {
        socketId: socket.id,
        userId: socket.data.userId,
        role: socket.data.userRole,
        status: 'connected',
      });

      // Handle user joining with their ID
      socket.on('auth:join', (data) => {
        socket.join(`user_${data.userId}`);
        console.log(`User ${data.userId} joined their personal room`);
      });

      // Handle location updates
      socket.on('geo:update', (data) => {
        const userInfo = this.connectedUsers.get(socket.id);
        if (userInfo) {
          // Broadcast to admin room and site room
          socket.to('room:admin').emit('geo:update', {
            userId: socket.data.userId,
            coordinates: data.coordinates,
          });

          if (userInfo.siteId) {
            socket.to(`site_${userInfo.siteId}`).emit('geo:update', {
              userId: socket.data.userId,
              coordinates: data.coordinates,
            });
          }
        }
      });

      // Handle incident creation notification
      socket.on('incident:create', (data) => {
        // Broadcast to admin room for immediate awareness
        socket.to('room:admin').emit('incident:create', data);
        console.log(`Incident ${data.incidentId} creation notified`);
      });

      // Handle status changes
      socket.on('status:change', (data) => {
        const userInfo = this.connectedUsers.get(socket.id);
        if (userInfo) {
          userInfo.status = data.status;
          
          // Broadcast to admin room
          socket.to('room:admin').emit('status:update', {
            userId: socket.data.userId,
            status: data.status,
          });

          console.log(`User ${socket.data.userId} status changed to ${data.status}`);
        }
      });

      // Handle room joining
      socket.on('room:join', (data) => {
        socket.join(data.room);
        const userInfo = this.connectedUsers.get(socket.id);
        if (userInfo && data.room.startsWith('site_')) {
          userInfo.siteId = data.room.replace('site_', '');
        }
        console.log(`Socket ${socket.id} joined room: ${data.room}`);
      });

      // Handle room leaving
      socket.on('room:leave', (data) => {
        socket.leave(data.room);
        const userInfo = this.connectedUsers.get(socket.id);
        if (userInfo && data.room.startsWith('site_')) {
          userInfo.siteId = undefined;
        }
        console.log(`Socket ${socket.id} left room: ${data.room}`);
      });

      // Handle disconnection
      socket.on('disconnect', (reason) => {
        console.log(`Socket disconnected: ${socket.id} (${reason})`);
        this.connectedUsers.delete(socket.id);
      });
    });

    return this.io;
  }

  // Get IO instance
  getIO(): Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData> | null {
    return this.io;
  }

  // Broadcast alert to specific rooms
  broadcastAlert(alert: AlertPayload, targetRooms: string[] = ['room:admin']): void {
    if (!this.io) return;

    targetRooms.forEach((room) => {
      this.io?.to(room).emit('alert:broadcast', alert);
    });

    console.log(`Alert ${alert.id} broadcast to ${targetRooms.join(', ')}`);
  }

  // Send notification to specific user
  notifyUser(userId: string, event: string, data: unknown): void {
    if (!this.io) return;

    this.io.to(`user_${userId}`).emit(event as keyof ServerToClientEvents, data as never);
  }

  // Broadcast incident update
  broadcastIncidentUpdate(incident: IncidentPayload): void {
    if (!this.io) return;

    this.io.to('room:admin').emit('incident:update', incident);
    console.log(`Incident ${incident.id} update broadcasted`);
  }

  // Broadcast shift update to specific guard
  broadcastShiftUpdate(userId: string, shiftId: string, updates: ShiftPayload): void {
    if (!this.io) return;

    this.io.to(`user_${userId}`).emit('shift:updated', { shiftId, updates });
    console.log(`Shift ${shiftId} update sent to user ${userId}`);
  }

  // Make announcement to all connected clients
  makeAnnouncement(message: string): void {
    if (!this.io) return;

    this.io.emit('server:announcement', message);
    console.log(`Announcement made: ${message}`);
  }

  // Get connected users count
  getConnectedUsersCount(): number {
    return this.connectedUsers.size;
  }

  // Get users by site
  getUsersBySite(siteId: string): string[] {
    const users: string[] = [];
    this.connectedUsers.forEach((user) => {
      if (user.siteId === siteId) {
        users.push(user.userId);
      }
    });
    return users;
  }

  // Get all connected user IDs
  getAllConnectedUserIds(): string[] {
    return Array.from(this.connectedUsers.values()).map((u) => u.userId);
  }
}

export const socketService = new SocketService();
export default socketService;
