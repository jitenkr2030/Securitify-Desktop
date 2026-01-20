import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface for incident creation
interface CreateIncidentRequest {
  title: string;
  description: string;
  type: 'security_breach' | 'theft' | 'vandalism' | 'assault' | 'medical_emergency' | 'fire' | 'suspicious_activity' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  location?: string;
  latitude?: number;
  longitude?: number;
  occurredAt: string;
  guardId?: string;
  witnesses?: WitnessRequest[];
  evidence?: EvidenceRequest[];
}

interface WitnessRequest {
  name: string;
  contact: string;
  statement: string;
}

interface EvidenceRequest {
  type: 'photo' | 'video' | 'document' | 'audio';
  url: string;
  description?: string;
}

// GET all incidents with pagination and filtering
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, type, severity, status, guardId, startDate, endDate, search } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {
      deletedAt: null,
      user: {
        tenantId: req.user!.tenantId
      }
    };

    if (type) where.type = type;
    if (severity) where.severity = severity;
    if (status) where.status = status;
    if (guardId) where.guardId = guardId;

    if (startDate || endDate) {
      where.occurredAt = {};
      if (startDate) (where.occurredAt as Record<string, Date>).gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        (where.occurredAt as Record<string, Date>).lte = end;
      }
    }

    if (search) {
      where.OR = [
        { title: { contains: search as string } },
        { description: { contains: search as string } }
      ];
    }

    const [total, incidents] = await Promise.all([
      db.incident.count({ where }),
      db.incident.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { occurredAt: 'desc' },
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
      })
    ]);

    res.json({
      success: true,
      data: incidents,
      meta: { page: pageNum, limit: limitNum, total, hasMore: skip + limitNum < total }
    });
  } catch (error) {
    console.error('Get incidents error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve incidents' }
    });
  }
});

// GET incident by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const incident = await db.incident.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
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
        witnesses: true,
        evidence: true
      }
    });

    if (!incident) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found' }
      });
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    console.error('Get incident error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve incident' }
    });
  }
});

// POST create new incident
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data: CreateIncidentRequest = req.body;

    if (!data.title || !data.description || !data.type || !data.severity || !data.occurredAt) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Title, description, type, severity, and occurredAt are required' }
      });
    }

    const incident = await db.incident.create({
      data: {
        title: data.title,
        description: data.description,
        type: data.type,
        severity: data.severity,
        status: 'reported',
        location: data.location,
        latitude: data.latitude,
        longitude: data.longitude,
        occurredAt: new Date(data.occurredAt),
        reportedAt: new Date(),
        userId: req.user!.id,
        guardId: data.guardId
      }
    });

    // Add witnesses
    if (data.witnesses && Array.isArray(data.witnesses)) {
      await db.witness.createMany({
        data: data.witnesses.map(w => ({
          name: w.name,
          contact: w.contact,
          statement: w.statement,
          incidentId: incident.id
        }))
      });
    }

    // Add evidence
    if (data.evidence && Array.isArray(data.evidence)) {
      await db.evidence.createMany({
        data: data.evidence.map(e => ({
          type: e.type,
          url: e.url,
          description: e.description,
          incidentId: incident.id,
          uploadedAt: new Date()
        }))
      });
    }

    // Emit real-time notification for critical incidents
    if (data.severity === 'critical') {
      const { io } = await import('../index.js');
      if (io) {
        io.to(`tenant_${req.user!.tenantId}`).emit('alert-update', {
          type: 'new',
          alert: {
            id: `incident-${incident.id}`,
            type: 'incident',
            message: `Critical Incident: ${incident.title}`,
            severity: 'critical',
            createdAt: incident.createdAt
          }
        });
      }
    }

    const createdIncident = await db.incident.findUnique({
      where: { id: incident.id },
      include: {
        witnesses: true,
        evidence: true
      }
    });

    res.status(201).json({ success: true, data: createdIncident });
  } catch (error) {
    console.error('Create incident error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create incident' }
    });
  }
});

// PUT update incident
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const existingIncident = await db.incident.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingIncident) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found' }
      });
    }

    const updateData: Record<string, unknown> = {};

    const allowedFields = ['title', 'description', 'type', 'severity', 'status', 'location', 'latitude', 'longitude', 'resolution', 'actionTaken'];
    allowedFields.forEach(field => {
      if (data[field] !== undefined) updateData[field] = data[field];
    });

    if (data.occurredAt) updateData.occurredAt = new Date(data.occurredAt);

    // If resolving, set resolved timestamp
    if (data.status === 'resolved' || data.status === 'closed') {
      updateData.resolvedAt = new Date();
    }

    const incident = await db.incident.update({
      where: { id },
      data: updateData
    });

    res.json({ success: true, data: incident });
  } catch (error) {
    console.error('Update incident error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update incident' }
    });
  }
});

// DELETE incident (soft delete)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existingIncident = await db.incident.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingIncident) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found' }
      });
    }

    await db.incident.update({
      where: { id },
      data: { deletedAt: new Date() }
    });

    res.json({ success: true, message: 'Incident deleted successfully' });
  } catch (error) {
    console.error('Delete incident error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete incident' }
    });
  }
});

// GET incident statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    const [total, reported, investigating, resolved, closed, critical, high] = await Promise.all([
      db.incident.count({ where: { occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { status: 'reported', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { status: 'investigating', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { status: 'resolved', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { status: 'closed', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { severity: 'critical', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { severity: 'high', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } })
    ]);

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        total,
        reported,
        investigating,
        resolved,
        closed,
        critical,
        high,
        resolutionRate: total > 0 ? Math.round(((resolved + closed) / total) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get incident stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve incident statistics' }
    });
  }
});

// GET incidents by type breakdown
router.get('/stats/by-type', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter: Record<string, unknown> = { deletedAt: null, user: { tenantId: req.user!.tenantId } };
    if (startDate || endDate) {
      dateFilter.occurredAt = {};
      if (startDate) (dateFilter.occurredAt as Record<string, Date>).gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        (dateFilter.occurredAt as Record<string, Date>).lte = end;
      }
    }

    const incidentTypes = ['security_breach', 'theft', 'vandalism', 'assault', 'medical_emergency', 'fire', 'suspicious_activity', 'other'];
    const typeCounts = await Promise.all(
      incidentTypes.map(async (type) => {
        const count = await db.incident.count({ where: { ...dateFilter, type } });
        return { type, count };
      })
    );

    res.json({ success: true, data: typeCounts });
  } catch (error) {
    console.error('Get incident type stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve incident type statistics' }
    });
  }
});

// PATCH update incident status
router.patch('/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, resolution, actionTaken } = req.body;

    const validStatuses = ['reported', 'investigating', 'resolved', 'closed'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: `Status must be one of: ${validStatuses.join(', ')}` }
      });
    }

    const incident = await db.incident.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!incident) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found' }
      });
    }

    const updateData: Record<string, unknown> = { status };
    if (resolution) updateData.resolution = resolution;
    if (actionTaken) updateData.actionTaken = actionTaken;
    if (status === 'resolved' || status === 'closed') updateData.resolvedAt = new Date();

    const updatedIncident = await db.incident.update({
      where: { id },
      data: updateData
    });

    res.json({ success: true, data: updatedIncident });
  } catch (error) {
    console.error('Update incident status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update incident status' }
    });
  }
});

// POST add evidence to incident
router.post('/:id/evidence', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { type, url, description } = req.body;

    const incident = await db.incident.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!incident) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found' }
      });
    }

    const evidence = await db.evidence.create({
      data: {
        type,
        url,
        description,
        incidentId: id,
        uploadedAt: new Date()
      }
    });

    res.status(201).json({ success: true, data: evidence });
  } catch (error) {
    console.error('Add evidence error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to add evidence' }
    });
  }
});

// POST add witness to incident
router.post('/:id/witnesses', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, contact, statement } = req.body;

    const incident = await db.incident.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!incident) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Incident not found' }
      });
    }

    const witness = await db.witness.create({
      data: {
        name,
        contact,
        statement,
        incidentId: id
      }
    });

    res.status(201).json({ success: true, data: witness });
  } catch (error) {
    console.error('Add witness error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to add witness' }
    });
  }
});

// GET active incidents (not resolved or closed)
router.get('/active/all', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const incidents = await db.incident.findMany({
      where: {
        status: { in: ['reported', 'investigating'] },
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      },
      orderBy: [
        { severity: 'desc' },
        { occurredAt: 'desc' }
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

    res.json({ success: true, data: incidents });
  } catch (error) {
    console.error('Get active incidents error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve active incidents' }
    });
  }
});

export { router as incidentRoutes };
