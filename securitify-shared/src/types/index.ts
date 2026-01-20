// ============================================
// Securitify Platform - Shared Types
// ============================================

// User and Authentication Types
export interface User {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  status: UserStatus;
  tenantId: string;
  lastLogin: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type UserRole = 'admin' | 'manager' | 'supervisor' | 'user' | 'guard';
export type UserStatus = 'active' | 'inactive' | 'pending' | 'suspended';

// Guard Types
export interface Guard {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  photo: string | null;
  status: GuardStatus;
  salary: number;
  hourlyRate: number | null;
  employeeId: string | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export type GuardStatus = 'active' | 'inactive' | 'on_leave' | 'terminated';

// Post Types
export interface Post {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  description: string | null;
  status: PostStatus;
  userId: string;
  guardId: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export type PostStatus = 'active' | 'inactive' | 'maintenance';

// Shift Types
export interface Shift {
  id: string;
  name: string;
  startTime: Date;
  endTime: Date;
  status: ShiftStatus;
  notes: string | null;
  userId: string;
  guardId: string;
  postId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export type ShiftStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';

// Attendance Types
export interface Attendance {
  id: string;
  checkInTime: Date | null;
  checkOutTime: Date | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutLat: number | null;
  checkOutLng: number | null;
  status: AttendanceStatus;
  verification: string;
  notes: string | null;
  selfieUrl: string | null;
  userId: string;
  guardId: string;
  shiftId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export type AttendanceStatus = 'pending' | 'present' | 'absent' | 'late' | 'early' | 'missed';

// Location Types
export interface Location {
  id: string;
  latitude: number;
  longitude: number;
  timestamp: Date;
  speed: number | null;
  direction: number | null;
  accuracy: number | null;
  altitude: number | null;
  battery: number | null;
  userId: string;
  guardId: string;
  createdAt: Date;
}

// Incident Types
export interface Incident {
  id: string;
  title: string;
  description: string;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  occurredAt: Date;
  reportedAt: Date;
  resolvedAt: Date | null;
  resolution: string | null;
  actionTaken: string | null;
  witnesses: string | null;
  evidence: string | null;
  userId: string;
  guardId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export type IncidentType = 
  | 'theft' 
  | 'vandalism' 
  | 'trespassing' 
  | 'fire' 
  | 'medical' 
  | 'accident' 
  | 'assault' 
  | 'suspicious_activity' 
  | 'property_damage' 
  | 'other';

export type IncidentSeverity = 'critical' | 'high' | 'medium' | 'low';
export type IncidentStatus = 'reported' | 'investigating' | 'resolved' | 'closed';

// Alert Types
export interface Alert {
  id: string;
  type: AlertType;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  latitude: number | null;
  longitude: number | null;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  userId: string;
  guardId: string;
  locationId: string | null;
  geofenceId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type AlertType = 
  | 'geofence_breach' 
  | 'panic_button' 
  | 'low_battery' 
  | 'no_movement' 
  | 'speed_alert' 
  | 'check_in_missed' 
  | 'shift_missed' 
  | 'system';

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

// Geofence Types
export interface Geofence {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
  isActive: boolean;
  alertTypes: string;
  schedule: string | null;
  postId: string;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

// Tenant Types
export interface Tenant {
  id: string;
  name: string;
  domain: string | null;
  subdomain: string | null;
  status: string;
  plan: string;
  country: string;
  currency: string;
  timezone: string;
  language: string;
  createdAt: Date;
  updatedAt: Date;
}

// API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
}

// Sync Types
export interface SyncQueueItem {
  id: string;
  entityType: string;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  payload: string;
  sourceDeviceId: string | null;
  status: SyncStatus;
  attempts: number;
  lastAttemptAt: Date | null;
  error: string | null;
  createdAt: Date;
  priority: number;
}

export type SyncStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

// Report Types
export interface ReportTemplate {
  id: string;
  name: string;
  description: string | null;
  type: string;
  category: string;
  config: string;
  format: string;
  isDefault: boolean;
  isActive: boolean;
  userId: string | null;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScheduledReport {
  id: string;
  name: string;
  description: string | null;
  cronExpression: string;
  timezone: string;
  recipients: string;
  subject: string | null;
  body: string | null;
  isActive: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  status: string;
  templateId: string;
  userId: string | null;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

// Patrol Route Types
export interface PatrolRoute {
  id: string;
  name: string;
  description: string | null;
  type: string;
  status: string;
  color: string;
  userId: string;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PatrolCheckpoint {
  id: string;
  name: string | null;
  latitude: number;
  longitude: number;
  order: number;
  instructions: string | null;
  estimatedTime: number | null;
  type: string;
  routeId: string;
}

export interface RouteAssignment {
  id: string;
  date: Date;
  startTime: Date | null;
  endTime: Date | null;
  status: string;
  notes: string | null;
  routeId: string;
  guardId: string;
  assignedAt: Date;
}

export interface GuardLocationHistory {
  id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  altitude: number | null;
  battery: number | null;
  networkType: string | null;
  timestamp: Date;
  guardId: string;
  assignmentId: string | null;
}

// Dashboard Types
export interface DashboardWidget {
  id: string;
  name: string;
  type: string;
  config: string;
  position: string;
  isDefault: boolean;
  isActive: boolean;
  refreshInterval: number | null;
  userId: string | null;
  dashboardId: string | null;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Dashboard {
  id: string;
  name: string;
  description: string | null;
  type: string;
  isDefault: boolean;
  isPublic: boolean;
  shareWith: string | null;
  userId: string | null;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

// Device Types
export interface Device {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  osVersion: string | null;
  appVersion: string | null;
  fcmToken: string | null;
  lastKnownIp: string | null;
  status: DeviceStatus;
  approvedAt: Date | null;
  approvedBy: string | null;
  lastSyncAt: Date | null;
  batteryLevel: number | null;
  networkType: string | null;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

export type DeviceStatus = 'pending' | 'approved' | 'rejected' | 'revoked';
