import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// Interface for post creation
interface CreatePostRequest {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  description?: string;
  status?: 'active' | 'inactive' | 'maintenance';
  contactPerson?: string;
  contactPhone?: string;
  operatingHours?: string;
  securityLevel?: 'low' | 'medium' | 'high' | 'critical';
  checkpoints?: CheckpointRequest[];
}

interface CheckpointRequest {
  name: string;
  latitude: number;
  longitude: number;
  order: number;
}

// GET all posts with pagination and filtering
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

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
        { address: { contains: search as string } }
      ];
    }

    const [total, posts] = await Promise.all([
      db.post.count({ where }),
      db.post.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { name: 'asc' },
        include: {
          guard: {
            select: {
              id: true,
              name: true,
              phone: true,
              photo: true
            }
          },
          _count: {
            select: {
              checkpoints: true,
              shifts: true
            }
          }
        }
      })
    ]);

    res.json({
      success: true,
      data: posts,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        hasMore: skip + limitNum < total
      }
    });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve posts' }
    });
  }
});

// GET post by ID
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const post = await db.post.findFirst({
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
            photo: true,
            status: true
          }
        },
        checkpoints: {
          orderBy: { order: 'asc' }
        },
        geofences: true,
        shifts: {
          take: 10,
          orderBy: { startTime: 'desc' },
          include: {
            guard: {
              select: {
                id: true,
                name: true
              }
            }
          }
        }
      }
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    res.json({
      success: true,
      data: post
    });
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve post' }
    });
  }
});

// POST create new post
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data: CreatePostRequest = req.body;

    if (!data.name || !data.address || data.latitude === undefined || data.longitude === undefined) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Name, address, latitude, and longitude are required' }
      });
    }

    const post = await db.post.create({
      data: {
        name: data.name,
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
        description: data.description,
        status: data.status || 'active',
        contactPerson: data.contactPerson,
        contactPhone: data.contactPhone,
        operatingHours: data.operatingHours,
        securityLevel: data.securityLevel || 'medium',
        userId: req.user!.id
      }
    });

    // Create checkpoints if provided
    if (data.checkpoints && Array.isArray(data.checkpoints)) {
      await db.checkpoint.createMany({
        data: data.checkpoints.map(cp => ({
          name: cp.name,
          latitude: cp.latitude,
          longitude: cp.longitude,
          order: cp.order,
          postId: post.id,
          userId: req.user!.id
        }))
      });
    }

    const createdPost = await db.post.findUnique({
      where: { id: post.id },
      include: {
        checkpoints: {
          orderBy: { order: 'asc' }
        }
      }
    });

    res.status(201).json({
      success: true,
      data: createdPost
    });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to create post' }
    });
  }
});

// PUT update post
router.put('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const existingPost = await db.post.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingPost) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    const updateData: Record<string, unknown> = {};

    const allowedFields = ['name', 'address', 'latitude', 'longitude', 'description', 'status', 'contactPerson', 'contactPhone', 'operatingHours', 'securityLevel'];
    allowedFields.forEach(field => {
      if (data[field] !== undefined) {
        updateData[field] = data[field];
      }
    });

    const post = await db.post.update({
      where: { id },
      data: updateData
    });

    res.json({
      success: true,
      data: post
    });
  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to update post' }
    });
  }
});

// DELETE post (soft delete)
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const existingPost = await db.post.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!existingPost) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    await db.post.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 'inactive'
      }
    });

    res.json({
      success: true,
      message: 'Post deactivated successfully'
    });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete post' }
    });
  }
});

// GET post statistics
router.get('/stats/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    const [total, active, inactive, maintenance, withGuards] = await Promise.all([
      db.post.count({ where: { deletedAt: null, user: { tenantId } } }),
      db.post.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
      db.post.count({ where: { status: 'inactive', deletedAt: null, user: { tenantId } } }),
      db.post.count({ where: { status: 'maintenance', deletedAt: null, user: { tenantId } } }),
      db.post.count({
        where: {
          deletedAt: null,
          user: { tenantId },
          guardId: { not: null }
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        total,
        active,
        inactive,
        maintenance,
        withGuards,
        coverageRate: total > 0 ? Math.round((withGuards / total) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Get post stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve post statistics' }
    });
  }
});

// PATCH assign guard to post
router.patch('/:id/assign-guard', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { guardId } = req.body;

    const post = await db.post.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    if (guardId) {
      const guard = await db.guard.findFirst({
        where: {
          id: guardId,
          deletedAt: null,
          status: 'active',
          user: { tenantId: req.user!.tenantId }
        }
      });

      if (!guard) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Guard not found or inactive' }
        });
      }
    }

    const updatedPost = await db.post.update({
      where: { id },
      data: {
        guardId: guardId || null
      }
    });

    res.json({
      success: true,
      data: updatedPost
    });
  } catch (error) {
    console.error('Assign guard to post error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to assign guard' }
    });
  }
});

// POST add checkpoint to post
router.post('/:id/checkpoints', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, latitude, longitude, order } = req.body;

    const post = await db.post.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    const checkpoint = await db.checkpoint.create({
      data: {
        name,
        latitude,
        longitude,
        order: order || 0,
        postId: id,
        userId: req.user!.id
      }
    });

    res.status(201).json({
      success: true,
      data: checkpoint
    });
  } catch (error) {
    console.error('Add checkpoint error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to add checkpoint' }
    });
  }
});

// GET checkpoints for post
router.get('/:id/checkpoints', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const post = await db.post.findFirst({
      where: {
        id,
        deletedAt: null,
        user: { tenantId: req.user!.tenantId }
      }
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Post not found' }
      });
    }

    const checkpoints = await db.checkpoint.findMany({
      where: { postId: id },
      orderBy: { order: 'asc' }
    });

    res.json({
      success: true,
      data: checkpoints
    });
  } catch (error) {
    console.error('Get checkpoints error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve checkpoints' }
    });
  }
});

// DELETE checkpoint
router.delete('/checkpoints/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const checkpoint = await db.checkpoint.findFirst({
      where: {
        id,
        post: {
          deletedAt: null,
          user: { tenantId: req.user!.tenantId }
        }
      }
    });

    if (!checkpoint) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Checkpoint not found' }
      });
    }

    await db.checkpoint.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Checkpoint deleted successfully'
    });
  } catch (error) {
    console.error('Delete checkpoint error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to delete checkpoint' }
    });
  }
});

// GET active posts with current guard
router.get('/active/with-guards', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const posts = await db.post.findMany({
      where: {
        status: 'active',
        deletedAt: null,
        user: { tenantId: req.user!.tenantId },
        guardId: { not: null }
      },
      orderBy: { name: 'asc' },
      include: {
        guard: {
          select: {
            id: true,
            name: true,
            phone: true,
            photo: true,
            status: true
          }
        }
      }
    });

    res.json({
      success: true,
      data: posts
    });
  } catch (error) {
    console.error('Get active posts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve active posts' }
    });
  }
});

export { router as postRoutes };
