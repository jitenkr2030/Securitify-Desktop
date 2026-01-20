import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { logger } from '../utils/logger.js';
import { cache, isRedisConnected } from '../utils/cache.js';

export class MapController {
  
  /**
   * Get patrol routes as GeoJSON
   * GET /api/v1/maps/routes/:id/geojson
   */
  async getRouteGeoJSON(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      
      const route = await prisma.patrolRoute.findUnique({
        where: { id, tenantId: user.tenantId },
        include: { checkpoints: { orderBy: { order: 'asc' } } }
      });
      
      if (!route) {
        return res.status(404).json({
          success: false,
          error: { code: 'ROUTE_NOT_FOUND', message: 'Patrol route not found' }
        });
      }
      
      // Convert to GeoJSON LineString
      const coordinates = route.checkpoints.map(cp => [cp.longitude, cp.latitude]);
      
      const geoJSON = {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates
        },
        properties: {
          name: route.name,
          description: route.description,
          type: route.type,
          color: route.color,
          checkpointCount: route.checkpoints.length
        }
      };
      
      res.json({
        success: true,
        data: geoJSON
      });
      
    } catch (error) {
      logger.error('Get route GeoJSON error', { error });
      next(error);
    }
  }
  
  /**
   * Get all patrol routes
   * GET /api/v1/maps/routes
   */
  async getRoutes(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { status, type, page = 1, limit = 50 } = req.query;
      
      const where: any = { tenantId: user.tenantId };
      if (status) where.status = status;
      if (type) where.type = type;
      
      const [routes, total] = await Promise.all([
        prisma.patrolRoute.findMany({
          where,
          skip: (Number(page) - 1) * Number(limit),
          take: Number(limit),
          orderBy: { createdAt: 'desc' },
          include: {
            checkpoints: { select: { id: true, latitude: true, longitude: true, order: true } },
            _count: { select: { routeAssignments: true } }
          }
        }),
        prisma.patrolRoute.count({ where })
      ]);
      
      // Convert to GeoJSON FeatureCollection
      const features = routes.map(route => ({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: route.checkpoints.map(cp => [cp.longitude, cp.latitude])
        },
        properties: {
          id: route.id,
          name: route.name,
          description: route.description,
          type: route.type,
          status: route.status,
          color: route.color,
          checkpointCount: route.checkpoints.length,
          assignmentCount: route._count.routeAssignments
        }
      }));
      
      res.json({
        success: true,
        data: {
          type: 'FeatureCollection',
          features,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            totalPages: Math.ceil(total / Number(limit))
          }
        }
      });
      
    } catch (error) {
      logger.error('Get routes error', { error });
      next(error);
    }
  }
  
  /**
   * Create a new patrol route
   * POST /api/v1/maps/routes
   */
  async createRoute(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { name, description, type, color, checkpoints } = req.body;
      
      // Create route with checkpoints in transaction
      const route = await prisma.patrolRoute.create({
        data: {
          name,
          description,
          type: type || 'patrol',
          color: color || '#3B82F6',
          userId: user.id,
          tenantId: user.tenantId,
          checkpoints: checkpoints ? {
            create: checkpoints.map((cp: any, index: number) => ({
              latitude: cp.latitude,
              longitude: cp.longitude,
              order: index,
              name: cp.name,
              instructions: cp.instructions,
              estimatedTime: cp.estimatedTime,
              type: cp.type || 'checkpoint'
            }))
          } : undefined
        },
        include: { checkpoints: { orderBy: { order: 'asc' } } }
      });
      
      // Invalidate cache
      if (isRedisConnected()) {
        await cache.del(`routes:${user.tenantId}`);
      }
      
      res.status(201).json({
        success: true,
        data: { route }
      });
      
    } catch (error) {
      logger.error('Create route error', { error });
      next(error);
    }
  }
  
  /**
   * Update a patrol route
   * PUT /api/v1/maps/routes/:id
   */
  async updateRoute(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      const { name, description, type, status, color, checkpoints } = req.body;
      
      // Update route
      const route = await prisma.patrolRoute.update({
        where: { id, tenantId: user.tenantId },
        data: {
          ...(name && { name }),
          ...(description !== undefined && { description }),
          ...(type && { type }),
          ...(status && { status }),
          ...(color && { color })
        }
      });
      
      // Update checkpoints if provided
      if (checkpoints) {
        await prisma.patrolCheckpoint.deleteMany({ where: { routeId: id } });
        
        await prisma.patrolCheckpoint.createMany({
          data: checkpoints.map((cp: any, index: number) => ({
            routeId: id,
            latitude: cp.latitude,
            longitude: cp.longitude,
            order: index,
            name: cp.name,
            instructions: cp.instructions,
            estimatedTime: cp.estimatedTime,
            type: cp.type || 'checkpoint'
          }))
        });
      }
      
      // Invalidate cache
      if (isRedisConnected()) {
        await cache.del(`routes:${user.tenantId}`);
        await cache.del(`route:${id}`);
      }
      
      res.json({
        success: true,
        data: { route: await prisma.patrolRoute.findUnique({ where: { id }, include: { checkpoints: true } }) }
      });
      
    } catch (error) {
      logger.error('Update route error', { error });
      next(error);
    }
  }
  
  /**
   * Delete a patrol route
   * DELETE /api/v1/maps/routes/:id
   */
  async deleteRoute(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      
      await prisma.patrolRoute.delete({
        where: { id, tenantId: user.tenantId }
      });
      
      // Invalidate cache
      if (isRedisConnected()) {
        await cache.del(`routes:${user.tenantId}`);
        await cache.del(`route:${id}`);
      }
      
      res.json({
        success: true,
        message: 'Route deleted successfully'
      });
      
    } catch (error) {
      logger.error('Delete route error', { error });
      next(error);
    }
  }
  
  /**
   * Assign route to guard
   * POST /api/v1/maps/routes/:id/assign
   */
  async assignRoute(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      const { guardId, date, startTime, endTime, notes } = req.body;
      
      const assignment = await prisma.routeAssignment.create({
        data: {
          routeId: id,
          guardId,
          date: new Date(date),
          startTime: startTime ? new Date(startTime) : null,
          endTime: endTime ? new Date(endTime) : null,
          notes
        },
        include: {
          route: { select: { name: true } },
          guard: { select: { name: true, phone: true } }
        }
      });
      
      res.status(201).json({
        success: true,
        data: { assignment }
      });
      
    } catch (error) {
      logger.error('Assign route error', { error });
      next(error);
    }
  }
  
  /**
   * Get incidents heatmap data
   * GET /api/v1/maps/incidents/heatmap
   */
  async getIncidentsHeatmap(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { startDate, endDate, severity, type } = req.query;
      
      // Build cache key
      const cacheKey = `heatmap:incidents:${user.tenantId}:${JSON.stringify(req.query)}`;
      
      // Try cache first
      if (isRedisConnected()) {
        const cached = await cache.get(cacheKey);
        if (cached) {
          return res.json({ success: true, data: JSON.parse(cached), cached: true });
        }
      }
      
      // Build query
      const where: any = { user: { tenantId: user.tenantId } };
      if (startDate && endDate) {
        where.createdAt = {
          gte: new Date(startDate as string),
          lte: new Date(endDate as string)
        };
      }
      if (severity) where.severity = severity;
      if (type) where.type = type;
      
      const incidents = await prisma.incident.findMany({
        where,
        select: { latitude: true, longitude: true, severity: true },
        orderBy: { createdAt: 'desc' },
        take: 5000 // Limit for performance
      });
      
      // Convert to heatmap format
      const heatmapData = incidents
        .filter(i => i.latitude && i.longitude)
        .map(i => ({
          lat: i.latitude,
          lng: i.longitude,
          weight: getSeverityWeight(i.severity)
        }));
      
      // Cache for 15 minutes
      if (isRedisConnected()) {
        await cache.set(cacheKey, JSON.stringify(heatmapData), 15 * 60);
      }
      
      res.json({
        success: true,
        data: heatmapData
      });
      
    } catch (error) {
      logger.error('Get incidents heatmap error', { error });
      next(error);
    }
  }
  
  /**
   * Get active guard locations
   * GET /api/v1/maps/guards/active
   */
  async getActiveGuardLocations(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { assignmentDate } = req.query;
      
      const date = assignmentDate ? new Date(assignmentDate as string) : new Date();
      const dateStr = date.toISOString().split('T')[0];
      
      // Get assignments for today with guards
      const assignments = await prisma.routeAssignment.findMany({
        where: {
          tenantId: user.tenantId,
          date: { gte: new Date(dateStr), lt: new Date(dateStr + 'T23:59:59') },
          status: { in: ['scheduled', 'in_progress'] }
        },
        include: {
          guard: {
            select: {
              id: true,
              name: true,
              photo: true,
              status: true,
              phone: true
            }
          },
          route: {
            select: {
              id: true,
              name: true,
              color: true
            }
          }
        }
      });
      
      // Get latest locations for each guard
      const guardIds = assignments.map(a => a.guardId);
      
      if (guardIds.length > 0) {
        const latestLocations = await prisma.guardLocationHistory.findMany({
          where: {
            guardId: { in: guardIds }
          },
          orderBy: { timestamp: 'desc' },
          distinct: ['guardId']
        });
        
        // Merge locations with assignments
        const result = assignments.map(assignment => {
          const location = latestLocations.find(l => l.guardId === assignment.guardId);
          return {
            ...assignment,
            currentLocation: location ? {
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy: location.accuracy,
              timestamp: location.timestamp,
              battery: location.battery
            } : null
          };
        });
        
        res.json({
          success: true,
          data: result
        });
      } else {
        res.json({ success: true, data: [] });
      }
      
    } catch (error) {
      logger.error('Get active guard locations error', { error });
      next(error);
    }
  }
  
  /**
   * Submit guard location ping (from mobile app)
   * POST /api/v1/maps/location/ping
   */
  async submitLocationPing(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { latitude, longitude, accuracy, speed, heading, altitude, battery, networkType, assignmentId } = req.body;
      
      // Validate required fields
      if (!latitude || !longitude) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_LOCATION', message: 'Latitude and longitude are required' }
        });
      }
      
      // Get guard ID from user
      const guard = await prisma.guard.findFirst({
        where: { userId: user.id }
      });
      
      if (!guard) {
        return res.status(404).json({
          success: false,
          error: { code: 'GUARD_NOT_FOUND', message: 'Guard profile not found' }
        });
      }
      
      // Save location
      const location = await prisma.guardLocationHistory.create({
        data: {
          latitude,
          longitude,
          accuracy,
          speed,
          heading,
          altitude,
          battery,
          networkType,
          guardId: guard.id,
          assignmentId
        }
      });
      
      // Broadcast to WebSocket clients
      const { socketService } = await import('../socket/index.js');
      socketService.broadcastToTenant(user.tenantId, 'guard:location:update', {
        guardId: guard.id,
        guardName: guard.name,
        latitude,
        longitude,
        accuracy,
        timestamp: location.timestamp,
        battery
      });
      
      res.json({
        success: true,
        data: { locationId: location.id }
      });
      
    } catch (error) {
      logger.error('Submit location ping error', { error });
      next(error);
    }
  }
  
  /**
   * Get guard location history
   * GET /api/v1/maps/guards/:id/location-history
   */
  async getGuardLocationHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      const { startDate, endDate, limit = 1000 } = req.query;
      
      const where: any = { guardId: id };
      
      if (startDate && endDate) {
        where.timestamp = {
          gte: new Date(startDate as string),
          lte: new Date(endDate as string)
        };
      }
      
      const locations = await prisma.guardLocationHistory.findMany({
        where,
        orderBy: { timestamp: 'asc' },
        take: Number(limit)
      });
      
      // Convert to GeoJSON LineString
      const coordinates = locations.map(l => ({
        lat: l.latitude,
        lng: l.longitude,
        timestamp: l.timestamp,
        accuracy: l.accuracy
      }));
      
      res.json({
        success: true,
        data: {
          type: 'LineString',
          coordinates,
          totalPoints: locations.length
        }
      });
      
    } catch (error) {
      logger.error('Get guard location history error', { error });
      next(error);
    }
  }
  
  /**
   * Get all posts as map markers
   * GET /api/v1/maps/posts
   */
  async getPosts(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      
      const posts = await prisma.post.findMany({
        where: { userId: user.id, deletedAt: null },
        select: {
          id: true,
          name: true,
          address: true,
          latitude: true,
          longitude: true,
          status: true
        }
      });
      
      const markers = posts.map(post => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [post.longitude, post.latitude]
        },
        properties: {
          id: post.id,
          name: post.name,
          address: post.address,
          status: post.status
        }
      }));
      
      res.json({
        success: true,
        data: {
          type: 'FeatureCollection',
          features: markers
        }
      });
      
    } catch (error) {
      logger.error('Get posts error', { error });
      next(error);
    }
  }
  
  /**
   * Get geofences as map layers
   * GET /api/v1/maps/geofences
   */
  async getGeofences(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      
      const geofences = await prisma.geofence.findMany({
        where: { tenantId: user.tenantId, deletedAt: null },
        include: {
          post: { select: { id: true, name: true } }
        }
      });
      
      // Convert to GeoJSON polygons (circle approximation)
      const features = geofences.map(geofence => ({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [createCircleCoordinates(geofence.longitude, geofence.latitude, geofence.radius)]
        },
        properties: {
          id: geofence.id,
          name: geofence.name,
          postId: geofence.postId,
          postName: geofence.post.name,
          radius: geofence.radius,
          isActive: geofence.isActive,
          alertTypes: geofence.alertTypes
        }
      }));
      
      res.json({
        success: true,
        data: {
          type: 'FeatureCollection',
          features
        }
      });
      
    } catch (error) {
      logger.error('Get geofences error', { error });
      next(error);
    }
  }
}

/**
 * Calculate severity weight for heatmap
 */
function getSeverityWeight(severity: string): number {
  const weights: Record<string, number> = {
    critical: 10,
    high: 7,
    medium: 4,
    low: 1
  };
  return weights[severity?.toLowerCase()] || 1;
}

/**
 * Create circle coordinates for geofence visualization
 */
function createCircleCoordinates(centerLng: number, centerLat: number, radiusMeters: number, points = 64): number[][] {
  const coordinates: number[][] = [];
  const km = radiusMeters / 1000;
  const k = 180 / (6371 * Math.PI); // Earth radius in km
  
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    const lng = centerLng + km * Math.cos(theta) / Math.cos(centerLat * Math.PI / 180);
    const lat = centerLat + km * Math.sin(theta);
    coordinates.push([lng, lat]);
  }
  
  coordinates.push(coordinates[0]); // Close the polygon
  return coordinates;
}

export const mapController = new MapController();
