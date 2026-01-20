import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET all attendance records with pagination and filtering
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, guardId, shiftId, status, startDate, endDate, search } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {
      deletedAt: null,
      guard: {
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    };

    if (guardId) where.guardId = guardId;
    if (shiftId) where.shiftId = shiftId;
    if (status) where.status = status;

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) (where.createdAt as Record<string, Date>).gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        (where.createdAt as Record<string, Date>).lte = end;
      }
    }

    if (search) {
      where.OR = [
        { guard: { name: { contains: search as string } } },
        { notes: { contains: search as string } }
      ];
    }

    const [total, attendance] = await Promise.all([
      db.attendance.count({ where }),
      db.attendance.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          guard: { select: { id: true, name: true, phone: true, employeeId: true, photo: true } },
          shift: {
            select: {
              id: true, name: true, startTime: true, endTime: true,
              post: { select: { id: true, name: true } }
            }
          }
        }
      })
    ]);

    res.json({
      success: true,
      data: attendance,
      meta: { page: pageNum, limit: limitNum, total, hasMore: skip + limitNum < total }
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve attendance records' }
    });
  }
});

// GET attendance by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const attendance = await db.attendance.findFirst({
      where: {
        id,
        deletedAt: null,
        guard: { deletedAt: null, user: { tenantId: req.user!.tenantId } }
      },
      include: {
        guard: { select: { id: true, name: true, phone: true, employeeId: true, photo: true } },
        shift: {
          select: {
            id: true, name: true, startTime: true, endTime: true,
            post: { select: { id: true, name: true, address: true } }
          }
        }
      }
    });

    if (!attendance) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Attendance record not found' }
      });
    }

    res.json({ success: true, data: attendance });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve attendance record' }
    });
  }
});

// POST create new attendance (check-in)
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { guardId, shiftId, checkInTime, checkInLat, checkInLng, verification, notes, deviceId } = req.body;

    if (!guardId) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Guard ID is required' }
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

    // Check for existing attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existingAttendance = await db.attendance.findFirst({
      where: { guardId, checkInTime: { gte: today, lt: tomorrow }, deletedAt: null }
    });

    if (existingAttendance && !existingAttendance.checkOutTime) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_CHECKED_IN', message: 'Guard has already checked in today' }
      });
    }

    const checkIn = checkInTime ? new Date(checkInTime) : new Date();
    const attendance = await db.attendance.create({
      data: {
        checkInTime: checkIn,
        checkInLat, checkInLng,
        verification: verification || 'gps',
        notes, deviceId,
        guardId,
        shiftId,
        status: 'present'
      }
    });

    // Audit log
    await db.auditLog.create({
      data: {
        action: 'CHECK_IN', entityType: 'Attendance', entityId: attendance.id,
        userId: req.user!.id, tenantId: req.user!.tenantId,
        details: { guardId, guardName: guard.name, checkInTime: checkIn.toISOString() }
      }
    });

    // Real-time update
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('attendance-update', {
        type: 'check-in', guardId, guardName: guard.name,
        attendanceId: attendance.id, timestamp: attendance.checkInTime
      });
    }

    res.status(201).json({ success: true, data: attendance });
  } catch (error) {
    console.error('Create attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create attendance record' }
    });
  }
});

// PUT update attendance (check-out)
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { checkOutTime, checkOutLat, checkOutLng, notes } = req.body;

    const existingAttendance = await db.attendance.findFirst({
      where: {
        id,
        deletedAt: null,
        guard: { deletedAt: null, user: { tenantId: req.user!.tenantId } }
      },
      include: { guard: true }
    });

    if (!existingAttendance) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Attendance record not found' }
      });
    }

    if (existingAttendance.checkOutTime) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_CHECKED_OUT', message: 'Guard has already checked out' }
      });
    }

    const checkOut = checkOutTime ? new Date(checkOutTime) : new Date();
    const checkIn = existingAttendance.checkInTime;
    const durationMs = checkOut.getTime() - checkIn.getTime();
    const durationHours = Math.round((durationMs / (1000 * 60 * 60)) * 100) / 100;

    const attendance = await db.attendance.update({
      where: { id },
      data: { checkOutTime: checkOut, checkOutLat, checkOutLng, notes }
    });

    await db.auditLog.create({
      data: {
        action: 'CHECK_OUT', entityType: 'Attendance', entityId: attendance.id,
        userId: req.user!.id, tenantId: req.user!.tenantId,
        details: { guardId: existingAttendance.guardId, guardName: existingAttendance.guard.name, durationHours }
      }
    });

    // Real-time update
    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('attendance-update', {
        type: 'check-out', guardId: existingAttendance.guardId, guardName: existingAttendance.guard.name,
        attendanceId: attendance.id, timestamp: checkOut
      });
    }

    res.json({ success: true, data: { ...attendance, durationHours } });
  } catch (error) {
    console.error('Update attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update attendance record' }
    });
  }
});

// DELETE attendance
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existingAttendance = await db.attendance.findFirst({
      where: {
        id,
        deletedAt: null,
        guard: { deletedAt: null, user: { tenantId: req.user!.tenantId } }
      }
    });

    if (!existingAttendance) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Attendance record not found' }
      });
    }

    await db.attendance.update({ where: { id }, data: { deletedAt: new Date() } });

    res.json({ success: true, message: 'Attendance record deleted' });
  } catch (error) {
    console.error('Delete attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete attendance record' }
    });
  }
});

// GET attendance statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    const [present, absent, late, early, pending, totalGuards] = await Promise.all([
      db.attendance.count({ where: { status: 'present', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
      db.attendance.count({ where: { status: 'absent', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
      db.attendance.count({ where: { status: 'late', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
      db.attendance.count({ where: { status: 'early', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
      db.attendance.count({ where: { status: 'pending', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
      db.guard.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } })
    ]);

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        present, absent, late, early, pending,
        totalGuards,
        checkedIn: present + late + early,
        attendanceRate: totalGuards > 0 ? Math.round(((present + late) / totalGuards) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve attendance statistics' }
    });
  }
});

// POST quick check-in (mobile app)
router.post('/quick-checkin', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { latitude, longitude, verification, deviceId, shiftId } = req.body;

    const guard = await db.guard.findFirst({
      where: { userId: req.user!.id, deletedAt: null }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard profile not found' }
      });
    }

    if (guard.status !== 'active') {
      return res.status(403).json({
        success: false,
        error: { code: 'GUARD_INACTIVE', message: 'Guard account is not active' }
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existingAttendance = await db.attendance.findFirst({
      where: { guardId: guard.id, checkInTime: { gte: today, lt: tomorrow }, deletedAt: null }
    });

    if (existingAttendance && !existingAttendance.checkOutTime) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_CHECKED_IN', message: 'Already checked in today' }
      });
    }

    const attendance = await db.attendance.create({
      data: {
        checkInTime: new Date(), checkInLat: latitude, checkInLng: longitude,
        verification: verification || 'gps', deviceId, guardId: guard.id, shiftId, status: 'present'
      }
    });

    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('attendance-update', {
        type: 'check-in', guardId: guard.id, guardName: guard.name,
        attendanceId: attendance.id, timestamp: attendance.checkInTime
      });
    }

    res.status(201).json({ success: true, data: attendance });
  } catch (error) {
    console.error('Quick check-in error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to check in' }
    });
  }
});

// POST quick check-out (mobile app)
router.post('/quick-checkout', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { latitude, longitude, notes } = req.body;

    const guard = await db.guard.findFirst({
      where: { userId: req.user!.id, deletedAt: null }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard profile not found' }
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const attendance = await db.attendance.findFirst({
      where: { guardId: guard.id, checkInTime: { gte: today, lt: tomorrow }, deletedAt: null }
    });

    if (!attendance) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'No check-in record found for today' }
      });
    }

    if (attendance.checkOutTime) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_CHECKED_OUT', message: 'Already checked out today' }
      });
    }

    const updatedAttendance = await db.attendance.update({
      where: { id: attendance.id },
      data: { checkOutTime: new Date(), checkOutLat: latitude, checkOutLng: longitude, notes }
    });

    const { io } = await import('../index.js');
    if (io) {
      io.to(`tenant_${req.user!.tenantId}`).emit('attendance-update', {
        type: 'check-out', guardId: guard.id, guardName: guard.name,
        attendanceId: updatedAttendance.id, timestamp: updatedAttendance.checkOutTime
      });
    }

    res.json({ success: true, data: updatedAttendance });
  } catch (error) {
    console.error('Quick check-out error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to check out' }
    });
  }
});

// GET today's attendance for current user
router.get('/my-today', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const guard = await db.guard.findFirst({
      where: { userId: req.user!.id, deletedAt: null }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard profile not found' }
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const attendance = await db.attendance.findFirst({
      where: { guardId: guard.id, checkInTime: { gte: today, lt: tomorrow }, deletedAt: null }
    });

    res.json({
      success: true,
      data: {
        isCheckedIn: !!attendance,
        isCheckedOut: !!attendance?.checkOutTime,
        attendance
      }
    });
  } catch (error) {
    console.error('Get my today attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve attendance' }
    });
  }
});

export { router as attendanceRoutes };
