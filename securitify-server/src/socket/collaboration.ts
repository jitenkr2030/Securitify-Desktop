import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { logger } from '../utils/logger.js';

interface CollaborationUser {
  id: string;
  name: string;
  color: string;
  tenantId: string;
}

interface CollaborationRoom {
  resourceId: string;
  resourceType: string;
  users: Map<string, CollaborationUser>;
  locks: Map<string, string>; // field -> userId
}

interface CursorPosition {
  x: number;
  y: number;
  field?: string;
}

export class CollaborationService {
  private io: Server | null = null;
  private rooms: Map<string, CollaborationRoom> = new Map();
  private userColors: string[] = [
    '#3B82F6', '#EF4444', '#10B981', '#F59E0B', 
    '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'
  ];
  private colorIndex: number = 0;
  
  /**
   * Initialize collaboration service with Socket.io
   */
  initialize(httpServer: HttpServer) {
    this.io = new Server(httpServer, {
      path: '/socket.io/collaboration',
      cors: {
        origin: '*',
        methods: ['GET', 'POST']
      }
    });
    
    this.io.on('connection', (socket: Socket) => {
      logger.info('Collaboration client connected', { socketId: socket.id });
      
      this.setupCollaborationHandlers(socket);
    });
    
    logger.info('Collaboration service initialized');
    return this.io;
  }
  
  /**
   * Setup collaboration event handlers
   */
  private setupCollaborationHandlers(socket: Socket) {
    // User authentication
    socket.on('authenticate', (data: { userId: string; name: string; tenantId: string }) => {
      socket.data.user = data;
      socket.join(`tenant:${data.tenantId}`);
      logger.info('User authenticated for collaboration', { userId: data.userId, socketId: socket.id });
    });
    
    // Join a resource room
    socket.on('join_resource', async (data: { resourceId: string; resourceType: string }) => {
      const user = socket.data.user;
      if (!user) {
        socket.emit('error', { message: 'Not authenticated' });
        return;
      }
      
      const roomKey = `${data.resourceType}:${data.resourceId}`;
      
      // Join socket room
      socket.join(roomKey);
      
      // Initialize room if needed
      if (!this.rooms.has(roomKey)) {
        this.rooms.set(roomKey, {
          resourceId: data.resourceId,
          resourceType: data.resourceType,
          users: new Map(),
          locks: new Map()
        });
      }
      
      const room = this.rooms.get(roomKey)!;
      
      // Add user to room
      const userColor = this.userColors[this.colorIndex % this.userColors.length];
      this.colorIndex++;
      
      const collabUser: CollaborationUser = {
        id: user.userId,
        name: user.name,
        color: userColor,
        tenantId: user.tenantId
      };
      
      room.users.set(socket.id, collabUser);
      socket.data.roomKey = roomKey;
      socket.data.userColor = userColor;
      
      // Notify others in room
      socket.to(roomKey).emit('user_joined', {
        user: collabUser,
        users: Array.from(room.users.values())
      });
      
      // Send current state to joining user
      socket.emit('room_state', {
        users: Array.from(room.users.values()),
        locks: Object.fromEntries(room.locks)
      });
      
      logger.info('User joined resource room', { userId: user.userId, roomKey });
    });
    
    // Leave resource room
    socket.on('leave_resource', () => {
      this.leaveRoom(socket);
    });
    
    // Cursor movement
    socket.on('cursor_move', (data: { resourceId: string; x: number; y: number; field?: string }) => {
      const user = socket.data.user;
      if (!user || !socket.data.roomKey) return;
      
      socket.to(socket.data.roomKey).emit('remote_cursor', {
        userId: user.userId,
        userName: user.name,
        color: socket.data.userColor,
        x: data.x,
        y: data.y,
        field: data.field
      });
    });
    
    // Field lock request
    socket.on('request_lock', (data: { resourceId: string; field: string }) => {
      const room = this.rooms.get(socket.data.roomKey);
      if (!room) return;
      
      const existingLock = room.locks.get(data.field);
      
      if (existingLock && existingLock !== socket.data.user?.userId) {
        socket.emit('lock_denied', { field: data.field, lockedBy: existingLock });
      } else {
        room.locks.set(data.field, socket.data.user?.userId);
        socket.emit('lock_granted', { field: data.field });
        
        // Notify others about the lock
        socket.to(socket.data.roomKey).emit('field_locked', {
          field: data.field,
          userId: socket.data.user?.userId,
          userName: socket.data.user?.name
        });
      }
    });
    
    // Field unlock
    socket.on('release_lock', (data: { field: string }) => {
      const room = this.rooms.get(socket.data.roomKey);
      if (!room) return;
      
      const lockOwner = room.locks.get(data.field);
      if (lockOwner === socket.data.user?.userId) {
        room.locks.delete(data.field);
        
        socket.to(socket.data.roomKey).emit('field_unlocked', {
          field: data.field
        });
      }
    });
    
    // Content change
    socket.on('content_change', (data: { resourceId: string; field: string; value: string; version: number }) => {
      const user = socket.data.user;
      if (!user || !socket.data.roomKey) return;
      
      socket.to(socket.data.roomKey).emit('remote_change', {
        userId: user.userId,
        userName: user.name,
        field: data.field,
        value: data.value,
        version: data.version
      });
    });
    
    // Selection change
    socket.on('selection_change', (data: { resourceId: string; field: string; start: number; end: number }) => {
      const user = socket.data.user;
      if (!user || !socket.data.roomKey) return;
      
      socket.to(socket.data.roomKey).emit('remote_selection', {
        userId: user.userId,
        userName: user.name,
        color: socket.data.userColor,
        field: data.field,
        start: data.start,
        end: data.end
      });
    });
    
    // Typing indicator
    socket.on('typing_start', (data: { resourceId: string; field: string }) => {
      socket.to(socket.data.roomKey).emit('user_typing', {
        userId: socket.data.user?.userId,
        userName: socket.data.user?.name,
        field: data.field
      });
    });
    
    socket.on('typing_stop', (data: { resourceId: string; field: string }) => {
      socket.to(socket.data.roomKey).emit('user_stopped_typing', {
        userId: socket.data.user?.userId,
        field: data.field
      });
    });
    
    // Handle disconnection
    socket.on('disconnect', () => {
      this.leaveRoom(socket);
      logger.info('Collaboration client disconnected', { socketId: socket.id });
    });
    
    // Handle errors
    socket.on('error', (error) => {
      logger.error('Collaboration socket error', { error, socketId: socket.id });
    });
  }
  
  /**
   * Handle user leaving a room
   */
  private leaveRoom(socket: Socket) {
    const roomKey = socket.data.roomKey;
    const user = socket.data.user;
    
    if (roomKey && this.rooms.has(roomKey)) {
      const room = this.rooms.get(roomKey)!;
      
      // Remove user from room
      room.users.delete(socket.id);
      
      // Release all locks held by user
      for (const [field, userId] of room.locks.entries()) {
        if (userId === user?.userId) {
          room.locks.delete(field);
        }
      }
      
      // Notify others
      socket.to(roomKey).emit('user_left', {
        userId: user?.userId,
        users: Array.from(room.users.values())
      });
      
      // Clean up empty rooms
      if (room.users.size === 0) {
        this.rooms.delete(roomKey);
      }
      
      socket.leave(roomKey);
    }
    
    socket.data.roomKey = undefined;
    socket.data.userColor = undefined;
  }
  
  /**
   * Get room state
   */
  getRoomState(resourceType: string, resourceId: string) {
    const roomKey = `${resourceType}:${resourceId}`;
    const room = this.rooms.get(roomKey);
    
    if (!room) return null;
    
    return {
      resourceId: room.resourceId,
      resourceType: room.resourceType,
      users: Array.from(room.users.values()),
      locks: Object.fromEntries(room.locks)
    };
  }
  
  /**
   * Get collaboration statistics
   */
  getStats() {
    let totalUsers = 0;
    let totalRooms = this.rooms.size;
    
    for (const room of this.rooms.values()) {
      totalUsers += room.users.size;
    }
    
    return {
      activeRooms: totalRooms,
      activeUsers: totalUsers
    };
  }
  
  /**
   * Broadcast to a specific room
   */
  broadcastToRoom(roomKey: string, event: string, data: any) {
    if (this.io) {
      this.io.to(roomKey).emit(event, data);
    }
  }
  
  /**
   * Broadcast to all users in a tenant
   */
  broadcastToTenant(tenantId: string, event: string, data: any) {
    if (this.io) {
      this.io.to(`tenant:${tenantId}`).emit(event, data);
    }
  }
  
  /**
   * Get Socket.io instance
   */
  getIO(): Server | null {
    return this.io;
  }
}

export const collaborationService = new CollaborationService();
