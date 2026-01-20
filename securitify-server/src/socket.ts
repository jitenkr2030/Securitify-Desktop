import { Server, Socket } from 'socket.io';

interface LocationUpdate {
  guardId: string;
  latitude: number;
  longitude: number;
  speed?: number;
  direction?: number;
  accuracy?: number;
  altitude?: number;
  battery?: number;
  timestamp: string;
}

interface AlertUpdate {
  id: string;
  type: string;
  message: string;
  severity: string;
  guardId: string;
  guardName: string;
  latitude?: number;
  longitude?: number;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

interface AttendanceUpdate {
  guardId: string;
  shiftId: string;
  type: 'check-in' | 'check-out';
  timestamp: string;
  latitude?: number;
  longitude?: number;
}

// Connected clients storage
const connectedClients: Map<string, Set<string>> = new Map();
const clientRooms: Map<string, string> = new Map();

export function setupSocket(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);
    
    // Join room based on role
    socket.on('join-room', (room: string) => {
      socket.join(room);
      
      if (!connectedClients.has(room)) {
        connectedClients.set(room, new Set());
      }
      connectedClients.get(room)!.add(socket.id);
      clientRooms.set(socket.id, room);
      
      console.log(`[Socket] Client ${socket.id} joined room: ${room}`);
      
      // Notify room members
      socket.to(room).emit('client-joined', { 
        room, 
        clientId: socket.id,
        count: connectedClients.get(room)!.size 
      });
    });

    // Handle location updates
    socket.on('location-update', (data: LocationUpdate) => {
      // Broadcast to admin room
      io.to('admin').emit('location-update', data);
      
      // Also broadcast to field-officers room
      io.to('field-officers').emit('location-update', data);
      
      console.log(`[Socket] Location update from guard ${data.guardId}: (${data.latitude}, ${data.longitude})`);
    });

    // Handle SOS alerts
    socket.on('sos-alert', (data: AlertUpdate) => {
      const alert: AlertUpdate = {
        ...data,
        id: data.id || `sos-${Date.now()}`,
        type: 'sos',
        severity: 'critical',
        timestamp: data.timestamp || new Date().toISOString()
      };
      
      // Broadcast to admin and field-officers with high priority
      io.to('admin').emit('alert-update', alert);
      io.to('field-officers').emit('alert-update', alert);
      
      console.log(`[Socket] ⚠️ SOS alert from guard ${data.guardId}`);
    });

    // Handle geofence breaches
    socket.on('geofence-breach', (data: {
      guardId: string;
      guardName: string;
      geofenceName: string;
      latitude: number;
      longitude: number;
      timestamp: string;
    }) => {
      const alert: AlertUpdate = {
        id: `geofence-${Date.now()}`,
        type: 'geofence_breach',
        message: `Guard ${data.guardName} has left ${data.geofenceName}`,
        severity: 'high',
        guardId: data.guardId,
        guardName: data.guardName,
        latitude: data.latitude,
        longitude: data.longitude,
        timestamp: data.timestamp,
        metadata: { geofenceName: data.geofenceName }
      };
      
      io.to('admin').emit('alert-update', alert);
      
      // Notify the specific guard
      socket.to(`guard-${data.guardId}`).emit('geofence-warning', {
        message: `You have left ${data.geofenceName}`
      });
      
      console.log(`[Socket] Geofence breach: ${data.guardName} left ${data.geofenceName}`);
    });

    // Handle patrol data
    socket.on('patrol-data', (data: {
      guardId: string;
      checkpointId: string;
      timestamp: string;
      photo?: string;
      notes?: string;
    }) => {
      io.to('admin').emit('checkpoint-visited', data);
      console.log(`[Socket] Checkpoint ${data.checkpointId} visited by guard ${data.guardId}`);
    });

    // Handle attendance updates
    socket.on('attendance-update', (data: AttendanceUpdate) => {
      io.to('admin').emit('attendance-update', data);
      io.to(`guard-${data.guardId}`).emit('attendance-confirmed', {
        type: data.type,
        timestamp: data.timestamp
      });
      console.log(`[Socket] Attendance ${data.type} for guard ${data.guardId}`);
    });

    // Handle admin commands
    socket.on('admin-command', (data: {
      command: string;
      guardId: string;
      message: string;
      priority: 'low' | 'medium' | 'high' | 'critical';
    }) => {
      io.to(`guard-${data.guardId}`).emit('admin-command', data);
      socket.emit('command-delivered', {
        guardId: data.guardId,
        command: data.command,
        timestamp: new Date().toISOString()
      });
      console.log(`[Socket] Admin command to guard ${data.guardId}: ${data.command}`);
    });

    // Handle notifications
    socket.on('send-notification', (data: {
      type: string;
      title: string;
      message: string;
      priority: string;
      targetGuardId?: string;
      targetRole?: string;
    }) => {
      const notification = {
        id: `notification-${Date.now()}`,
        ...data,
        timestamp: new Date().toISOString(),
        read: false
      };
      
      if (data.targetGuardId) {
        io.to(`guard-${data.targetGuardId}`).emit('notification', notification);
      } else if (data.targetRole) {
        io.to(data.targetRole).emit('notification', notification);
      } else {
        io.emit('notification', notification);
      }
      console.log(`[Socket] Notification sent: ${data.title}`);
    });

    // Handle device status updates
    socket.on('device-status', (data: {
      deviceId: string;
      battery: number;
      networkType: 'wifi' | 'cellular' | 'offline';
      lastLocation?: { latitude: number; longitude: number };
    }) => {
      io.to('admin').emit('device-status-update', data);
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      const room = clientRooms.get(socket.id);
      if (room) {
        connectedClients.get(room)?.delete(socket.id);
        clientRooms.delete(socket.id);
        
        socket.to(room).emit('client-left', {
          clientId: socket.id,
          room,
          count: connectedClients.get(room)?.size || 0
        });
      }
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });

    // Send welcome message
    socket.emit('connected', {
      success: true,
      message: 'Connected to Securitify LocalHub',
      timestamp: new Date().toISOString(),
      clientId: socket.id,
      features: [
        'Real-time location tracking',
        'SOS alerts',
        'Geofence monitoring',
        'Attendance updates',
        'Notifications'
      ]
    });
  });

  // Periodic heartbeat
  setInterval(() => {
    io.emit('heartbeat', { timestamp: new Date().toISOString() });
  }, 30000);

  console.log('[Socket] Socket.io server initialized');
}

export { connectedClients, clientRooms };
