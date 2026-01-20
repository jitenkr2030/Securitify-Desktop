import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface for guard creation
interface CreateGuardRequest {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  status?: 'active' | 'inactive' | 'on_leave' | 'terminated';
  salary?: number;
  hourlyRate?: number;
  employeeId?: string;
  aadhaarNumber?: string;
  panNumber?: string;
  dateOfBirth?: string;
  dateOfJoining?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  qualification?: string;
  experience?: number;
  skills?: string[];
  notes?: string;
}

// Interface for guard update
interface UpdateGuardRequest extends Partial<CreateGuardRequest> {}

// GET all guards with pagination and filtering
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      status,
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

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { name: { contains: search as string } },
        { phone: { contains: search as string } },
        { email: { contains: search as string } },
        { employeeId: { contains: search as string } }
      ];
    }

    // Get total count
    const total = await db.guard.count({ where });

    // Get guards with pagination
    const guards = await db.guard.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: {
        [sortBy as string]: sortOrder
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            status: true
          }
        }
      }
    });

    res.json({
      success: true,
      data: guards.map(guard => ({
        id: guard.id,
        name: guard.name,
        phone: guard.phone,
        email: guard.email,
        address: guard.address,
        photo: guard.photo,
        status: guard.status,
        salary: guard.salary,
        hourlyRate: guard.hourlyRate,
        employeeId: guard.employeeId,
        aadhaarNumber: guard.aadhaarNumber,
        panNumber: guard.panNumber,
        dateOfBirth: guard.dateOfBirth,
        dateOfJoining: guard.dateOfJoining,
        emergencyContactName: guard.emergencyContactName,
        emergencyContactPhone: guard.emergencyContactPhone,
        emergencyContactRelation: guard.emergencyContactRelation,
        qualification: guard.qualification,
        experience: guard.experience,
        skills: guard.skills,
        notes: guard.notes,
        createdAt: guard.createdAt,
        updatedAt: guard.updatedAt,
        user: guard.user
      })),
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        hasMore: skip + limitNum < total
      }
    });
  } catch (error) {
    console.error('Get guards error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve guards' }
    });
  }
});

// GET guard by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const guard = await db.guard.findFirst({
      where: {
        id,
        deletedAt: null,
        user: {
          tenantId: req.user!.tenantId
        }
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            status: true,
            lastLogin: true
          }
        },
        shifts: {
          take: 10,
          orderBy: { startTime: 'desc' }
        },
        attendance: {
          take: 10,
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!guard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard not found' }
      });
    }

    res.json({
      success: true,
      data: guard
    });
  } catch (error) {
    console.error('Get guard error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve guard' }
    });
  }
});

// POST create new guard
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data: CreateGuardRequest = req.body;

    // Validate required fields
    if (!data.name || !data.phone) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name and phone are required' }
      });
    }

    // Check for duplicate phone number
    const existingGuard = await db.guard.findFirst({
      where: {
        phone: data.phone,
        deletedAt: null
      }
    });

    if (existingGuard) {
      return res.status(409).json({
        success: false,
        error: { code: 'DUPLICATE_PHONE', message: 'A guard with this phone number already exists' }
      });
    }

    // Check for duplicate email if provided
    if (data.email) {
      const existingEmail = await db.guard.findFirst({
        where: {
          email: data.email,
          deletedAt: null
        }
      });

      if (existingEmail) {
        return res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_EMAIL', message: 'A guard with this email already exists' }
        });
      }
    }

    // Create user account for the guard
    const user = await db.user.create({
      data: {
        email: data.email || `guard_${Date.now()}@securitify.local`,
        name: data.name,
        role: 'guard',
        status: data.status === 'inactive' || data.status === 'terminated' ? 'inactive' : 'active',
        tenantId: req.user!.tenantId
      }
    });

    // Generate employee ID if not provided
    const employeeId = data.employeeId || `GRD-${Date.now().toString(36).toUpperCase()}`;

    // Create guard profile
    const guard = await db.guard.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email,
        address: data.address,
        status: data.status || 'active',
        salary: data.salary || 0,
        hourlyRate: data.hourlyRate,
        employeeId,
        aadhaarNumber: data.aadhaarNumber,
        panNumber: data.panNumber,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        dateOfJoining: data.dateOfJoining ? new Date(data.dateOfJoining) : new Date(),
        emergencyContactName: data.emergencyContactName,
        emergencyContactPhone: data.emergencyContactPhone,
        emergencyContactRelation: data.emergencyContactRelation,
        qualification: data.qualification,
        experience: data.experience,
        skills: data.skills || [],
        notes: data.notes,
        userId: user.id
      }
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        action: 'CREATE',
        entityType: 'Guard',
        entityId: guard.id,
        userId: req.user!.id,
        tenantId: req.user!.tenantId,
        details: { name: guard.name, employeeId: guard.employeeId }
      }
    });

    res.status(201).json({
      success: true,
      data: guard
    });
  } catch (error) {
    console.error('Create guard error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create guard' }
    });
  }
});

// PUT update guard
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const data: UpdateGuardRequest = req.body;

    // Check if guard exists
    const existingGuard = await db.guard.findFirst({
      where: {
        id,
        deletedAt: null,
        user: {
          tenantId: req.user!.tenantId
        }
      }
    });

    if (!existingGuard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard not found' }
      });
    }

    // Check for duplicate phone if being changed
    if (data.phone && data.phone !== existingGuard.phone) {
      const phoneConflict = await db.guard.findFirst({
        where: {
          phone: data.phone,
          deletedAt: null,
          id: { not: id }
        }
      });

      if (phoneConflict) {
        return res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_PHONE', message: 'A guard with this phone number already exists' }
        });
      }
    }

    // Check for duplicate email if being changed
    if (data.email && data.email !== existingGuard.email) {
      const emailConflict = await db.guard.findFirst({
        where: {
          email: data.email,
          deletedAt: null,
          id: { not: id }
        }
      });

      if (emailConflict) {
        return res.status(409).json({
          success: false,
          error: { code: 'DUPLICATE_EMAIL', message: 'A guard with this email already exists' }
        });
      }
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {};

    // Map allowed fields
    const allowedFields = [
      'name', 'phone', 'email', 'address', 'status', 'salary', 'hourlyRate',
      'employeeId', 'aadhaarNumber', 'panNumber', 'dateOfBirth', 'dateOfJoining',
      'emergencyContactName', 'emergencyContactPhone', 'emergencyContactRelation',
      'qualification', 'experience', 'skills', 'notes'
    ];

    allowedFields.forEach(field => {
      if (data[field as keyof UpdateGuardRequest] !== undefined) {
        if (field === 'dateOfBirth' || field === 'dateOfJoining') {
          updateData[field] = data[field as keyof UpdateGuardRequest] 
            ? new Date(data[field as keyof UpdateGuardRequest] as string) 
            : null;
        } else if (field === 'skills') {
          updateData[field] = data[field as keyof UpdateGuardRequest] || [];
        } else {
          updateData[field] = data[field as keyof UpdateGuardRequest];
        }
      }
    });

    // Update guard
    const guard = await db.guard.update({
      where: { id },
      data: updateData
    });

    // Update user status if guard status changed
    if (data.status) {
      const userStatus = data.status === 'terminated' ? 'inactive' : 
                         data.status === 'active' ? 'active' : 'active';
      
      await db.user.update({
        where: { id: existingGuard.userId },
        data: { status: userStatus }
      });
    }

    // Create audit log
    await db.auditLog.create({
      data: {
        action: 'UPDATE',
        entityType: 'Guard',
        entityId: guard.id,
        userId: req.user!.id,
        tenantId: req.user!.tenantId,
        details: { changes: updateData }
      }
    });

    res.json({
      success: true,
      data: guard
    });
  } catch (error) {
    console.error('Update guard error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update guard' }
    });
  }
});

// DELETE guard (soft delete)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { permanent } = req.query;

    const existingGuard = await db.guard.findFirst({
      where: {
        id,
        deletedAt: null,
        user: {
          tenantId: req.user!.tenantId
        }
      }
    });

    if (!existingGuard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard not found' }
      });
    }

    // Permanent delete if requested (only for testing/cleanup)
    if (permanent === 'true') {
      // Delete related records first
      await db.attendance.deleteMany({ where: { guardId: id } });
      await db.shift.deleteMany({ where: { guardId: id } });
      await db.location.deleteMany({ where: { guardId: id } });
      await db.alert.deleteMany({ where: { guardId: id } });
      await db.guard.delete({ where: { id } });
      
      // Delete user account
      await db.user.delete({ where: { id: existingGuard.userId } });

      await db.auditLog.create({
        data: {
          action: 'DELETE',
          entityType: 'Guard',
          entityId: id,
          userId: req.user!.id,
          tenantId: req.user!.tenantId,
          details: { permanent: true, name: existingGuard.name }
        }
      });
    } else {
      // Soft delete
      await db.guard.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          status: 'terminated'
        }
      });

      // Deactivate user account
      await db.user.update({
        where: { id: existingGuard.userId },
        data: { status: 'inactive' }
      });

      await db.auditLog.create({
        data: {
          action: 'DELETE',
          entityType: 'Guard',
          entityId: id,
          userId: req.user!.id,
          tenantId: req.user!.tenantId,
          details: { permanent: false, name: existingGuard.name }
        }
      });
    }

    res.json({
      success: true,
      message: permanent === 'true' ? 'Guard permanently deleted' : 'Guard deactivated successfully'
    });
  } catch (error) {
    console.error('Delete guard error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete guard' }
    });
  }
});

// GET guard statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    const [
      totalGuards,
      activeGuards,
      onLeaveGuards,
      inactiveGuards,
      onDutyToday
    ] = await Promise.all([
      db.guard.count({ where: { deletedAt: null, user: { tenantId } } }),
      db.guard.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
      db.guard.count({ where: { status: 'on_leave', deletedAt: null, user: { tenantId } } }),
      db.guard.count({ where: { status: 'inactive', deletedAt: null, user: { tenantId } } }),
      db.guard.count({
        where: {
          deletedAt: null,
          user: { tenantId },
          shifts: {
            some: {
              startTime: { lte: new Date() },
              endTime: { gte: new Date() }
            }
          }
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        totalGuards,
        activeGuards,
        onLeaveGuards,
        inactiveGuards,
        onDutyToday,
        utilizationRate: totalGuards > 0 ? Math.round((onDutyToday / totalGuards) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get guard stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve guard statistics' }
    });
  }
});

// POST bulk import guards
router.post('/bulk-import', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { guards: guardsData } = req.body;

    if (!Array.isArray(guardsData) || guardsData.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Guards array is required' }
      });
    }

    const results = {
      success: [] as string[],
      failed: [] as { guard: unknown; error: string }[]
    };

    for (const guardData of guardsData) {
      try {
        // Check for duplicates
        const existingGuard = await db.guard.findFirst({
          where: {
            OR: [
              { phone: guardData.phone },
              guardData.email ? { email: guardData.email } : {}
            ],
            deletedAt: null
          }
        });

        if (existingGuard) {
          results.failed.push({
            guard: guardData,
            error: 'Duplicate phone or email'
          });
          continue;
        }

        // Create user
        const user = await db.user.create({
          data: {
            email: guardData.email || `guard_${Date.now()}@securitify.local`,
            name: guardData.name,
            role: 'guard',
            status: 'active',
            tenantId: req.user!.tenantId
          }
        });

        // Create guard
        const guard = await db.guard.create({
          data: {
            name: guardData.name,
            phone: guardData.phone,
            email: guardData.email,
            address: guardData.address,
            status: guardData.status || 'active',
            salary: guardData.salary || 0,
            employeeId: guardData.employeeId || `GRD-${Date.now().toString(36).toUpperCase()}`,
            dateOfJoining: guardData.dateOfJoining ? new Date(guardData.dateOfJoining) : new Date(),
            emergencyContactName: guardData.emergencyContactName,
            emergencyContactPhone: guardData.emergencyContactPhone,
            emergencyContactRelation: guardData.emergencyContactRelation,
            userId: user.id
          }
        });

        results.success.push(guard.id);
      } catch (error) {
        results.failed.push({
          guard: guardData,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    res.status(201).json({
      success: true,
      data: {
        imported: results.success.length,
        failed: results.failed.length,
        total: guardsData.length,
        results
      }
    });
  } catch (error) {
    console.error('Bulk import error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to import guards' }
    });
  }
});

// PATCH update guard status
router.patch('/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['active', 'inactive', 'on_leave', 'terminated'];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        error: { 
          code: 'VALIDATION_ERROR', 
          message: `Status must be one of: ${validStatuses.join(', ')}` 
        }
      });
    }

    const existingGuard = await db.guard.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingGuard) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Guard not found' }
      });
    }

    const guard = await db.guard.update({
      where: { id },
      data: {
        status,
        // If terminating, also update user status
        ...(status === 'terminated' ? {
          user: {
            update: { status: 'inactive' }
          }
        } : {})
      }
    });

    await db.auditLog.create({
      data: {
        action: 'STATUS_CHANGE',
        entityType: 'Guard',
        entityId: guard.id,
        userId: req.user!.id,
        tenantId: req.user!.tenantId,
        details: { oldStatus: existingGuard.status, newStatus: status }
      }
    });

    res.json({
      success: true,
      data: guard
    });
  } catch (error) {
    console.error('Update guard status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update guard status' }
    });
  }
});

export { router as guardRoutes };
