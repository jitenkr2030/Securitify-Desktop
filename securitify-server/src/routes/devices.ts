import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface for device registration
interface RegisterDeviceRequest {
  deviceId: string;
  deviceName: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  osVersion?: string;
  appVersion?: string;
  fcmToken?: string;
}

// GET all devices
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {
      tenantId: req.user!.tenantId
    };

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { deviceId: { contains: search as string } },
        { deviceName: { contains: search as string } }
      ];
    }

    const [total, devices] = await Promise.all([
      db.device.count({ where }),
      db.device.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { lastSyncAt: 'desc' }
      })
    ]);

    res.json({
      success: true,
      data: devices,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        hasMore: skip + limitNum < total
      }
    });
  } catch (error) {
    console.error('Get devices error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve devices' }
    });
  }
});

// GET device by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const device = await db.device.findFirst({
      where: {
        id,
        tenantId: req.user!.tenantId
      }
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Device not found' }
      });
    }

    res.json({
      success: true,
      data: device
    });
  } catch (error) {
    console.error('Get device error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve device' }
    });
  }
});

// POST register new device
router.post('/register', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data: RegisterDeviceRequest = req.body;

    if (!data.deviceId || !data.deviceName || !data.deviceType) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Device ID, name, and type are required' }
      });
    }

    // Check if device already registered
    const existingDevice = await db.device.findFirst({
      where: {
        deviceId: data.deviceId,
        tenantId: req.user!.tenantId
      }
    });

    if (existingDevice) {
      // Update device info
      const device = await db.device.update({
        where: { id: existingDevice.id },
        data: {
          deviceName: data.deviceName,
          osVersion: data.osVersion,
          appVersion: data.appVersion,
          fcmToken: data.fcmToken,
          lastSyncAt: new Date(),
          lastKnownIp: req.ip || req.socket.remoteAddress
        }
      });

      return res.json({
        success: true,
        data: device,
        message: 'Device updated'
      });
    }

    // Register new device
    const device = await db.device.create({
      data: {
        deviceId: data.deviceId,
        deviceName: data.deviceName,
        deviceType: data.deviceType,
        osVersion: data.osVersion,
        appVersion: data.appVersion,
        fcmToken: data.fcmToken,
        status: 'pending',
        lastKnownIp: req.ip || req.socket.remoteAddress,
        tenantId: req.user!.tenantId
      }
    });

    res.status(201).json({
      success: true,
      data: device,
      message: 'Device registered pending approval'
    });
  } catch (error) {
    console.error('Register device error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to register device' }
    });
  }
});

// PUT update device
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { deviceName, osVersion, appVersion, fcmToken } = req.body;

    const device = await db.device.findFirst({
      where: {
        id,
        tenantId: req.user!.tenantId
      }
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Device not found' }
      });
    }

    const updatedDevice = await db.device.update({
      where: { id },
      data: {
        deviceName: deviceName || device.deviceName,
        osVersion: osVersion || device.osVersion,
        appVersion: appVersion || device.appVersion,
        fcmToken: fcmToken || device.fcmToken,
        lastSyncAt: new Date(),
        lastKnownIp: req.ip || req.socket.remoteAddress
      }
    });

    res.json({
      success: true,
      data: updatedDevice
    });
  } catch (error) {
    console.error('Update device error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update device' }
    });
  }
});

// PATCH approve device
router.patch('/:id/approve', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const device = await db.device.findFirst({
      where: {
        id,
        tenantId: req.user!.tenantId
      }
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Device not found' }
      });
    }

    if (device.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATUS', message: 'Device is not pending approval' }
      });
    }

    const updatedDevice = await db.device.update({
      where: { id },
      data: {
        status: 'approved',
        approvedAt: new Date(),
        approvedBy: req.user!.id
      }
    });

    res.json({
      success: true,
      data: updatedDevice
    });
  } catch (error) {
    console.error('Approve device error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to approve device' }
    });
  }
});

// PATCH revoke device
router.patch('/:id/revoke', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const device = await db.device.findFirst({
      where: {
        id,
        tenantId: req.user!.tenantId
      }
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Device not found' }
      });
    }

    const updatedDevice = await db.device.update({
      where: { id },
      data: {
        status: 'revoked'
      }
    });

    res.json({
      success: true,
      data: updatedDevice
    });
  } catch (error) {
    console.error('Revoke device error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to revoke device' }
    });
  }
});

// DELETE device
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const device = await db.device.findFirst({
      where: {
        id,
        tenantId: req.user!.tenantId
      }
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Device not found' }
      });
    }

    await db.device.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Device removed successfully'
    });
  } catch (error) {
    console.error('Delete device error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete device' }
    });
  }
});

// GET device statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    const [total, pending, approved, revoked, online] = await Promise.all([
      db.device.count({ where: { tenantId } }),
      db.device.count({ where: { status: 'pending', tenantId } }),
      db.device.count({ where: { status: 'approved', tenantId } }),
      db.device.count({ where: { status: 'revoked', tenantId } }),
      db.device.count({
        where: {
          status: 'approved',
          tenantId,
          lastSyncAt: { gte: new Date(Date.now() - 5 * 60 * 1000) }
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        total,
        pending,
        approved,
        revoked,
        online,
        approvalRate: total > 0 ? Math.round((approved / total) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get device stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve device statistics' }
    });
  }
});

// GET pending device approvals
router.get('/pending/approvals', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const devices = await db.device.findMany({
      where: {
        status: 'pending',
        tenantId: req.user!.tenantId
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: devices
    });
  } catch (error) {
    console.error('Get pending devices error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve pending devices' }
    });
  }
});

// POST update device status (for guard mobile app)
router.post('/my-device/update', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { deviceId, battery, networkType, location } = req.body;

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

    const device = await db.device.findFirst({
      where: {
        deviceId,
        tenantId: req.user!.tenantId
      }
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Device not found' }
      });
    }

    const updatedDevice = await db.device.update({
      where: { id: device.id },
      data: {
        batteryLevel: battery,
        networkType,
        lastSyncAt: new Date(),
        lastKnownIp: req.ip || req.socket.remoteAddress
      }
    });

    res.json({
      success: true,
      data: updatedDevice
    });
  } catch (error) {
    console.error('Update device status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update device status' }
    });
  }
});

// POST bulk approve devices
router.post('/bulk-approve', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { deviceIds } = req.body;

    if (!Array.isArray(deviceIds) || deviceIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Device IDs array is required' }
      });
    }

    const result = await db.device.updateMany({
      where: {
        id: { in: deviceIds },
        status: 'pending',
        tenantId: req.user!.tenantId
      },
      data: {
        status: 'approved',
        approvedAt: new Date(),
        approvedBy: req.user!.id
      }
    });

    res.json({
      success: true,
      data: {
        approved: result.count,
        message: `${result.count} devices approved`
      }
    });
  } catch (error) {
    console.error('Bulk approve devices error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to approve devices' }
    });
  }
});

export { router as deviceRoutes };
