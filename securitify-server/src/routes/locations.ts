import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface for location update
interface LocationUpdateRequest {
  guardId: string;
  latitude: number;
  longitude: number;
  speed?: number;
  direction?: number;
  accuracy?: number;
  altitude?: number;
  battery?: number;
  deviceId?: string;
}

// GET location history for a guard
router.get('/history/:guardId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { guardId } = req.params;
    const { startDate, endDate, limit = 100 } = req.query;

    // Verify guard belongs to tenant
    const guard = await db.guard.findFirst({
      where: {
        id: guardId,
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

    // Build where clause
    const where: Record<string, unknown> = { guardId };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        (where.createdAt as Record<string, Date>).gte = new Date(startDate as string);
      }
      if (endDate) {
        (where.createdAt as Record<string, Date>).lte = new Date(endDate as string);
      }
    }

    const locations = await db.location.findMany({
      where,
      take: parseInt(limit as string),
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: locations
    });
  } catch (error) {
    console.error('Get location history error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve location history' }
    });
  }
});

// GET latest location for all guards
router.get('/latest', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    // Get all active guards with their latest locations
    const guards = await db.guard.findMany({
      where: {
        deletedAt: null,
        status: 'active',
        user: { tenantId }
      },
      select: {
        id: true,
        name: true,
        photo: true,
        phone: true,
        status: true
      }
    });

    // Get latest location for each guard
    const latestLocations = await Promise.all(
      guards.map(async (guard) => {
        const location = await db.location.findFirst({
          where: { guardId: guard.id },
          orderBy: { createdAt: 'desc' }
        });

        // Get current shift if any
        const now = new Date();
        const currentShift = await db.shift.findFirst({
          where: {
            guardId: guard.id,
            startTime: { lte: now },
            endTime: { gte: now },
            status: { in: ['scheduled', 'in_progress'] },
            deletedAt: null
          },
          include: {
            post: {
              select: {
                id: true,
                name: true,
                address: true
              }
            }
          }
        });

        return {
          guard,
          location: location ? {
            latitude: location.latitude,
            longitude: location.longitude,
            speed: location.speed,
            direction: location.direction,
            accuracy: location.accuracy,
            battery: location.battery,
            timestamp: location.createdAt
          } : null,
          currentShift
        };
      })
    );

    res.json({
      success: true,
      data: latestLocations
    });
  } catch (error) {
    console.error('Get latest locations error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve latest locations' }
    });
  }
});

// GET latest location for a specific guard
router.get('/latest/:guardId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { guardId } = req.params;

    const guard = await db.guard.findFirst({
      where: {
        id: guardId,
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

    const location = await db.location.findFirst({
      where: { guardId },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: {
        guard: {
          id: guard.id,
          name: guard.name,
          photo: guard.photo,
          status: guard.status
        },
        location: location ? {
          latitude: location.latitude,
          longitude: location.longitude,
          speed: location.speed,
          direction: location.direction,
          accuracy: location.accuracy,
          battery: location.battery,
          timestamp: location.createdAt
        } : null
      }
    });
  } catch (error) {
    console.error('Get guard location error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve guard location' }
    });
  }
});

// POST record location update
router.post('/update', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data: LocationUpdateRequest = req.body;

    // Validate required fields
    if (!data.guardId || data.latitude === undefined || data.longitude === undefined) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Guard ID, latitude, and longitude are required' }
      });
    }

    // Verify guard exists and belongs to tenant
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

    // Create location record
    const location = await db.location.create({
      data: {
        latitude: data.latitude,
        longitude: data.longitude,
        speed: data.speed,
        direction: data.direction,
        accuracy: data.accuracy,
        altitude: data.altitude,
        battery: data.battery,
        userId: req.user!.id,
        guardId: data.guardId,
        deviceId: data.deviceId
      }
    });

    // Emit real-time update via Socket.io
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('location-update', {
        guardId: data.guardId,
        guardName: guard.name,
        latitude: data.latitude,
        longitude: data.longitude,
        speed: data.speed,
        direction: data.direction,
        accuracy: data.accuracy,
        battery: data.battery,
        timestamp: location.createdAt
      });
    }

    res.status(201).json({
      success: true,
      data: location
    });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update location' }
    });
  }
});

// POST bulk location update (for batch processing)
router.post('/bulk-update', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { locations: locationsData } = req.body;

    if (!Array.isArray(locationsData) || locationsData.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Locations array is required' }
      });
    }

    const results = {
      success: [] as string[],
      failed: [] as { location: unknown; error: string }[]
    };

    for (const locationData of locationsData) {
      try {
        if (!locationData.guardId || locationData.latitude === undefined || locationData.longitude === undefined) {
          results.failed.push({
            location: locationData,
            error: 'Missing required fields'
          });
          continue;
        }

        const guard = await db.guard.findFirst({
          where: {
            id: locationData.guardId,
            deletedAt: null,
            user: { tenantId: req.user!.tenantId }
          }
        });

        if (!guard) {
          results.failed.push({
            location: locationData,
            error: 'Guard not found'
          });
          continue;
        }

        const location = await db.location.create({
          data: {
            latitude: locationData.latitude,
            longitude: locationData.longitude,
            speed: locationData.speed,
            direction: locationData.direction,
            accuracy: locationData.accuracy,
            altitude: locationData.altitude,
            battery: locationData.battery,
            userId: req.user!.id,
            guardId: locationData.guardId,
            deviceId: locationData.deviceId,
            createdAt: locationData.timestamp ? new Date(locationData.timestamp) : new Date()
          }
        });

        results.success.push(location.id);
      } catch (error) {
        results.failed.push({
          location: locationData,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    res.status(201).json({
      success: true,
      data: {
        created: results.success.length,
        failed: results.failed.length,
        total: locationsData.length,
        results
      }
    });
  } catch (error) {
    console.error('Bulk location update error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to process location updates' }
    });
  }
});

// GET my location (for guard mobile app)
router.get('/my-location', async (req: AuthenticatedRequest, res: Response) => {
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

    const location = await db.location.findFirst({
      where: { guardId: guard.id },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: location ? {
        latitude: location.latitude,
        longitude: location.longitude,
        speed: location.speed,
        direction: location.direction,
        accuracy: location.accuracy,
        battery: location.battery,
        timestamp: location.createdAt
      } : null
    });
  } catch (error) {
    console.error('Get my location error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve location' }
    });
  }
});

// POST update my location (for guard mobile app)
router.post('/my-location', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { latitude, longitude, speed, direction, accuracy, altitude, battery, deviceId } = req.body;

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

    const location = await db.location.create({
      data: {
        latitude,
        longitude,
        speed,
        direction,
        accuracy,
        altitude,
        battery,
        userId: req.user!.id,
        guardId: guard.id,
        deviceId
      }
    });

    // Emit real-time update
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('location-update', {
        guardId: guard.id,
        guardName: guard.name,
        latitude,
        longitude,
        speed,
        direction,
        accuracy,
        battery,
        timestamp: location.createdAt
      });
    }

    res.status(201).json({
      success: true,
      data: location
    });
  } catch (error) {
    console.error('Update my location error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update location' }
    });
  }
});

// GET location analytics for a guard
router.get('/analytics/:guardId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { guardId } = req.params;
    const { startDate, endDate } = req.query;

    // Verify guard belongs to tenant
    const guard = await db.guard.findFirst({
      where: {
        id: guardId,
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

    // Build date filter
    const dateFilter: Record<string, unknown> = {};
    if (startDate) {
      dateFilter.gte = new Date(startDate as string);
    }
    if (endDate) {
      dateFilter.lte = new Date(endDate as string);
    }

    const locationCount = await db.location.count({
      where: {
        guardId,
        ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {})
      }
    });

    // Get unique locations (approximate bounds)
    const locations = await db.location.findMany({
      where: {
        guardId,
        ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {})
      },
      orderBy: { createdAt: 'asc' }
    });

    // Calculate bounds
    let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
    let totalDistance = 0;
    let previousLat = 0, previousLng = 0;

    for (let i = 0; i < locations.length; i++) {
      const loc = locations[i];
      if (loc.latitude < minLat) minLat = loc.latitude;
      if (loc.latitude > maxLat) maxLat = loc.latitude;
      if (loc.longitude < minLng) minLng = loc.longitude;
      if (loc.longitude > maxLng) maxLng = loc.longitude;

      // Calculate distance between consecutive points
      if (i > 0) {
        const distance = calculateDistance(previousLat, previousLng, loc.latitude, loc.longitude);
        totalDistance += distance;
      }

      previousLat = loc.latitude;
      previousLng = loc.longitude;
    }

    res.json({
      success: true,
      data: {
        guardId,
        totalPoints: locationCount,
        bounds: {
          north: maxLat,
          south: minLat,
          east: maxLng,
          west: minLng
        },
        approximateDistance: Math.round(totalDistance * 100) / 100, // in km
        startTime: locations[0]?.createdAt,
        endTime: locations[locations.length - 1]?.createdAt
      }
    });
  } catch (error) {
    console.error('Get location analytics error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve location analytics' }
    });
  }
});

// Helper function to calculate distance between two coordinates
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export { router as locationRoutes };
