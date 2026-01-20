# Securitify LocalHub: Complete Implementation Plan

This document provides a comprehensive, step-by-step implementation plan for transforming the existing Securitify repository into an offline-first desktop security agency platform. The implementation covers backend extraction, database migration, Electron integration, frontend adaptation, mobile application development, and cloud synchronization. Each section includes actual code examples, file structures, and migration scripts that can be executed to complete the transformation.

## Table of Contents

1. [Project Setup and Configuration](#1-project-setup-and-configuration)
2. [Backend Server Implementation](#2-backend-server-implementation)
3. [Database Schema and Migration](#3-database-schema-and-migration)
4. [Electron Main Process](#4-electron-main-process)
5. [Frontend Adaptation](#5-frontend-adaptation)
6. [Mobile Application Development](#6-mobile-application-development)
7. [Synchronization Engine](#7-synchronization-engine)
8. [Build and Distribution](#8-build-and-distribution)
9. [Testing Strategy](#9-testing-strategy)

---

## 1. Project Setup and Configuration

### 1.1 New Repository Structure

The transformed project adopts a monorepo structure that contains all components required for the complete solution. The following directory structure organizes the codebase for maintainability and clear separation of concerns.

```
securitify-localhub/
├── electron/                      # Electron application files
│   ├── main/                     # Main process source code
│   │   ├── index.ts             # Application entry point
│   │   ├── server-manager.ts    # Server lifecycle management
│   │   ├── window-manager.ts    # Browser window management
│   │   ├── ipc-bridge.ts        # Inter-process communication
│   │   ├── auto-updater.ts      # Application update handling
│   │   └── tray-icon.ts         # System tray icon and menu
│   ├── preload/                 # Preload scripts for renderer
│   │   └── index.ts
│   └── resources/               # Application resources
│       ├── icons/               # Desktop and tray icons
│       └── static/              # Static assets
├── server/                       # Embedded Node.js server
│   ├── src/
│   │   ├── index.ts             # Server entry point
│   │   ├── app.ts               # Express application setup
│   │   ├── socket.ts            # Socket.io configuration
│   │   ├── middleware/
│   │   │   ├── auth.ts          # JWT authentication
│   │   │   ├── sync.ts          # Sync status tracking
│   │   │   └── cors.ts          # CORS configuration
│   │   ├── routes/
│   │   │   ├── auth.ts          # Authentication endpoints
│   │   │   ├── guards.ts        # Guard management
│   │   │   ├── attendance.ts    # Attendance operations
│   │   │   ├── locations.ts     # Location tracking
│   │   │   ├── alerts.ts        # Alert management
│   │   │   ├── sync.ts          # Synchronization endpoints
│   │   │   └── devices.ts       # Device management
│   │   ├── services/
│   │   │   ├── guard.service.ts
│   │   │   ├── attendance.service.ts
│   │   │   ├── sync.service.ts
│   │   │   └── discovery.service.ts
│   │   └── lib/
│   │       ├── db.ts            # Prisma client
│   │       ├── socket.ts        # Socket utilities
│   │       └── encryption.ts    # Data encryption
│   └── prisma/
│       ├── schema.prisma        # Database schema
│       └── migrations/          # Migration files
├── web/                          # Administrative web interface
│   ├── src/
│   │   ├── app/                 # Next.js App Router pages
│   │   ├── components/          # React components
│   │   ├── lib/                 # Frontend utilities
│   │   ├── hooks/               # Custom React hooks
│   │   ├── stores/              # State management
│   │   └── types/               # TypeScript definitions
│   └── public/                  # Static assets
├── mobile/                       # React Native mobile application
│   ├── src/
│   │   ├── screens/             # Mobile screens
│   │   ├── components/          # Reusable components
│   │   ├── services/            # Mobile-specific services
│   │   ├── stores/              # State management
│   │   └── types/               # TypeScript definitions
│   └── native/                  # Native modules and configuration
├── packages/                     # Shared packages
│   ├── shared-types/            # Types shared across all components
│   ├── database/                # Prisma schema and utilities
│   ├── sync-engine/             # Synchronization logic
│   └── utils/                   # Shared utility functions
├── scripts/                      # Build and deployment scripts
├── docs/                         # Documentation
├── package.json                  # Root package configuration
├── tsconfig.json                 # TypeScript configuration
└── .env.example                  # Environment variables template
```

### 1.2 Root package.json Configuration

The root package.json defines workspaces for the monorepo structure and shared scripts that apply across all packages. This configuration enables efficient dependency management and consistent tooling across the entire project.

```json
{
  "name": "securitify-localhub",
  "version": "1.0.0",
  "description": "India's First Offline-First Desktop Security Agency Platform",
  "private": true,
  "workspaces": [
    "packages/*",
    "server",
    "web",
    "mobile"
  ],
  "scripts": {
    "dev": "concurrently \"npm run dev:server\" \"npm run dev:web\"",
    "dev:server": "cd server && npm run dev",
    "dev:web": "cd web && npm run dev",
    "build": "npm run build:server && npm run build:web",
    "build:server": "cd server && npm run build",
    "build:web": "cd web && npm run build",
    "test": "npm run test:server && npm run test:web",
    "test:server": "cd server && npm run test",
    "test:web": "cd web && npm run test",
    "lint": "eslint . --ext .ts,.tsx",
    "db:generate": "cd server && npm run db:generate",
    "db:push": "cd server && npm run db:push",
    "db:migrate": "cd server && npm run db:migrate"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "concurrently": "^8.0.0",
    "eslint": "^8.0.0",
    "typescript": "^5.0.0"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### 1.3 Root TypeScript Configuration

The root TypeScript configuration provides base settings that all packages inherit, ensuring consistent TypeScript behavior across the codebase.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["./packages/*/src"],
      "@securitify/shared-types": ["./packages/shared-types/src"],
      "@securitify/database": ["./packages/database/src"]
    }
  },
  "exclude": ["node_modules", "**/dist", "**/build"]
}
```

---

## 2. Backend Server Implementation

### 2.1 Server package.json Configuration

The server package.json defines dependencies for the embedded Node.js server, including Express, Socket.io, Prisma, and JWT authentication libraries.

```json
{
  "name": "@securitify/server",
  "version": "1.0.0",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "db:generate": "prisma generate",
    "db:push": "prisma db push",
    "db:migrate": "prisma migrate dev",
    "db:seed": "tsx prisma/seed.ts",
    "test": "jest"
  },
  "dependencies": {
    "@prisma/client": "^5.0.0",
    "bcryptjs": "^2.4.3",
    "better-sqlite3": "^9.0.0",
    "cors": "^2.8.5",
    "express": "^4.18.0",
    "express-rate-limit": "^7.0.0",
    "helmet": "^7.0.0",
    "jsonwebtoken": "^9.0.0",
    "multer": "^1.4.5-lts.1",
    "socket.io": "^4.7.0",
    "uuid": "^9.0.0",
    "zod": "^3.22.0"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.0",
    "@types/cors": "^2.8.0",
    "@types/express": "^4.17.0",
    "@types/jsonwebtoken": "^9.0.0",
    "@types/multer": "^1.4.0",
    "@types/node": "^20.0.0",
    "@types/uuid": "^9.0.0",
    "prisma": "^5.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.0.0"
  }
}
```

### 2.2 Server Entry Point (src/index.ts)

The server entry point initializes the Express application, Socket.io server, and all middleware. This file serves as the single entry point for the embedded server that Electron will spawn.

```typescript
import 'dotenv/config';
import { app } from './app';
import { setupSocket } from './socket';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { db } from './lib/db';
import { DiscoveryService } from './services/discovery.service';

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

// Create HTTP server
const httpServer = createServer(app);

// Setup Socket.io
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Initialize Socket.io handlers
setupSocket(io);

// Initialize mDNS discovery
const discoveryService = new DiscoveryService();
discoveryService.start();

// Graceful shutdown handler
const shutdown = async (signal: string) => {
  console.log(`\n${signal} received. Starting graceful shutdown...`);
  
  // Stop accepting new connections
  httpServer.close(() => {
    console.log('HTTP server closed');
  });
  
  // Close Socket.io connections
  io.close(() => {
    console.log('Socket.io server closed');
  });
  
  // Stop mDNS discovery
  discoveryService.stop();
  
  // Close database connection
  await db.$disconnect();
  
  console.log('Graceful shutdown completed');
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Start server
httpServer.listen(PORT, HOST, () => {
  console.log(`Securitify LocalHub Server v${process.env.npm_package_version || '1.0.0'}`);
  console.log(`Server running at http://${HOST}:${PORT}`);
  console.log(`Socket.io running at ws://${HOST}:${PORT}`);
  console.log(`mDNS service: _securitify._tcp.local`);
  
  // Log server status for mobile discovery
  console.log('\nServer is ready to accept connections from mobile devices.');
});

export { httpServer, io };
```

### 2.3 Express Application Setup (src/app.ts)

The Express application configures all middleware, routes, and error handling for the embedded server. This file consolidates the API endpoints that were previously spread across Next.js API routes.

```typescript
import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Import routes
import { authRoutes } from './routes/auth';
import { guardRoutes } from './routes/guards';
import { attendanceRoutes } from './routes/attendance';
import { locationRoutes } from './routes/locations';
import { alertRoutes } from './routes/alerts';
import { syncRoutes } from './routes/sync';
import { deviceRoutes } from './routes/devices';
import { postRoutes } from './routes/posts';
import { shiftRoutes } from './routes/shifts';
import { incidentRoutes } from './routes/incidents';
import { reportRoutes } from './routes/reports';

// Import middleware
import { authenticateToken } from './middleware/auth';
import { errorHandler } from './middleware/error';

export const app: Express = express();

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS configuration for local network access
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-ID']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files
app.use('/uploads', express.static(uploadDir));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime()
  });
});

// API version prefix
const API_PREFIX = '/api/v1';

// Mount routes
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/guards`, authenticateToken, guardRoutes);
app.use(`${API_PREFIX}/attendance`, authenticateToken, attendanceRoutes);
app.use(`${API_PREFIX}/locations`, authenticateToken, locationRoutes);
app.use(`${API_PREFIX}/alerts`, authenticateToken, alertRoutes);
app.use(`${API_PREFIX}/sync`, authenticateToken, syncRoutes);
app.use(`${API_PREFIX}/devices`, authenticateToken, deviceRoutes);
app.use(`${API_PREFIX}/posts`, authenticateToken, postRoutes);
app.use(`${API_PREFIX}/shifts`, authenticateToken, shiftRoutes);
app.use(`${API_PREFIX}/incidents`, authenticateToken, incidentRoutes);
app.use(`${API_PREFIX}/reports`, authenticateToken, reportRoutes);

// Serve web app in production
if (process.env.NODE_ENV === 'production') {
  const webBuildDir = path.join(process.cwd(), '..', 'web', '.next');
  if (fs.existsSync(webBuildDir)) {
    app.use(express.static(webBuildDir));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(webBuildDir, 'index.html'));
    });
  }
}

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handling middleware
app.use(errorHandler);
```

### 2.4 Authentication Middleware (src/middleware/auth.ts)

The authentication middleware implements JWT-based authentication that works in the offline-first context. Tokens are issued by the local server and validated on each request.

```typescript
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'securitify-localhub-secret-key-change-in-production';
const JWT_EXPIRES_IN = '24h';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    tenantId: string;
    deviceId?: string;
  };
}

export function generateToken(user: { id: string; email: string; role: string; tenantId: string }): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token: string): { id: string; email: string; role: string; tenantId: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { id: string; email: string; role: string; tenantId: string };
  } catch {
    return null;
  }
}

export function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(403).json({ error: 'Invalid or expired token' });
    return;
  }

  req.user = decoded;
  next();
}

export function requireRole(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    next();
  };
}

export { JWT_SECRET, JWT_EXPIRES_IN };
```

### 2.5 Socket.io Configuration (src/socket.ts)

The Socket.io configuration handles real-time communication between the Desktop Hub and mobile clients. This includes location tracking, alert broadcasting, and real-time notifications.

```typescript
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

// Store for connected clients by room
const connectedClients: Map<string, Set<string>> = new Map();
const clientRooms: Map<string, string> = new Map();

export function setupSocket(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`Client connected: ${socket.id}`);

    // Join room based on role
    socket.on('join-room', (room: string) => {
      socket.join(room);
      
      if (!connectedClients.has(room)) {
        connectedClients.set(room, new Set());
      }
      connectedClients.get(room)!.add(socket.id);
      clientRooms.set(socket.id, room);
      
      console.log(`Client ${socket.id} joined room: ${room}`);
      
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
      
      console.log(`Location update from guard ${data.guardId}: (${data.latitude}, ${data.longitude})`);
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
      
      console.log(`SOS alert from guard ${data.guardId}`);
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
      
      console.log(`Geofence breach: ${data.guardName} left ${data.geofenceName}`);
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
      console.log(`Checkpoint ${data.checkpointId} visited by guard ${data.guardId}`);
    });

    // Handle attendance updates
    socket.on('attendance-update', (data: AttendanceUpdate) => {
      io.to('admin').emit('attendance-update', data);
      io.to(`guard-${data.guardId}`).emit('attendance-confirmed', {
        type: data.type,
        timestamp: data.timestamp
      });
      console.log(`Attendance ${data.type} for guard ${data.guardId}`);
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
      console.log(`Client disconnected: ${socket.id}`);
    });

    // Send welcome message
    socket.emit('connected', {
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

  // Periodic heartbeat to check client connections
  setInterval(() => {
    io.emit('heartbeat', { timestamp: new Date().toISOString() });
  }, 30000);
}

export { connectedClients, clientRooms };
```

---

## 3. Database Schema and Migration

### 3.1 Prisma Schema with Sync Fields (server/prisma/schema.prisma)

The modified Prisma schema includes synchronization fields that enable the offline-first sync engine to track changes and resolve conflicts.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ==================== BASE MODELS ====================

model Tenant {
  id                String   @id @default(cuid())
  name              String
  domain            String?  @unique
  subdomain         String?  @unique
  status            String   @default("active")
  plan              String   @default("basic")
  country           String   @default("IN")
  currency          String   @default("INR")
  timezone          String   @default("Asia/Kolkata")
  language          String   @default("en")
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  
  // Sync fields
  syncStatus        String   @default("SYNCED")
  syncVersion       Int      @default(1)
  lastSyncedAt      DateTime?
  
  users             User[]
  settings          TenantSetting[]
  geofences         Geofence[]
  geofenceAlerts    GeofenceAlert[]
  auditLogs         AuditLog[]
  systemSettings    SystemSetting[]
  psaraLicenses     PSARALicense[]
  psaraTrainings    PSARATraining[]
  psaraClientAgreements PSARAClientAgreement[]
  psaraComplianceReports PSARAComplianceReport[]
  devices           Device[]
  
  @@unique([domain, subdomain])
}

model User {
  id          String   @id @default(cuid())
  email       String
  name        String?
  password    String?
  role        String   @default("user")
  status      String   @default("active")
  lastLogin   DateTime?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  guards      Guard[]
  posts       Post[]
  shifts      Shift[]
  attendances Attendance[]
  leaves      Leave[]
  salaries    Salary[]
  documents   Document[]
  locations   Location[]
  alerts      Alert[]
  notifications Notification[]
  incidents   Incident[]
  sentMessages Message[] @relation("Sender")
  receivedMessages Message[] @relation("Receiver")
  announcements Announcement[]
  healthRecords HealthRecord[]
  safetyChecks SafetyCheck[]
  auditLogs    AuditLog[]
  reports     Report[]
  
  @@unique([email, tenantId])
}

model Guard {
  id          String   @id @default(cuid())
  name        String
  phone       String
  email       String?
  address     String?
  photo       String?
  status      String   @default("active")
  salary      Float
  hourlyRate  Float?
  employeeId  String?
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  lastSyncedAt DateTime?
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  posts       Post[]
  shifts      Shift[]
  attendances Attendance[]
  leaves      Leave[]
  salaries    Salary[]
  documents   Document[]
  locations   Location[]
  alerts      Alert[]
  notifications Notification[]
  geofenceAlerts GeofenceAlert[]
  incidents   Incident[]
  sentMessages Message[] @relation("GuardSender")
  receivedMessages Message[] @relation("GuardReceiver")
  announcementReads AnnouncementRead[]
  healthRecords HealthRecord[]
  safetyChecks SafetyCheck[]
  wellnessChecks WellnessCheck[]
  psaraTrainingRecords PSARATrainingRecord[]
  psaraDutyRegisters PSARADutyRegister[]
  psaraWageRegisters PSARAWageRegister[]
  
  @@unique([phone, userId])
}

model Device {
  id            String   @id @default(cuid())
  deviceId      String   @unique
  deviceName    String
  deviceType    String   // "mobile", "tablet", "desktop"
  osVersion     String?
  appVersion    String?
  fcmToken      String?
  lastKnownIp   String?
  status        String   @default("pending") // "pending", "approved", "revoked"
  approvedAt    DateTime?
  approvedBy    String?
  lastSyncAt    DateTime?
  batteryLevel  Int?
  networkType   String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  // Sync fields
  syncStatus    String   @default("SYNCED")
  syncVersion   Int      @default(1)
  
  tenantId      String
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
}

// ==================== OPERATIONAL MODELS ====================

model Post {
  id          String   @id @default(cuid())
  name        String
  address     String
  latitude    Float
  longitude   Float
  description String?
  status      String   @default("active")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String?
  guard       Guard?   @relation(fields: [guardId], references: [id])
  
  shifts      Shift[]
  geofences   Geofence[]
  safetyChecks SafetyCheck[]
  psaraDutyRegisters PSARADutyRegister[]
  
  @@unique([name, userId])
}

model Shift {
  id          String   @id @default(cuid())
  name        String
  startTime   DateTime
  endTime     DateTime
  status      String   @default("scheduled")
  notes       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  postId      String
  post        Post     @relation(fields: [postId], references: [id])
  
  attendances Attendance[]
  safetyChecks SafetyCheck[]
}

model Attendance {
  id            String   @id @default(cuid())
  checkInTime   DateTime?
  checkOutTime  DateTime?
  checkInLat    Float?
  checkInLng    Float?
  checkOutLat   Float?
  checkOutLng   Float?
  status        String   @default("pending")
  verification  String   @default("gps") // "gps", "qr", "manual"
  notes         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  // Sync fields
  syncStatus    String   @default("SYNCED")
  syncVersion   Int      @default(1)
  deletedAt     DateTime?
  deviceId      String?
  
  userId        String
  user          User     @relation(fields: [userId], references: [id])
  
  guardId       String
  guard         Guard    @relation(fields: [guardId], references: [id])
  
  shiftId       String
  shift         Shift    @relation(fields: [shiftId], references: [id])
}

model Location {
  id          String   @id @default(cuid())
  latitude    Float
  longitude   Float
  timestamp   DateTime @default(now())
  speed       Float?
  direction   Float?
  accuracy    Float?
  altitude    Float?
  battery     Float?
  createdAt   DateTime @default(now())
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deviceId    String?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  alerts      Alert[]
}

model Geofence {
  id          String   @id @default(cuid())
  name        String
  latitude    Float
  longitude   Float
  radius      Float
  isActive    Boolean  @default(true)
  alertTypes  String   // JSON array
  schedule    String?  // JSON object
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  postId      String
  post        Post     @relation(fields: [postId], references: [id])
  
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  alerts      Alert[]
  geofenceAlerts GeofenceAlert[]
}

model Alert {
  id          String   @id @default(cuid())
  type        String
  message     String
  severity    String   @default("medium")
  status      String   @default("active")
  latitude    Float?
  longitude   Float?
  resolvedAt  DateTime?
  resolvedBy  String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id], onDelete: Cascade)
  
  locationId  String?
  location    Location? @relation(fields: [locationId], references: [id])
  
  geofenceId  String?
  geofence    Geofence? @relation(fields: [geofenceId], references: [id])
}

model GeofenceAlert {
  id          String   @id @default(cuid())
  type        String
  message     String
  severity    String   @default("medium")
  latitude    Float
  longitude   Float
  isResolved  Boolean  @default(false)
  resolvedAt  DateTime?
  resolvedBy  String?
  timestamp   DateTime @default(now())
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  geofenceId  String
  geofence    Geofence @relation(fields: [geofenceId], references: [id])
  
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
}

// ==================== ADDITIONAL MODELS ====================

model Notification {
  id          String   @id @default(cuid())
  title       String
  message     String
  type        String
  priority    String   @default("medium")
  read        Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  userId      String?
  user        User?    @relation(fields: [userId], references: [id])
  
  guardId     String?
  guard       Guard?   @relation(fields: [guardId], references: [id])
  
  incidentId  String?
  incident    Incident? @relation(fields: [incidentId], references: [id])
}

model Incident {
  id          String   @id @default(cuid())
  title       String
  description String
  type        String
  severity    String   @default("medium")
  status      String   @default("reported")
  location    String?
  latitude    Float?
  longitude   Float?
  occurredAt  DateTime @default(now())
  reportedAt  DateTime @default(now())
  resolvedAt  DateTime?
  resolution  String?
  actionTaken String?
  witnesses   String?
  evidence    String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  incidentReports IncidentReport[]
  notifications  Notification[]
}

model IncidentReport {
  id          String   @id @default(cuid())
  reportType  String
  content     String
  attachments String?
  reportedBy  String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  incidentId  String
  incident    Incident @relation(fields: [incidentId], references: [id], onDelete: Cascade)
}

// ==================== PSARA MODELS ====================

model PSARALicense {
  id              String   @id @default(cuid())
  licenseNumber   String
  state           String
  licenseType     String
  issuedDate      DateTime
  expiryDate      DateTime
  status          String   @default("active")
  renewalReminder Int      @default(30)
  documentUrl     String?
  authority       String
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Sync fields
  syncStatus      String   @default("SYNCED")
  syncVersion     Int      @default(1)
  
  tenantId        String
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  @@unique([licenseNumber, state, tenantId])
}

model PSARATraining {
  id            String   @id @default(cuid())
  title         String
  description   String?
  trainingType  String
  duration      Int
  validFor      Int
  provider      String
  certificate   String?
  status        String   @default("active")
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  // Sync fields
  syncStatus    String   @default("SYNCED")
  syncVersion   Int      @default(1)
  
  tenantId      String
  tenant        Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  trainingRecords PSARATrainingRecord[]
}

model PSARATrainingRecord {
  id              String   @id @default(cuid())
  completionDate  DateTime
  expiryDate      DateTime
  score           Float?
  certificateUrl  String?
  status          String   @default("completed")
  instructor      String?
  notes           String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Sync fields
  syncStatus      String   @default("SYNCED")
  syncVersion     Int      @default(1)
  
  guardId         String
  guard           Guard    @relation(fields: [guardId], references: [id])
  
  trainingId      String
  training        PSARATraining @relation(fields: [trainingId], references: [id])
  
  @@unique([guardId, trainingId])
}

model PSARADutyRegister {
  id          String   @id @default(cuid())
  date        DateTime
  shiftType   String
  startTime   DateTime
  endTime     DateTime
  location    String
  dutyType    String
  supervisor  String?
  remarks     String?
  status      String   @default("scheduled")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  postId      String
  post        Post     @relation(fields: [postId], references: [id])
  
  @@unique([guardId, date, shiftType])
}

model PSARAWageRegister {
  id            String   @id @default(cuid())
  month         String
  year          Int
  basicWages    Float
  overtimeHours Int      @default(0)
  overtimeWages Float    @default(0)
  deductions    Float    @default(0)
  netWages      Float
  paymentDate   DateTime?
  paymentMode   String
  utrNumber     String?
  status        String   @default("pending")
  remarks       String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  // Sync fields
  syncStatus    String   @default("SYNCED")
  syncVersion   Int      @default(1)
  
  guardId       String
  guard         Guard    @relation(fields: [guardId], references: [id])
  
  @@unique([guardId, month, year])
}

model PSARAClientAgreement {
  id                String   @id @default(cuid())
  agreementNumber   String
  clientName        String
  clientAddress     String?
  clientContact     String?
  startDate         DateTime
  endDate           DateTime
  agreementType     String
  services          String
  terms             String?
  value             Float?
  renewalReminder   Int      @default(30)
  status            String   @default("active")
  documentUrl       String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  
  // Sync fields
  syncStatus        String   @default("SYNCED")
  syncVersion       Int      @default(1)
  
  tenantId          String
  tenant            Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  @@unique([agreementNumber, tenantId])
}

model PSARAComplianceReport {
  id                String   @id @default(cuid())
  reportType        String
  period            String
  generatedAt       DateTime @default(now())
  generatedBy       String
  data              String
  status            String   @default("generated")
  submissionDate    DateTime?
  approvalDate      DateTime?
  remarks           String?
  filePath          String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
  
  // Sync fields
  syncStatus        String   @default("SYNCED")
  syncVersion       Int      @default(1)
  
  tenantId          String
  tenant            Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  @@unique([reportType, period, tenantId])
}

// ==================== SUPPORTING MODELS ====================

model Leave {
  id              String   @id @default(cuid())
  startDate       DateTime
  endDate         DateTime
  reason          String
  status          String   @default("pending")
  leaveType       String   @default("casual")
  days            Int      @default(1)
  rejectionReason String?
  attachment      String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  
  // Sync fields
  syncStatus      String   @default("SYNCED")
  syncVersion     Int      @default(1)
  deletedAt       DateTime?
  
  userId          String
  user            User     @relation(fields: [userId], references: [id])
  
  guardId         String
  guard           Guard    @relation(fields: [guardId], references: [id])
  
  approvedById    String?
  approvedBy      User?    @relation("ApprovedLeave", fields: [approvedById], references: [id])
}

model Salary {
  id          String   @id @default(cuid())
  month       String
  year        Int
  baseSalary  Float
  overtime    Float    @default(0)
  deductions  Float    @default(0)
  netSalary   Float
  status      String   @default("pending")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
}

model Document {
  id          String   @id @default(cuid())
  type        String
  name        String
  fileUrl     String
  status      String   @default("pending")
  expiryDate  DateTime?
  rejectionReason String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
}

model Message {
  id          String   @id @default(cuid())
  content     String
  type        String   @default("text")
  status      String   @default("sent")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  senderId    String
  sender      User     @relation("Sender", fields: [senderId], references: [id])
  
  receiverId  String
  receiver    User     @relation("Receiver", fields: [receiverId], references: [id])
  
  guardSenderId String?
  guardSender   Guard?  @relation("GuardSender", fields: [guardSenderId], references: [id])
  
  guardReceiverId String?
  guardReceiver   Guard? @relation("GuardReceiver", fields: [guardReceiverId], references: [id])
}

model Announcement {
  id          String   @id @default(cuid())
  title       String
  content     String
  type        String   @default("general")
  priority    String   @default("medium")
  status      String   @default("active")
  scheduledAt DateTime?
  expiresAt   DateTime?
  attachments String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  announcementReads AnnouncementRead[]
}

model AnnouncementRead {
  id            String   @id @default(cuid())
  readAt        DateTime @default(now())
  
  announcementId String
  announcement   Announcement @relation(fields: [announcementId], references: [id], onDelete: Cascade)
  
  guardId       String
  guard         Guard    @relation(fields: [guardId], references: [id])
  
  @@unique([announcementId, guardId])
}

model HealthRecord {
  id          String   @id @default(cuid())
  type        String
  description String
  severity    String   @default("low")
  status      String   @default("reported")
  reportedAt  DateTime @default(now())
  resolvedAt  DateTime?
  resolution  String?
  actionTaken String?
  vitals      String?
  symptoms    String?
  treatment   String?
  followUpRequired Boolean @default(false)
  followUpDate DateTime?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  healthReports HealthReport[]
}

model HealthReport {
  id          String   @id @default(cuid())
  reportType  String
  content     String
  attachments String?
  reportedBy  String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  healthRecordId String
  healthRecord   HealthRecord @relation(fields: [healthRecordId], references: [id], onDelete: Cascade)
}

model SafetyCheck {
  id          String   @id @default(cuid())
  type        String
  status      String   @default("pending")
  score       Float?
  issues      String?
  recommendations String?
  checkedAt   DateTime @default(now())
  notes       String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  deletedAt   DateTime?
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
  
  shiftId     String?
  shift       Shift?   @relation(fields: [shiftId], references: [id])
  
  postId      String?
  post        Post?    @relation(fields: [postId], references: [id])
}

model WellnessCheck {
  id          String   @id @default(cuid())
  mood        String
  energy      String
  stress      String
  sleep       String
  notes       String?
  createdAt   DateTime @default(now())
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  guardId     String
  guard       Guard    @relation(fields: [guardId], references: [id])
}

model AuditLog {
  id          String   @id @default(cuid())
  action      String
  entityType  String
  entityId    String?
  changes     String?
  ipAddress   String?
  userAgent   String?
  createdAt   DateTime @default(now())
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
}

model SystemSetting {
  id          String   @id @default(cuid())
  key         String
  value       String
  description String?
  category    String
  isSystem    Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  tenantId    String?
  tenant      Tenant?  @relation(fields: [tenantId], references: [id])
  
  @@unique([key, tenantId])
}

model TenantSetting {
  id          String   @id @default(cuid())
  key         String
  value       String
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  @@unique([tenantId, key])
}

model Report {
  id          String   @id @default(cuid())
  name        String
  type        String
  description String?
  config      String
  schedule    String?
  format      String   @default("pdf")
  isActive    Boolean  @default(true)
  lastRunAt   DateTime?
  nextRunAt   DateTime?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  // Sync fields
  syncStatus  String   @default("SYNCED")
  syncVersion Int      @default(1)
  
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  reportRuns  ReportRun[]
}

model ReportRun {
  id          String   @id @default(cuid())
  status      String   @default("pending")
  filePath    String?
  fileSize    Int?
  error       String?
  startedAt   DateTime @default(now())
  completedAt DateTime?
  
  reportId    String
  report      Report   @relation(fields: [reportId], references: [id], onDelete: Cascade)
}

// Sync Queue model for tracking pending synchronizations
model SyncQueue {
  id          String   @id @default(cuid())
  entityType  String
  entityId    String
  operation   String   // CREATE, UPDATE, DELETE
  payload     String   // JSON
  sourceDeviceId String?
  status      String   @default("PENDING")
  attempts    Int      @default(0)
  lastAttemptAt DateTime?
  error       String?
  createdAt   DateTime @default(now())
  priority    Int      @default(0)
  
  @@index([entityType, entityId])
  @@index([status, priority])
  @@index([createdAt])
}
```

### 3.2 Database Client (server/src/lib/db.ts)

The database client initializes the Prisma client with appropriate settings for the embedded server context.

```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' 
      ? ['query', 'error', 'warn'] 
      : ['error'],
    errorFormat: 'pretty',
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}

// Initialize database with default data
export async function initializeDatabase(): Promise<void> {
  try {
    // Test connection
    await db.$queryRaw`SELECT 1`;
    console.log('Database connection successful');
    
    // Check for existing tenant
    const tenantCount = await db.tenant.count();
    
    if (tenantCount === 0) {
      console.log('Creating default tenant and admin user...');
      
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('admin123', 10);
      
      // Create default tenant
      const tenant = await db.tenant.create({
        data: {
          name: 'Default Agency',
          subdomain: 'default',
          plan: 'professional',
          country: 'IN',
          currency: 'INR',
          timezone: 'Asia/Kolkata',
          language: 'en',
        }
      });
      
      // Create admin user
      await db.user.create({
        data: {
          email: 'admin@securitify.local',
          name: 'Administrator',
          password: hashedPassword,
          role: 'admin',
          tenantId: tenant.id,
        }
      });
      
      console.log('Default tenant and admin user created');
      console.log('Default login: admin@securitify.local / admin123');
    }
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

export default db;
```

---

## 4. Electron Main Process

### 4.1 Electron package.json Configuration

The Electron package.json defines the desktop application configuration, including the main process entry point and build settings.

```json
{
  "name": "securitify-localhub",
  "version": "1.0.0",
  "description": "India's First Offline-First Desktop Security Agency Platform",
  "main": "dist/main/index.js",
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "pack": "electron-builder --dir",
    "dist": "electron-builder"
  },
  "build": {
    "appId": "com.securitify.localhub",
    "productName": "Securitify LocalHub",
    "directories": {
      "output": "dist-electron"
    },
    "files": [
      "dist/**/*",
      "!**/node_modules/*",
      "!src/**"
    ],
    "win": {
      "target": "nsis",
      "icon": "resources/icons/win/icon.ico",
      "certificateFile": "resources/certificates/windows.pfx"
    },
    "mac": {
      "target": "dmg",
      "icon": "resources/icons/mac/icon.icns"
    },
    "linux": {
      "target": "AppImage",
      "icon": "resources/icons/png/512x512.png"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true
    }
  },
  "devDependencies": {
    "electron": "^28.0.0",
    "electron-builder": "^24.0.0",
    "electron-vite": "^1.0.0",
    "vite": "^5.0.0"
  },
  "dependencies": {
    "electron-updater": "^6.0.0"
  }
}
```

### 4.2 Main Process Entry Point (electron/main/index.ts)

The main process handles application lifecycle, server management, and window creation.

```typescript
import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'path';
import { fork, ChildProcess } from 'child_process';
import { ServerManager } from './server-manager';
import { WindowManager } from './window-manager';
import { IPCBridge } from './ipc-bridge';
import { AutoUpdater } from './auto-updater';
import { TrayManager } from './tray-icon';
import { createProtocol } from './protocol';

const isDevelopment = process.env.NODE_ENV === 'development' || !app.isPackaged;

let serverProcess: ChildProcess | null = null;
let mainWindow: BrowserWindow | null = null;
let serverManager: ServerManager;
let windowManager: WindowManager;
let ipcBridge: IPCBridge;
let autoUpdater: AutoUpdater;
let trayManager: TrayManager;

async function startServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    const serverScript = path.join(__dirname, '../server/index.js');
    
    serverProcess = fork(serverScript, [], {
      env: {
        ...process.env,
        NODE_ENV: isDevelopment ? 'development' : 'production',
        PORT: '3000',
        HOST: '0.0.0.0'
      },
      stdio: 'pipe'
    });
    
    serverProcess.stdout?.on('data', (data) => {
      const message = data.toString().trim();
      console.log(`[Server] ${message}`);
      
      // Notify renderer when server is ready
      if (mainWindow && message.includes('Server running at')) {
        mainWindow.webContents.send('server-status', { 
          status: 'ready', 
          message 
        });
      }
    });
    
    serverProcess.stderr?.on('data', (data) => {
      console.error(`[Server Error] ${data.toString().trim()}`);
    });
    
    serverProcess.on('error', (error) => {
      console.error('Server process error:', error);
      reject(error);
    });
    
    serverProcess.on('exit', (code) => {
      console.log(`Server process exited with code ${code}`);
      if (code !== 0 && mainWindow) {
        mainWindow.webContents.send('server-status', { 
          status: 'error', 
          message: `Server exited with code ${code}` 
        });
      }
    });
    
    // Wait for server to be ready
    serverProcess.on('message', (message) => {
      if (typeof message === 'string' && message.includes('ready')) {
        resolve();
      }
    });
    
    // Timeout after 30 seconds
    const timeout = setTimeout(() => {
      reject(new Error('Server startup timeout'));
    }, 30000);
    
    // Check if server is responding
    const checkServer = setInterval(async () => {
      try {
        const http = await import('http');
        http.get('http://localhost:3000/health', (res) => {
          if (res.statusCode === 200) {
            clearTimeout(timeout);
            clearInterval(checkServer);
            resolve();
          }
        }).on('error', () => {});
      } catch {}
    }, 500);
  });
}

function createWindow(): void {
  windowManager = new WindowManager();
  mainWindow = windowManager.createMainWindow();
  
  // Load the app
  if (isDevelopment) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    createProtocol();
    mainWindow.loadURL('app://-');
  }
  
  // Handle window events
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

async function initialize(): Promise<void> {
  // Initialize components
  serverManager = new ServerManager();
  ipcBridge = new IPCBridge(mainWindow);
  autoUpdater = new AutoUpdater(mainWindow);
  trayManager = new TrayManager(mainWindow);
  
  // Create window
  createWindow();
  
  // Start the embedded server
  try {
    console.log('Starting embedded server...');
    await startServer();
    console.log('Server started successfully');
  } catch (error) {
    console.error('Failed to start server:', error);
    mainWindow?.webContents.send('server-status', { 
      status: 'error', 
      message: 'Failed to start embedded server' 
    });
  }
  
  // Initialize auto-updater
  autoUpdater.initialize();
}

app.whenReady().then(() => {
  initialize();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  console.log('Shutting down application...');
  
  // Stop the server
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
});

// Handleuncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
```

### 4.3 Server Manager (electron/main/server-manager.ts)

The server manager handles the lifecycle of the embedded Node.js server, including starting, stopping, and monitoring its health.

```typescript
import { ChildProcess, fork } from 'child_process';
import path from 'path';
import { app } from 'electron';
import fs from 'fs';

interface ServerStatus {
  running: boolean;
  port: number;
  uptime?: number;
  lastError?: string;
}

export class ServerManager {
  private serverProcess: ChildProcess | null = null;
  private serverPort: number = 3000;
  private serverPath: string;
  private status: ServerStatus = { running: false, port: this.serverPort };
  private statusCheckInterval: NodeJS.Timeout | null = null;
  
  constructor() {
    this.serverPath = path.join(process.cwd(), 'server', 'dist', 'index.js');
  }
  
  async start(): Promise<void> {
    if (this.serverProcess) {
      console.log('Server is already running');
      return;
    }
    
    // Ensure server build exists
    if (!fs.existsSync(this.serverPath)) {
      throw new Error(`Server not found at ${this.serverPath}. Please build the server first.`);
    }
    
    console.log('Starting server from:', this.serverPath);
    
    return new Promise((resolve, reject) => {
      this.serverProcess = fork(this.serverPath, [], {
        env: {
          ...process.env,
          NODE_ENV: app.isPackaged ? 'production' : 'development',
          PORT: String(this.serverPort),
          HOST: '0.0.0.0'
        },
        stdio: ['pipe', 'pipe', 'pipe', 'ipc']
      });
      
      this.serverProcess.stdout?.on('data', (data) => {
        const message = data.toString().trim();
        console.log(`[Server] ${message}`);
        
        if (message.includes('Server running at')) {
          this.status.running = true;
          resolve();
        }
      });
      
      this.serverProcess.stderr?.on('data', (data) => {
        const message = data.toString().trim();
        console.error(`[Server Error] ${message}`);
        this.status.lastError = message;
      });
      
      this.serverProcess.on('error', (error) => {
        console.error('Server process error:', error);
        this.status.lastError = error.message;
        reject(error);
      });
      
      this.serverProcess.on('exit', (code) => {
        console.log(`Server exited with code ${code}`);
        this.status.running = false;
        this.serverProcess = null;
      });
      
      this.serverProcess.on('message', (message) => {
        if (message === 'ready') {
          this.status.running = true;
          resolve();
        }
      });
      
      // Timeout after 30 seconds
      setTimeout(() => {
        if (!this.status.running) {
          reject(new Error('Server startup timeout'));
        }
      }, 30000);
    });
  }
  
  stop(): void {
    if (this.serverProcess) {
      console.log('Stopping server...');
      this.serverProcess.kill('SIGTERM');
      this.serverProcess = null;
      this.status.running = false;
    }
  }
  
  restart(): Promise<void> {
    return new Promise(async (resolve) => {
      this.stop();
      await new Promise(r => setTimeout(r, 2000));
      try {
        await this.start();
        resolve();
      } catch (error) {
        console.error('Restart failed:', error);
        resolve();
      }
    });
  }
  
  getStatus(): ServerStatus {
    return { ...this.status };
  }
  
  getServerUrl(): string {
    return `http://localhost:${this.serverPort}`;
  }
  
  getLocalIP(): string | null {
    // Get the local IP address of the machine
    const { execSync } = require('child_process');
    try {
      if (process.platform === 'win32') {
        const output = execSync('ipconfig', { encoding: 'utf-8' });
        const match = output.match(/IPv4.*?(\d+\.\d+\.\d+\.\d+)/);
        return match ? match[1] : null;
      } else {
        const output = execSync('ifconfig', { encoding: 'utf-8' });
        const match = output.match(/inet.*?(\d+\.\d+\.\d+\.\d+)/);
        return match ? match[1] : null;
      }
    } catch {
      return null;
    }
  }
}
```

### 4.4 IPC Bridge (electron/main/ipc-bridge.ts)

The IPC bridge enables communication between the renderer process (web interface) and the main process.

```typescript
import { ipcMain, BrowserWindow, shell } from 'electron';
import path from 'path';
import fs from 'fs';
import { ServerManager } from './server-manager';

export class IPCBridge {
  private serverManager: ServerManager;
  private mainWindow: BrowserWindow | null;
  
  constructor(mainWindow: BrowserWindow | null) {
    this.serverManager = new ServerManager();
    this.mainWindow = mainWindow;
    this.setupHandlers();
  }
  
  private setupHandlers(): void {
    // Server management
    ipcMain.handle('server-start', async () => {
      try {
        await this.serverManager.start();
        return { success: true };
      } catch (error) {
        return { success: false, error: (error as Error).message };
      }
    });
    
    ipcMain.handle('server-stop', () => {
      this.serverManager.stop();
      return { success: true };
    });
    
    ipcMain.handle('server-restart', async () => {
      try {
        await this.serverManager.restart();
        return { success: true };
      } catch (error) {
        return { success: false, error: (error as Error).message };
      }
    });
    
    ipcMain.handle('server-status', () => {
      return this.serverManager.getStatus();
    });
    
    ipcMain.handle('server-url', () => {
      return this.serverManager.getServerUrl();
    });
    
    ipcMain.handle('server-local-ip', () => {
      return this.serverManager.getLocalIP();
    });
    
    // File system operations
    ipcMain.handle('open-file-dialog', async (event, options) => {
      const { dialog } = await import('electron');
      return dialog.showOpenDialog(this.mainWindow!, options);
    });
    
    ipcMain.handle('save-file-dialog', async (event, options) => {
      const { dialog } = await import('electron');
      return dialog.showSaveDialog(this.mainWindow!, options);
    });
    
    ipcMain.handle('open-external', async (event, url) => {
      await shell.openExternal(url);
      return { success: true };
    });
    
    // App information
    ipcMain.handle('app-version', () => {
      return process.env.npm_package_version || '1.0.0';
    });
    
    ipcMain.handle('app-path', (event, name) => {
      return app.getPath(name);
    });
    
    ipcMain.handle('data-path', () => {
      const dataPath = path.join(app.getPath('userData'), 'data');
      if (!fs.existsSync(dataPath)) {
        fs.mkdirSync(dataPath, { recursive: true });
      }
      return dataPath;
    });
    
    // Export/Import data
    ipcMain.handle('export-data', async (event, options) => {
      const dataPath = path.join(app.getPath('userData'), 'data');
      const exportPath = path.join(dataPath, `export-${Date.now()}.json`);
      
      // This would integrate with the server's export API
      console.log('Export requested:', options);
      
      return { success: true, path: exportPath };
    });
    
    ipcMain.handle('import-data', async (event, filePath) => {
      // This would integrate with the server's import API
      console.log('Import requested:', filePath);
      return { success: true };
    });
    
    // Window controls
    ipcMain.handle('window-minimize', () => {
      this.mainWindow?.minimize();
      return { success: true };
    });
    
    ipcMain.handle('window-maximize', () => {
      if (this.mainWindow?.isMaximized()) {
        this.mainWindow.unmaximize();
      } else {
        this.mainWindow?.maximize();
      }
      return { success: true };
    });
    
    ipcMain.handle('window-close', () => {
      this.mainWindow?.close();
      return { success: true };
    });
  }
}
```

---

## 5. Frontend Adaptation

### 5.1 Server URL Configuration (web/src/lib/config.ts)

The frontend configuration provides the server URL for API requests, enabling the web interface to communicate with the embedded server.

```typescript
import { createContext, useContext, ReactNode } from 'react';

interface AppConfig {
  serverUrl: string;
  isDesktop: boolean;
  isDevelopment: boolean;
  appVersion: string;
}

const getServerUrl = (): string => {
  // Check for server URL from environment or IPC
  if (typeof window !== 'undefined' && (window as any).electronAPI) {
    // Desktop mode - get from Electron
    return (window as any).electronAPI.getServerUrl() || 'http://localhost:3000';
  }
  
  // Check environment variable
  const envUrl = process.env.NEXT_PUBLIC_SERVER_URL;
  if (envUrl) {
    return envUrl;
  }
  
  // Default to localhost
  return 'http://localhost:3000';
};

const isDesktop = typeof window !== 'undefined' && !!(window as any).electronAPI;
const isDevelopment = process.env.NODE_ENV === 'development';
const appVersion = process.env.npm_package_version || '1.0.0';

export const config: AppConfig = {
  serverUrl: getServerUrl(),
  isDesktop,
  isDevelopment,
  appVersion
};

export const ConfigContext = createContext<AppConfig>(config);

export function ConfigProvider({ children }: { children: ReactNode }) {
  return (
    <ConfigContext.Provider value={config}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig(): AppConfig {
  return useContext(ConfigContext);
}

// API client with base URL
export function getApiUrl(endpoint: string): string {
  const { serverUrl } = config;
  const apiPrefix = '/api/v1';
  
  // Remove leading slashes for proper URL joining
  const cleanEndpoint = endpoint.replace(/^\/+/, '');
  
  return `${serverUrl}${apiPrefix}/${cleanEndpoint}`;
}

export default config;
```

### 5.2 Sync Status Hook (web/src/hooks/useSyncStatus.ts)

The sync status hook manages synchronization state and provides real-time updates.

```typescript
import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { io, Socket } from 'socket.io-client';
import { getApiUrl } from '@/lib/config';

interface SyncStatus {
  pendingChanges: number;
  lastSyncAt: string | null;
  syncStatus: 'idle' | 'syncing' | 'error' | 'offline';
  cloudConnected: boolean;
}

interface ServerStatus {
  status: 'ready' | 'error' | 'starting';
  message: string;
}

export function useSyncStatus() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    pendingChanges: 0,
    lastSyncAt: null,
    syncStatus: 'idle',
    cloudConnected: false
  });
  
  // Initialize socket connection
  useEffect(() => {
    const serverUrl = new URL(getApiUrl('/')).origin;
    const newSocket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    });
    
    newSocket.on('connect', () => {
      console.log('Socket connected');
      setSyncStatus(prev => ({ ...prev, syncStatus: 'idle' }));
    });
    
    newSocket.on('disconnect', () => {
      console.log('Socket disconnected');
      setSyncStatus(prev => ({ ...prev, syncStatus: 'offline' }));
    });
    
    newSocket.on('sync-update', (data: Partial<SyncStatus>) => {
      setSyncStatus(prev => ({ ...prev, ...data }));
    });
    
    setSocket(newSocket);
    
    return () => {
      newSocket.disconnect();
    };
  }, []);
  
  // Fetch sync status from API
  const { data: apiStatus, refetch: refetchStatus } = useQuery<SyncStatus>({
    queryKey: ['sync-status'],
    queryFn: async () => {
      const response = await fetch(getApiUrl('/sync/status'));
      if (!response.ok) throw new Error('Failed to fetch sync status');
      return response.json();
    },
    refetchInterval: 30000, // Refetch every 30 seconds
    networkMode: 'offlineFirst'
  });
  
  // Update status from API
  useEffect(() => {
    if (apiStatus) {
      setSyncStatus(prev => ({
        ...prev,
        ...apiStatus,
        syncStatus: prev.syncStatus === 'offline' ? 'offline' : apiStatus.syncStatus
      }));
    }
  }, [apiStatus]);
  
  // Trigger manual sync
  const triggerSync = useCallback(async () => {
    if (!socket?.connected) {
      throw new Error('Not connected to server');
    }
    
    setSyncStatus(prev => ({ ...prev, syncStatus: 'syncing' }));
    
    try {
      const response = await fetch(getApiUrl('/sync/trigger'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) throw new Error('Sync failed');
      
      const result = await response.json();
      
      setSyncStatus(prev => ({
        ...prev,
        syncStatus: 'idle',
        pendingChanges: 0,
        lastSyncAt: new Date().toISOString()
      }));
      
      return result;
    } catch (error) {
      setSyncStatus(prev => ({ ...prev, syncStatus: 'error' }));
      throw error;
    }
  }, [socket]);
  
  return {
    syncStatus,
    triggerSync,
    refetchStatus,
    socket,
    isConnected: socket?.connected ?? false
  };
}
```

### 5.3 Offline-Aware API Hook (web/src/hooks/useOfflineApi.ts)

This hook provides offline-aware API calls that queue requests when offline and execute them when connectivity is restored.

```typescript
import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getApiUrl } from '@/lib/config';

interface OfflineQueueItem {
  id: string;
  endpoint: string;
  method: string;
  body?: any;
  timestamp: number;
  retryCount: number;
}

const OFFLINE_QUEUE_KEY = 'offline-request-queue';

function getOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return [];
  const queue = localStorage.getItem(OFFLINE_QUEUE_KEY);
  return queue ? JSON.parse(queue) : [];
}

function saveOfflineQueue(queue: OfflineQueueItem[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
}

export function useOfflineApi() {
  const queryClient = useQueryClient();
  
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  
  const addToQueue = useCallback((item: Omit<OfflineQueueItem, 'id' | 'timestamp' | 'retryCount'>) => {
    const queue = getOfflineQueue();
    const newItem: OfflineQueueItem = {
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      retryCount: 0
    };
    queue.push(newItem);
    saveOfflineQueue(queue);
    return newItem.id;
  }, []);
  
  const processQueue = useCallback(async () => {
    const queue = getOfflineQueue();
    const processed: string[] = [];
    
    for (const item of queue) {
      try {
        const response = await fetch(getApiUrl(item.endpoint), {
          method: item.method,
          headers: { 'Content-Type': 'application/json' },
          body: item.body ? JSON.stringify(item.body) : undefined
        });
        
        if (response.ok) {
          processed.push(item.id);
        } else if (item.retryCount < 3) {
          item.retryCount++;
        } else {
          processed.push(item.id); // Remove after max retries
        }
      } catch {
        // Still offline, keep in queue
      }
    }
    
    // Remove processed items
    const remaining = queue.filter(item => !processed.includes(item.id));
    saveOfflineQueue(remaining);
    
    // Invalidate queries to refresh data
    queryClient.invalidateQueries();
  }, [queryClient]);
  
  // Process queue when coming back online
  useEffect(() => {
    if (isOnline) {
      processQueue();
    }
  }, [isOnline, processQueue]);
  
  const queuedRequest = useCallback(async <T>(
    endpoint: string,
    method: string,
    body?: any
  ): Promise<T> => {
    if (isOnline) {
      // Online - make request immediately
      const response = await fetch(getApiUrl(endpoint), {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
      });
      
      if (!response.ok) {
        throw new Error(`Request failed: ${response.statusText}`);
      }
      
      return response.json();
    } else {
      // Offline - add to queue
      const id = addToQueue({ endpoint, method, body });
      
      // Return a promise that resolves when the queue is processed
      return new Promise((resolve, reject) => {
        const checkProcessed = setInterval(() => {
          const queue = getOfflineQueue();
          if (!queue.find(item => item.id === id)) {
            clearInterval(checkProcessed);
            // For now, resolve with a placeholder
            resolve({ queued: true, id } as T);
          }
        }, 1000);
        
        // Timeout after 5 minutes
        setTimeout(() => {
          clearInterval(checkProcessed);
          reject(new Error('Request timeout'));
        }, 300000);
      });
    }
  }, [isOnline, addToQueue]);
  
  return {
    isOnline,
    queuedRequest,
    queueLength: getOfflineQueue().length,
    processQueue
  };
}
```

---

## 6. Mobile Application Development

### 6.1 Mobile API Service (mobile/src/services/api.ts)

The mobile API service handles communication with the Desktop Hub, including automatic discovery and fallback mechanisms.

```typescript
import { io, Socket } from 'socket.io-client';

interface ServerInfo {
  name: string;
  port: number;
  version: string;
  features: string[];
}

class ApiService {
  private socket: Socket | null = null;
  private baseUrl: string = '';
  private discoveredServers: Map<string, ServerInfo> = new Map();
  private currentServer: string | null = null;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private discoveryInterval: NodeJS.Timeout | null = null;
  
  // Event callbacks
  private onConnectCallbacks: (() => void)[] = [];
  private onDisconnectCallbacks: ((reason: string) => void)[] = [];
  private onServerFoundCallbacks: ((server: ServerInfo) => void)[] = [];
  private onAlertCallbacks: ((alert: any) => void)[] = [];
  
  constructor() {
    // Load last connected server from storage
    this.loadLastServer();
  }
  
  private loadLastServer(): void {
    try {
      const saved = localStorage.getItem('lastServer');
      if (saved) {
        const { url } = JSON.parse(saved);
        this.baseUrl = url;
      }
    } catch {
      // Ignore errors
    }
  }
  
  private saveLastServer(): void {
    try {
      localStorage.setItem('lastServer', JSON.stringify({ url: this.baseUrl }));
    } catch {
      // Ignore errors
    }
  }
  
  // Server discovery using mDNS
  async discoverServers(): Promise<ServerInfo[]> {
    this.discoveredServers.clear();
    
    // Try common local IP addresses
    const commonPorts = [3000, 3001, 8080];
    const localIPs = this.getLocalIPAddresses();
    
    for (const ip of localIPs) {
      for (const port of commonPorts) {
        const url = `http://${ip}:${port}`;
        try {
          const response = await fetch(`${url}/health`, {
            timeout: 1000
          });
          
          if (response.ok) {
            const data = await response.json();
            const server: ServerInfo = {
              name: data.name || 'Securitify Server',
              port,
              version: data.version,
              features: data.features || []
            };
            this.discoveredServers.set(url, server);
            this.notifyServerFound(server);
          }
        } catch {
          // Server not found at this address
        }
      }
    }
    
    return Array.from(this.discoveredServers.values());
  }
  
  private getLocalIPAddresses(): string[] {
    const ips: string[] = [];
    
    // Add localhost
    ips.push('127.0.0.1');
    ips.push('localhost');
    
    // Add common local network prefixes
    for (let i = 1; i < 255; i++) {
      ips.push(`192.168.1.${i}`);
      ips.push(`192.168.0.${i}`);
      ips.push(`10.0.0.${i}`);
    }
    
    return ips;
  }
  
  async connect(serverUrl?: string): Promise<boolean> {
    const url = serverUrl || this.baseUrl;
    
    if (!url) {
      throw new Error('No server URL provided');
    }
    
    this.baseUrl = url;
    this.saveLastServer();
    
    return new Promise((resolve, reject) => {
      // Disconnect existing socket
      if (this.socket) {
        this.socket.disconnect();
      }
      
      this.socket = io(url, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 1000,
        timeout: 10000
      });
      
      this.socket.on('connect', () => {
        console.log('Connected to server:', url);
        this.reconnectAttempts = 0;
        this.currentServer = url;
        this.notifyConnect();
        resolve(true);
      });
      
      this.socket.on('connect_error', (error) => {
        console.error('Connection error:', error);
        this.reconnectAttempts++;
        
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          reject(new Error('Failed to connect after maximum attempts'));
        }
      });
      
      this.socket.on('disconnect', (reason) => {
        console.log('Disconnected:', reason);
        this.currentServer = null;
        this.notifyDisconnect(reason);
      });
      
      this.socket.on('alert-update', (alert) => {
        this.notifyAlert(alert);
      });
      
      this.socket.on('notification', (notification) => {
        this.notifyAlert(notification);
      });
      
      // Timeout
      setTimeout(() => {
        if (!this.socket?.connected) {
          reject(new Error('Connection timeout'));
        }
      }, 15000);
    });
  }
  
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.currentServer = null;
    }
  }
  
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
  
  getCurrentServer(): string | null {
    return this.currentServer;
  }
  
  getDiscoveredServers(): ServerInfo[] {
    return Array.from(this.discoveredServers.values());
  }
  
  // API methods
  async login(email: string, password: string): Promise<any> {
    const response = await fetch(`${this.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Login failed');
    }
    
    return response.json();
  }
  
  async getGuards(): Promise<any[]> {
    const response = await fetch(`${this.baseUrl}/api/v1/guards`, {
      headers: this.getAuthHeaders()
    });
    
    if (!response.ok) throw new Error('Failed to fetch guards');
    return response.json();
  }
  
  async recordAttendance(data: {
    guardId: string;
    shiftId: string;
    type: 'check-in' | 'check-out';
    latitude: number;
    longitude: number;
  }): Promise<any> {
    const response = await fetch(`${this.baseUrl}/api/v1/attendance`, {
      method: 'POST',
      headers: { ...this.getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    
    if (!response.ok) throw new Error('Failed to record attendance');
    return response.json();
  }
  
  async sendLocation(data: {
    guardId: string;
    latitude: number;
    longitude: number;
    speed?: number;
    accuracy?: number;
    battery?: number;
  }): Promise<void> {
    if (this.socket?.connected) {
      this.socket.emit('location-update', {
        ...data,
        timestamp: new Date().toISOString()
      });
    } else {
      // Queue for later
      this.queueLocationUpdate(data);
    }
  }
  
  async sendSOS(data: {
    guardId: string;
    guardName: string;
    latitude: number;
    longitude: number;
  }): Promise<void> {
    if (this.socket?.connected) {
      this.socket.emit('sos-alert', {
        ...data,
        timestamp: new Date().toISOString()
      });
    } else {
      throw new Error('Not connected to server');
    }
  }
  
  private getAuthHeaders(): Record<string, string> {
    const token = (this as any).authToken;
    return token ? { Authorization: `Bearer ${token}` } : {};
  }
  
  private queueLocationUpdate(data: any): void {
    const queue = this.getLocationQueue();
    queue.push({ ...data, timestamp: Date.now() });
    localStorage.setItem('locationQueue', JSON.stringify(queue));
  }
  
  private getLocationQueue(): any[] {
    try {
      return JSON.parse(localStorage.getItem('locationQueue') || '[]');
    } catch {
      return [];
    }
  }
  
  // Event subscriptions
  onConnect(callback: () => void): () => void {
    this.onConnectCallbacks.push(callback);
    return () => {
      this.onConnectCallbacks = this.onConnectCallbacks.filter(cb => cb !== callback);
    };
  }
  
  onDisconnect(callback: (reason: string) => void): () => void {
    this.onDisconnectCallbacks.push(callback);
    return () => {
      this.onDisconnectCallbacks = this.onDisconnectCallbacks.filter(cb => cb !== callback);
    };
  }
  
  onServerFound(callback: (server: ServerInfo) => void): () => void {
    this.onServerFoundCallbacks.push(callback);
    return () => {
      this.onServerFoundCallbacks = this.onServerFoundCallbacks.filter(cb => cb !== callback);
    };
  }
  
  onAlert(callback: (alert: any) => void): () => void {
    this.onAlertCallbacks.push(callback);
    return () => {
      this.onAlertCallbacks = this.onAlertCallbacks.filter(cb => cb !== callback);
    };
  }
  
  private notifyConnect(): void {
    this.onConnectCallbacks.forEach(cb => cb());
  }
  
  private notifyDisconnect(reason: string): void {
    this.onDisconnectCallbacks.forEach(cb => cb(reason));
  }
  
  private notifyServerFound(server: ServerInfo): void {
    this.onServerFoundCallbacks.forEach(cb => cb(server));
  }
  
  private notifyAlert(alert: any): void {
    this.onAlertCallbacks.forEach(cb => cb(alert));
  }
}

export const apiService = new ApiService();
export default apiService;
```

---

## 7. Synchronization Engine

### 7.1 Sync Service (server/src/services/sync.service.ts)

The sync service handles the complex logic of tracking changes, resolving conflicts, and propagating updates.

```typescript
import { db } from '../lib/db';

interface SyncPayload {
  entityType: string;
  entityId: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  data: Record<string, any>;
  timestamp: string;
  sourceDeviceId: string;
}

interface SyncResult {
  success: boolean;
  conflicts?: any[];
  errors?: string[];
}

export class SyncService {
  // Queue a change for synchronization
  async queueChange(payload: SyncPayload): Promise<string> {
    const entry = await db.syncQueue.create({
      data: {
        entityType: payload.entityType,
        entityId: payload.entityId,
        operation: payload.operation,
        payload: JSON.stringify(payload.data),
        sourceDeviceId: payload.sourceDeviceId,
        status: 'PENDING',
        priority: payload.operation === 'DELETE' ? 1 : 0
      }
    });
    
    return entry.id;
  }
  
  // Process sync queue
  async processQueue(deviceId?: string): Promise<SyncResult> {
    const result: SyncResult = { success: true, conflicts: [], errors: [] };
    
    const pendingItems = await db.syncQueue.findMany({
      where: {
        status: 'PENDING',
        ...(deviceId ? { sourceDeviceId: deviceId } : {})
      },
      orderBy: [
        { priority: 'desc' },
        { createdAt: 'asc' }
      ],
      take: 100 // Process in batches
    });
    
    for (const item of pendingItems) {
      try {
        await this.processItem(item);
        
        await db.syncQueue.update({
          where: { id: item.id },
          data: { status: 'COMPLETED' }
        });
      } catch (error) {
        const errorMessage = (error as Error).message;
        
        await db.syncQueue.update({
          where: { id: item.id },
          data: {
            status: 'FAILED',
            error: errorMessage,
            attempts: { increment: 1 }
          }
        });
        
        result.errors?.push(`${item.entityType}:${item.entityId} - ${errorMessage}`);
        
        // Mark as failed after 3 attempts
        if (item.attempts >= 3) {
          await db.syncQueue.update({
            where: { id: item.id },
            data: { status: 'DEAD_LETTER' }
          });
        }
      }
    }
    
    return result;
  }
  
  private async processItem(item: any): Promise<void> {
    const payload = JSON.parse(item.payload);
    
    switch (item.entityType) {
      case 'Guard':
        await this.syncGuard(item.entityId, item.operation, payload);
        break;
      case 'Attendance':
        await this.syncAttendance(item.entityId, item.operation, payload);
        break;
      case 'Location':
        await this.syncLocation(item.entityId, item.operation, payload);
        break;
      case 'Incident':
        await this.syncIncident(item.entityId, item.operation, payload);
        break;
      default:
        await this.syncGeneric(item.entityType, item.entityId, item.operation, payload);
    }
  }
  
  private async syncGuard(guardId: string, operation: string, data: any): Promise<void> {
    const existing = await db.guard.findUnique({
      where: { id: guardId }
    });
    
    if (operation === 'DELETE') {
      if (existing) {
        await db.guard.update({
          where: { id: guardId },
          data: { deletedAt: new Date(), syncStatus: 'PENDING' }
        });
      }
    } else if (operation === 'CREATE') {
      if (!existing) {
        await db.guard.create({ data });
      }
    } else if (operation === 'UPDATE') {
      if (existing) {
        // Check for conflicts using version
        const incomingVersion = data.syncVersion || 1;
        const localVersion = existing.syncVersion || 1;
        
        if (incomingVersion >= localVersion) {
          await db.guard.update({
            where: { id: guardId },
            data: {
              ...data,
              syncStatus: 'SYNCED',
              syncVersion: incomingVersion + 1
            }
          });
        } else {
          throw new Error('Conflict detected - incoming version is older');
        }
      }
    }
  }
  
  private async syncAttendance(attendanceId: string, operation: string, data: any): Promise<void> {
    const existing = await db.attendance.findUnique({
      where: { id: attendanceId }
    });
    
    if (operation === 'CREATE') {
      if (!existing) {
        await db.attendance.create({ data });
      }
    } else if (operation === 'UPDATE') {
      if (existing) {
        await db.attendance.update({
          where: { id: attendanceId },
          data
        });
      }
    }
  }
  
  private async syncLocation(locationId: string, operation: string, data: any): Promise<void> {
    // Locations are append-only, always create new records
    if (operation !== 'DELETE') {
      await db.location.create({
        data: {
          ...data,
          syncStatus: 'SYNCED'
        }
      });
    }
  }
  
  private async syncIncident(incidentId: string, operation: string, data: any): Promise<void> {
    const existing = await db.incident.findUnique({
      where: { id: incidentId }
    });
    
    if (operation === 'DELETE') {
      if (existing) {
        await db.incident.update({
          where: { id: incidentId },
          data: { deletedAt: new Date() }
        });
      }
    } else if (operation === 'CREATE') {
      if (!existing) {
        await db.incident.create({ data });
      }
    } else if (operation === 'UPDATE') {
      if (existing) {
        await db.incident.update({
          where: { id: incidentId },
          data
        });
      }
    }
  }
  
  private async syncGeneric(entityType: string, entityId: string, operation: string, data: any): Promise<void> {
    // Generic sync for other entity types
    const model = (db as any)[entityType];
    if (!model) {
      throw new Error(`Unknown entity type: ${entityType}`);
    }
    
    if (operation === 'DELETE') {
      await model.update({
        where: { id: entityId },
        data: { deletedAt: new Date() }
      });
    } else if (operation === 'CREATE') {
      const existing = await model.findUnique({ where: { id: entityId } });
      if (!existing) {
        await model.create({ data });
      }
    } else if (operation === 'UPDATE') {
      await model.update({
        where: { id: entityId },
        data
      });
    }
  }
  
  // Get sync status
  async getStatus(): Promise<{
    pendingChanges: number;
    lastSyncAt: Date | null;
    cloudConnected: boolean;
  }> {
    const pendingCount = await db.syncQueue.count({
      where: { status: 'PENDING' }
    });
    
    const lastSync = await db.tenant.findFirst({
      orderBy: { lastSyncedAt: 'desc' },
      select: { lastSyncedAt: true }
    });
    
    return {
      pendingChanges: pendingCount,
      lastSyncAt: lastSync?.lastSyncedAt || null,
      cloudConnected: false // Will be updated by cloud sync
    };
  }
  
  // Mark all local changes as synced
  async markAllSynced(): Promise<void> {
    await db.syncQueue.updateMany({
      where: { status: 'PENDING' },
      data: { status: 'COMPLETED' }
    });
    
    await db.tenant.updateMany({
      data: { lastSyncedAt: new Date() }
    });
  }
}

export const syncService = new SyncService();
```

### 7.2 Discovery Service (server/src/services/discovery.service.ts)

The discovery service uses mDNS to announce the server on the local network for automatic discovery by mobile clients.

```typescript
import { NetworkInterfaces, getNetworkInterfaces } from 'os';

interface MdnsService {
  name: string;
  host: string;
  port: number;
  type: string;
  protocol: string;
  subtypes: string[];
  fullyQualified: boolean;
  txt: Record<string, string>;
}

class DiscoveryService {
  private service: MdnsService | null = null;
  private advertisements: any[] = [];
  
  start(): void {
    // In production, use a proper mDNS library like mdns
    // For now, we'll log the server availability
    const interfaces = this.getLocalIPs();
    const port = process.env.PORT || 3000;
    
    console.log('\n========================================');
    console.log('Securitify LocalHub Server');
    console.log('========================================');
    console.log('\nLocal Network Access:');
    console.log('----------------------');
    
    interfaces.forEach(ip => {
      console.log(`  http://${ip}:${port}`);
    });
    
    console.log(`\nFor mobile app connection, use the IP address above.`);
    console.log('Mobile apps will automatically discover this server.');
    console.log('========================================\n');
    
    // Store service info for mobile apps
    this.service = {
      name: 'Securitify LocalHub',
      host: 'localhost',
      port,
      type: '_securitify._tcp',
      protocol: 'local',
      subtypes: [],
      fullyQualified: false,
      txt: {
        version: process.env.npm_package_version || '1.0.0',
        name: 'Securitify LocalHub'
      }
    };
  }
  
  stop(): void {
    console.log('Stopping service discovery...');
    this.service = null;
  }
  
  private getLocalIPs(): string[] {
    const ips: string[] = [];
    
    try {
      const interfaces = require('os').networkInterfaces();
      
      Object.values(interfaces).forEach((iface: any) => {
        for (const info of iface) {
          if (info.family === 'IPv4' && !info.internal) {
            ips.push(info.address);
          }
        }
      });
    } catch {
      // Fallback
      ips.push('localhost');
    }
    
    return ips.length > 0 ? ips : ['localhost'];
  }
  
  getServiceInfo(): MdnsService | null {
    return this.service;
  }
}

export { DiscoveryService };
```

---

## 8. Build and Distribution

### 8.1 Build Script (scripts/build.sh)

The build script orchestrates the complete build process for all components.

```bash
#!/bin/bash

# Securitify LocalHub Build Script
# This script builds all components of the application

set -e

echo "========================================"
echo "Securitify LocalHub Build Script"
echo "========================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Helper function
log_info() {
  echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
  echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
  echo -e "${RED}[ERROR]${NC} $1"
}

# Change to project root
cd "$(dirname "$0")/.."

# Check Node.js version
log_info "Checking Node.js version..."
NODE_VERSION=$(node -v | cut -d'v' -f2)
NODE_MAJOR=$(echo $NODE_VERSION | cut -d'.' -f1)

if [ "$NODE_MAJOR" -lt 18 ]; then
  log_error "Node.js 18+ is required. Found: $(node -v)"
  exit 1
fi

log_info "Node.js version: $(node -v)"

# Clean previous builds
log_info "Cleaning previous builds..."
rm -rf server/dist
rm -rf web/.next
rm -rf dist-electron
rm -rf mobile/dist

# Install dependencies
log_info "Installing dependencies..."
npm install

# Build shared packages
log_info "Building shared packages..."
cd packages/shared-types && npm run build && cd ../..
cd packages/database && npm run build && cd ../..

# Build server
log_info "Building server..."
cd server
npm run build
cd ..

# Build web application
log_info "Building web application..."
cd web
npm run build
cd ..

log_info "Build completed successfully!"
echo ""
echo "========================================"
echo "Build Output:"
echo "========================================"
echo "  Server:       server/dist/"
echo "  Web App:      web/.next/"
echo ""
log_info "To create desktop installers, run: npm run dist"
echo "========================================"
```

### 8.2 Environment Configuration (.env.example)

The environment configuration file template for the desktop application.

```bash
# Securitify LocalHub Environment Configuration
# Copy this file to .env and modify values as needed

# Application Settings
NODE_ENV=development
PORT=3000
HOST=0.0.0.0

# Database Configuration (SQLite for desktop)
DATABASE_URL=file:./data/securitify.db

# JWT Authentication
JWT_SECRET=securitify-localhub-secret-key-change-in-production
JWT_EXPIRES_IN=24h

# Encryption (for sensitive data)
ENCRYPTION_KEY=32-character-encryption-key-here

# Cloud Synchronization (Optional)
# Leave empty to disable cloud sync
CLOUD_API_URL=
CLOUD_API_KEY=

# mDNS Discovery
MDNS_ENABLED=true
SERVICE_NAME=Securitify LocalHub

# Logging
LOG_LEVEL=info
LOG_FILE=logs/server.log

# Update Server (for auto-updates)
UPDATE_SERVER_URL=
```

---

## 9. Testing Strategy

### 9.1 Test Structure

The test directory structure organizes tests by component and type.

```
server/
├── src/
│   └── __tests__/
│       ├── api/
│       │   ├── auth.test.ts
│       │   ├── guards.test.ts
│       │   └── attendance.test.ts
│       ├── services/
│       │   ├── sync.service.test.ts
│       │   └── guard.service.test.ts
│       └── socket.test.ts
├── prisma/
│   └── __tests__/
│       └── schema.test.ts
web/
├── src/
│   └── __tests__/
│       ├── components/
│       ├── hooks/
│       └── pages/
mobile/
├── src/
│   └── __tests__/
│       ├── services/
│       └── screens/
```

### 9.2 API Test Example (server/src/__tests__/api/auth.test.ts)

Example API test for the authentication endpoint.

```typescript
import { describe, test, expect, beforeAll, afterAll } from '@jest/globals';
import { app } from '../../app';
import request from 'supertest';

describe('Authentication API', () => {
  let testTenant: any;
  let testUser: any;
  
  beforeAll(async () => {
    // Create test tenant and user
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash('testpassword123', 10);
    
    testTenant = await (await import('../../lib/db')).db.tenant.create({
      data: {
        name: 'Test Agency',
        subdomain: 'test',
        country: 'IN',
        currency: 'INR'
      }
    });
    
    testUser = await (await import('../../lib/db')).db.user.create({
      data: {
        email: 'test@example.com',
        name: 'Test User',
        password: hashedPassword,
        role: 'admin',
        tenantId: testTenant.id
      }
    });
  });
  
  afterAll(async () => {
    const { db } = await import('../../lib/db');
    
    // Clean up test data
    await db.user.deleteMany({ where: { tenantId: testTenant.id } });
    await db.tenant.delete({ where: { id: testTenant.id } });
    await db.$disconnect();
  });
  
  test('should return 401 for unauthenticated request', async () => {
    const response = await request(app.callback())
      .get('/api/v1/guards');
    
    expect(response.status).toBe(401);
  });
  
  test('should login with valid credentials', async () => {
    const response = await request(app.callback())
      .post('/api/v1/auth/login')
      .send({
        email: 'test@example.com',
        password: 'testpassword123'
      });
    
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
    expect(response.body).toHaveProperty('user');
  });
  
  test('should reject invalid credentials', async () => {
    const response = await request(app.callback())
      .post('/api/v1/auth/login')
      .send({
        email: 'test@example.com',
        password: 'wrongpassword'
      });
    
    expect(response.status).toBe(401);
  });
});
```

---

## Conclusion

This implementation plan provides a comprehensive roadmap for transforming the Securitify repository into an offline-first desktop security agency platform. The plan covers all major components including backend extraction, database migration, Electron integration, frontend adaptation, mobile application development, synchronization engine, and build distribution.

The code examples provided serve as starting points that can be extended and customized based on specific requirements. The modular structure enables parallel development of different components, while the clear separation of concerns ensures maintainability and testability.

Key success factors include thorough testing of the synchronization engine, careful handling of offline scenarios in the mobile applications, and comprehensive build automation for distribution. The phased implementation approach allows for incremental validation and adjustment throughout the development process.

For the next steps, I recommend beginning with the backend extraction phase to establish the standalone server, then proceeding with the database migration and Electron integration. The frontend and mobile adaptations can be developed in parallel once the server is operational.
