import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface for alert creation
interface CreateAlertRequest {
  type: 'sos' | 'geofence_breach' | 'late_arrival' | 'early_departure' | 'missed_checkpoint' | 'low_battery' | 'device_offline' | 'incident' | 'system';
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  guardId?: string;
  locationId?: string;
  geofenceId?: string;
  latitude?: number;
  longitude?: number;
}

// GET all alerts with pagination and filtering
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      severity,
      status,
      guardId,
      startDate,
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Build where clause
    const where: Record<string, unknown> = {
      deletedAt: null,
      user: {
        tenantId: req.user!.tenantId
      }
    };

    if (type) {
      where.type = type;
    }

    if (severity) {
      where.severity = severity;
    }

    if (status) {
      where.status = status;
    }

    if (guardId) {
      where.guardId = guardId;
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        (where.createdAt as Record<string, Date>).gte = new Date(startDate as string);
      }
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        (where.createdAt as Record<string, Date>).lte = end;
      }
    }

    // Get total count
    const total = await db.alert.count({ where });

    // Get alerts with pagination
    const alerts = await db.alert.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: {
        [sortBy as string]: sortOrder
      },
      include: {
        guard: {
          select: {
            id: true,
            name: true,
            phone: true,
            photo: true
          }
        },
        resolvedByUser: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    res.json({
      success: true,
      data: alerts,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        hasMore: skip + limitNum < total
      }
    });
  } catch (error) {
    console.error('Get alerts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve alerts' }
    });
  }
});

// GET alert by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const alert = await db.alert.findFirst({
      where: {
        id,
        deletedAt: null,
        user: {
          tenantId: req.user!.tenantId
        }
      },
      include: {
        guard: {
          select: {
            id: true,
            name: true,
            phone: true,
            photo: true
          }
        },
        location: true,
        resolvedByUser: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    if (!alert) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Alert not found' }
      });
    }

    res.json({
      success: true,
      data: alert
    });
  } catch (error) {
    console.error('Get alert error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve alert' }
    });
  }
});

// POST create new alert
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data: CreateAlertRequest = req.body;

    // Validate required fields
    if (!data.type || !data.message || !data.severity) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Type, message, and severity are required' }
      });
    }

    // Validate alert type
    const validTypes = ['sos', 'geofence_breach', 'late_arrival', 'early_departure', 'missed_checkpoint', 'low_battery', 'device_offline', 'incident', 'system'];
    if (!validTypes.includes(data.type)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_TYPE', message: `Alert type must be one of: ${validTypes.join(', ')}` }
      });
    }

    // Verify guard if provided
    if (data.guardId) {
      const guard = await db.guard.findFirst({
        where: {
          id: data.guardId,
          deletedAt: null,
          user: { tenantId: req.user!.tenantId }
        }
      });

      if (!guard) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Guard not found' }
        });
      }
    }

    // Create alert
    const alert = await db.alert.create({
      data: {
        type: data.type,
        message: data.message,
        severity: data.severity,
        status: 'active',
        latitude: data.latitude,
        longitude: data.longitude,
        userId: req.user!.id,
        guardId: data.guardId,
        locationId: data.locationId,
        geofenceId: data.geofenceId
      }
    });

    // Emit real-time alert via Socket.io
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('alert-update', {
        type: 'new',
        alert: {
          id: alert.id,
          type: alert.type,
          message: alert.message,
          severity: alert.severity,
          status: alert.status,
          guardId: alert.guardId,
          createdAt: alert.createdAt
        }
      });
    }

    // If it's a critical alert, broadcast to all connected clients
    if (data.severity === 'critical' || data.type === 'sos') {
      if (io) {
        io.to(`tenant_${req.user!.tenantId}`).emit('sos-alert', {
          alertId: alert.id,
          guardId: data.guardId,
          message: data.message,
          severity: data.severity,
          latitude: data.latitude,
          longitude: data.longitude,
          timestamp: alert.createdAt
        });
      }
    }

    res.status(201).json({
      success: true,
      data: alert
    });
  } catch (error) {
    console.error('Create alert error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create alert' }
    });
  }
});

// POST create SOS alert (for guard mobile app)
router.post('/sos', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { latitude, longitude, message } = req.body;

    const guard = await db.guard.findFirst({
      where: {
        userId: req.user!.id,
        deletedAt: null
      }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard profile not found' }
      });
    }

    // Create SOS alert
    const alert = await db.alert.create({
      data: {
        type: 'sos',
        message: message || `SOS Alert from ${guard.name}`,
        severity: 'critical',
        status: 'active',
        latitude,
        longitude,
        userId: req.user!.id,
        guardId: guard.id
      }
    });

    // Emit real-time SOS alert
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('sos-alert', {
        alertId: alert.id,
        guardId: guard.id,
        guardName: guard.name,
        message: alert.message,
        severity: 'critical',
        latitude,
        longitude,
        timestamp: alert.createdAt
      });
    }

    res.status(201).json({
      success: true,
      data: alert
    });
  } catch (error) {
    console.error('Create SOS alert error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create SOS alert' }
    });
  }
});

// PUT update alert status
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, resolution } = req.body;

    const validStatuses = ['active', 'resolved', 'dismissed', 'escalated'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: { 
          code: 'VALIDATION_ERROR', 
          message: `Status must be one of: ${validStatuses.join(', ')}` 
        }
      });
    }

    const existingAlert = await db.alert.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingAlert) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Alert not found' }
      });
    }

    const updateData: Record<string, unknown> = {};

    if (status) {
      updateData.status = status;
      
      // If resolving, set resolved timestamp and resolver
      if (status === 'resolved') {
        updateData.resolvedAt = new Date();
        updateData.resolvedBy = req.user!.id;
      }
    }

    if (resolution) {
      updateData.resolution = resolution;
    }

    const alert = await db.alert.update({
      where: { id },
      data: updateData
    });

    // Emit real-time update
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('alert-update', {
        type: 'update',
        alert: {
          id: alert.id,
          status: alert.status,
          resolvedAt: alert.resolvedAt,
          resolution: alert.resolution
        }
      });
    }

    res.json({
      success: true,
      data: alert
    });
  } catch (error) {
    console.error('Update alert error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update alert' }
    });
  }
});

// DELETE alert (soft delete)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existingAlert = await db.alert.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingAlert) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Alert not found' }
      });
    }

    await db.alert.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    res.json({
      success: true,
      message: 'Alert deleted successfully'
    });
  } catch (error) {
    console.error('Delete alert error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete alert' }
    });
  }
});

// GET alert statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    // Get counts by status
    const [active, resolved, dismissed, escalated, critical, sos] = await Promise.all([
      db.alert.count({
        where: {
          status: 'active',
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      }),
      db.alert.count({
        where: {
          status: 'resolved',
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      }),
      db.alert.count({
        where: {
          status: 'dismissed',
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      }),
      db.alert.count({
        where: {
          status: 'escalated',
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      }),
      db.alert.count({
        where: {
          severity: 'critical',
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      }),
      db.alert.count({
        where: {
          type: 'sos',
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      })
    ]);

    const total = active + resolved + dismissed + escalated;

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        active,
        resolved,
        dismissed,
        escalated,
        total,
        critical,
        sos,
        resolutionRate: total > 0 ? Math.round(((resolved + dismissed) / total) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get alert stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve alert statistics' }
    });
  }
});

// GET active alerts (for real-time dashboard)
router.get('/active/all', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const alerts = await db.alert.findMany({
      where: {
        status: 'active',
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      },
      orderBy: [
        { severity: 'desc' },
        { createdAt: 'desc' }
      ],
      include: {
        guard: {
          select: {
            id: true,
            name: true,
            phone: true,
            photo: true
          }
        }
      }
    });

    res.json({
      success: true,
      data: alerts
    });
  } catch (error) {
    console.error('Get active alerts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve active alerts' }
    });
  }
});

// GET my alerts (for guard mobile app)
router.get('/my-alerts', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const guard = await db.guard.findFirst({
      where: {
        userId: req.user!.id,
        deletedAt: null
      }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard profile not found' }
      });
    }

    const alerts = await db.alert.findMany({
      where: {
        guardId: guard.id,
        deletedAt: null
      },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    res.json({
      success: true,
      data: alerts
    });
  } catch (error) {
    console.error('Get my alerts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve alerts' }
    });
  }
});

// POST resolve my alert
router.post('/:id/resolve', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { resolution } = req.body;

    const alert = await db.alert.findFirst({
      where: {
        id,
        guardId: req.user!.id,
        deletedAt: null
      }
    });

    if (!alert) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Alert not found' }
      });
    }

    if (alert.status !== 'active') {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_RESOLVED', message: 'Alert is not active' }
      });
    }

    const updatedAlert = await db.alert.update({
      where: { id },
      data: {
        status: 'resolved',
        resolvedAt: new Date(),
        resolvedBy: req.user!.id,
        resolution: resolution || 'Resolved by guard'
      }
    });

    // Emit real-time update
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('alert-update', {
        type: 'resolved',
        alert: {
          id: updatedAlert.id,
          status: 'resolved',
          resolvedAt: updatedAlert.resolvedAt
        }
      });
    }

    res.json({
      success: true,
      data: updatedAlert
    });
  } catch (error) {
    console.error('Resolve alert error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to resolve alert' }
    });
  }
});

// GET alert types breakdown
router.get('/stats/types', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter: Record<string, unknown> = { deletedAt: null };
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) {
        (dateFilter.createdAt as Record<string, Date>).gte = new Date(startDate as string);
      }
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        (dateFilter.createdAt as Record<string, Date>).lte = end;
      }
    }

    // Get count by type
    const alertTypes = ['sos', 'geofence_breach', 'late_arrival', 'early_departure', 'missed_checkpoint', 'low_battery', 'device_offline', 'incident', 'system'];
    
    const typeCounts = await Promise.all(
      alertTypes.map(async (type) => {
        const count = await db.alert.count({
          where: {
            type,
            ...dateFilter,
            user: { tenantId: req.user!.tenantId }
          }
        });
        return { type, count };
      })
    );

    res.json({
      success: true,
      data: typeCounts
    });
  } catch (error) {
    console.error('Get alert types stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve alert type statistics' }
    });
  }
});

export { router as alertRoutes };
