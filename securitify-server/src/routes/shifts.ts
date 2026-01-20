import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET all shifts with pagination and filtering
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, guardId, postId, status, startDate, endDate, search } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {
      deletedAt: null,
      user: { tenantId: req.user!.tenantId }
    };

    if (guardId) where.guardId = guardId;
    if (postId) where.postId = postId;
    if (status) where.status = status;

    if (startDate || endDate) {
      where.startTime = {};
      if (startDate) (where.startTime as Record<string, Date>).gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        (where.startTime as Record<string, Date>).lte = end;
      }
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string } },
        { notes: { contains: search as string } }
      ];
    }

    const [total, shifts] = await Promise.all([
      db.shift.count({ where }),
      db.shift.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { startTime: 'asc' },
        include: {
          guard: { select: { id: true, name: true, phone: true, photo: true, status: true } },
          post: { select: { id: true, name: true, address: true, latitude: true, longitude: true } }
        }
      })
    ]);

    res.json({
      success: true,
      data: shifts,
      meta: { page: pageNum, limit: limitNum, total, hasMore: skip + limitNum < total }
    });
  } catch (error) {
    console.error('Get shifts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve shifts' }
    });
  }
});

// GET shift by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const shift = await db.shift.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      },
      include: {
        guard: { select: { id: true, name: true, phone: true, photo: true, status: true } },
        post: { select: { id: true, name: true, address: true, latitude: true, longitude: true } },
        attendance: { take: 1, orderBy: { createdAt: 'desc' } }
      }
    });

    if (!shift) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Shift not found' }
      });
    }

    res.json({ success: true, data: shift });
  } catch (error) {
    console.error('Get shift error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve shift' }
    });
  }
});

// POST create new shift
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, guardId, postId, startTime, endTime, notes, status } = req.body;

    if (!name || !guardId || !postId || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name, guard ID, post ID, start time, and end time are required' }
      });
    }

    const guard = await db.guard.findFirst({
      where: { id: guardId, deletedAt: null, user: { tenantId: req.user!.tenantId } }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard not found' }
      });
    }

    const post = await db.post.findFirst({
      where: { id: postId, deletedAt: null, user: { tenantId: req.user!.tenantId } }
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    const sTime = new Date(startTime);
    const eTime = new Date(endTime);

    if (eTime <= sTime) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_TIME_RANGE', message: 'End time must be after start time' }
      });
    }

    // Check for overlapping shifts
    const overlappingShift = await db.shift.findFirst({
      where: {
        guardId,
        deletedAt: null,
        status: { in: ['scheduled', 'in_progress'] },
        OR: [
          { AND: [{ startTime: { lte: sTime } }, { endTime: { gt: sTime } }] },
          { AND: [{ startTime: { lt: eTime } }, { endTime: { gte: eTime } }] },
          { AND: [{ startTime: { gte: sTime } }, { endTime: { lte: eTime } }] }
        ]
      }
    });

    if (overlappingShift) {
      return res.status(409).json({
        success: false,
        error: { code: 'OVERLAPPING_SHIFT', message: 'Guard already has a scheduled shift during this time' }
      });
    }

    const shift = await db.shift.create({
      data: {
        name, startTime: sTime, endTime: eTime,
        status: status || 'scheduled', notes,
        userId: req.user!.id, guardId, postId
      }
    });

    await db.auditLog.create({
      data: {
        action: 'CREATE', entityType: 'Shift', entityId: shift.id,
        userId: req.user!.id, tenantId: req.user!.tenantId,
        details: { name, guardId, postId, startTime: sTime.toISOString(), endTime: eTime.toISOString() }
      }
    });

    res.status(201).json({ success: true, data: shift });
  } catch (error) {
    console.error('Create shift error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create shift' }
    });
  }
});

// PUT update shift
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, guardId, postId, startTime, endTime, notes, status } = req.body;

    const existingShift = await db.shift.findFirst({
      where: { id, deletedAt: null, user: { tenantId: req.user!.tenantId } }
    });

    if (!existingShift) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Shift not found' }
      });
    }

    const updateData: Record<string, unknown> = {};
    if (name) updateData.name = name;
    if (notes) updateData.notes = notes;
    if (status) updateData.status = status;
    if (startTime) updateData.startTime = new Date(startTime);
    if (endTime) updateData.endTime = new Date(endTime);

    const sTime = updateData.startTime || existingShift.startTime;
    const eTime = updateData.endTime || existingShift.endTime;

    if (new Date(eTime) <= new Date(sTime)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_TIME_RANGE', message: 'End time must be after start time' }
      });
    }

    if (guardId) {
      const newGuard = await db.guard.findFirst({
        where: { id: guardId, deletedAt: null, user: { tenantId: req.user!.tenantId } }
      });
      if (!newGuard) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Guard not found' }
        });
      }
      updateData.guardId = guardId;
    }

    if (postId) {
      const newPost = await db.post.findFirst({
        where: { id: postId, deletedAt: null, user: { tenantId: req.user!.tenantId } }
      });
      if (!newPost) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Post not found' }
        });
      }
      updateData.postId = postId;
    }

    const shift = await db.shift.update({ where: { id }, data: updateData });

    res.json({ success: true, data: shift });
  } catch (error) {
    console.error('Update shift error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update shift' }
    });
  }
});

// DELETE shift (soft delete)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existingShift = await db.shift.findFirst({
      where: { id, deletedAt: null, user: { tenantId: req.user!.tenantId } }
    });

    if (!existingShift) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Shift not found' }
      });
    }

    await db.shift.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'cancelled' }
    });

    res.json({ success: true, message: 'Shift cancelled successfully' });
  } catch (error) {
    console.error('Delete shift error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete shift' }
    });
  }
});

// GET shift statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    const [total, scheduled, inProgress, completed, cancelled, noShow] = await Promise.all([
      db.shift.count({ where: { startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.shift.count({ where: { status: 'scheduled', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.shift.count({ where: { status: 'in_progress', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.shift.count({ where: { status: 'completed', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.shift.count({ where: { status: 'cancelled', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
      db.shift.count({ where: { status: 'no_show', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } })
    ]);

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        total, scheduled, inProgress, completed, cancelled, noShow,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get shift stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve shift statistics' }
    });
  }
});

// GET today's shifts
router.get('/today/all', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const shifts = await db.shift.findMany({
      where: {
        startTime: { gte: today, lt: tomorrow },
        deletedAt: null,
        user: { tenantId: req.user!.tenantId },
        status: { not: 'cancelled' }
      },
      orderBy: { startTime: 'asc' },
      include: {
        guard: { select: { id: true, name: true, phone: true, photo: true, status: true } },
        post: { select: { id: true, name: true, address: true, latitude: true, longitude: true } }
      }
    });

    res.json({ success: true, data: shifts });
  } catch (error) {
    console.error('Get today shifts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve today shifts' }
    });
  }
});

// GET my upcoming shifts (mobile app)
router.get('/my/upcoming', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const guard = await db.guard.findFirst({
      where: { userId: req.user!.id, deletedAt: null }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard profile not found' }
      });
    }

    const now = new Date();

    const [total, shifts] = await Promise.all([
      db.shift.count({
        where: { guardId: guard.id, startTime: { gte: now }, deletedAt: null, status: 'scheduled' }
      }),
      db.shift.findMany({
        where: { guardId: guard.id, startTime: { gte: now }, deletedAt: null, status: 'scheduled' },
        skip, take: limitNum, orderBy: { startTime: 'asc' },
        include: {
          post: { select: { id: true, name: true, address: true, latitude: true, longitude: true } }
        }
      })
    ]);

    res.json({
      success: true,
      data: shifts,
      meta: { page: pageNum, limit: limitNum, total, hasMore: skip + limitNum < total }
    });
  } catch (error) {
    console.error('Get my shifts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve shifts' }
    });
  }
});

// PATCH update shift status
router.patch('/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['scheduled', 'in_progress', 'completed', 'cancelled', 'no_show'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: `Status must be one of: ${validStatuses.join(', ')}` }
      });
    }

    const shift = await db.shift.findFirst({
      where: { id, deletedAt: null, user: { tenantId: req.user!.tenantId } }
    });

    if (!shift) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Shift not found' }
      });
    }

    const updatedShift = await db.shift.update({ where: { id }, data: { status } });

    await db.auditLog.create({
      data: {
        action: 'STATUS_CHANGE', entityType: 'Shift', entityId: id,
        userId: req.user!.id, tenantId: req.user!.tenantId,
        details: { oldStatus: shift.status, newStatus: status }
      }
    });

    res.json({ success: true, data: updatedShift });
  } catch (error) {
    console.error('Update shift status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update shift status' }
    });
  }
});

// POST bulk create shifts
router.post('/bulk-create', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { shifts: shiftsData } = req.body;

    if (!Array.isArray(shiftsData) || shiftsData.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Shifts array is required' }
      });
    }

    const results = { success: [] as string[], failed: [] as { shift: unknown; error: string }[] };

    for (const shiftData of shiftsData) {
      try {
        const sTime = new Date(shiftData.startTime);
        const eTime = new Date(shiftData.endTime);

        if (eTime <= sTime) {
          results.failed.push({ shift: shiftData, error: 'End time must be after start time' });
          continue;
        }

        const shift = await db.shift.create({
          data: {
            name: shiftData.name || 'Regular Shift',
            startTime: sTime, endTime: eTime,
            status: 'scheduled', notes: shiftData.notes,
            userId: req.user!.id, guardId: shiftData.guardId, postId: shiftData.postId
          }
        });

        results.success.push(shift.id);
      } catch (error) {
        results.failed.push({ shift: shiftData, error: error instanceof Error ? error.message : 'Unknown error' });
      }
    }

    res.status(201).json({
      success: true,
      data: { created: results.success.length, failed: results.failed.length, total: shiftsData.length, results }
    });
  } catch (error) {
    console.error('Bulk create shifts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create shifts' }
    });
  }
});

export { router as shiftRoutes };
