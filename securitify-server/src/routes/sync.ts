import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET sync status
router.get('/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    // Get pending sync items count
    const pendingCount = await db.syncQueue.count({
      where: {
        status: 'PENDING',
        tenantId
      }
    });

    // Get failed sync items count
    const failedCount = await db.syncQueue.count({
      where: {
        status: 'FAILED',
        tenantId
      }
    });

    // Get last successful sync
    const lastSync = await db.syncLog.findFirst({
      where: {
        tenantId,
        status: 'SUCCESS'
      },
      orderBy: { createdAt: 'desc' }
    });

    // Get pending items breakdown by entity type
    const pendingByType = await db.syncQueue.groupBy({
      by: ['entityType'],
      where: {
        status: 'PENDING',
        tenantId
      },
      _count: true
    });

    res.json({
      success: true,
      data: {
        pendingChanges: pendingCount,
        failedChanges: failedCount,
        lastSyncAt: lastSync?.createdAt || null,
        lastSyncStatus: lastSync?.status || null,
        pendingByType: pendingByType.map(item => ({
          entityType: item.entityType,
          count: item._count
        })),
        cloudConnected: false, // Will be updated by background sync check
        syncEnabled: true
      }
    });
  } catch (error) {
    console.error('Get sync status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve sync status' }
    });
  }
});

// GET pending sync items
router.get('/pending', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 50, entityType } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {
      status: 'PENDING',
      tenantId: req.user!.tenantId
    };

    if (entityType) {
      where.entityType = entityType;
    }

    const [total, items] = await Promise.all([
      db.syncQueue.count({ where }),
      db.syncQueue.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'asc' }
      })
    ]);

    res.json({
      success: true,
      data: items,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        hasMore: skip + limitNum < total
      }
    });
  } catch (error) {
    console.error('Get pending sync items error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve pending items' }
    });
  }
});

// POST sync changes to cloud (mock implementation)
router.post('/push', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { batchSize = 100 } = req.body;

    // Get pending items
    const pendingItems = await db.syncQueue.findMany({
      where: {
        status: 'PENDING',
        tenantId: req.user!.tenantId
      },
      take: batchSize,
      orderBy: { createdAt: 'asc' }
    });

    if (pendingItems.length === 0) {
      return res.json({
        success: true,
        data: {
          synced: 0,
          message: 'No pending changes to sync'
        }
      });
    }

    const results = {
      success: [] as string[],
      failed: [] as { id: string; error: string }[]
    };

    for (const item of pendingItems) {
      try {
        // In a real implementation, this would send data to the cloud
        // For now, we simulate successful sync
        await db.syncQueue.update({
          where: { id: item.id },
          data: {
            status: 'SYNCED',
            syncedAt: new Date()
          }
        });

        results.success.push(item.id);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        await db.syncQueue.update({
          where: { id: item.id },
          data: {
            status: 'FAILED',
            error: errorMessage,
            attempts: { increment: 1 }
          }
        });

        results.failed.push({
          id: item.id,
          error: errorMessage
        });
      }
    }

    // Create sync log
    await db.syncLog.create({
      data: {
        type: 'PUSH',
        entityType: 'mixed',
        itemsCount: pendingItems.length,
        successCount: results.success.length,
        failedCount: results.failed.length,
        status: results.failed.length === 0 ? 'SUCCESS' : 'PARTIAL',
        tenantId: req.user!.tenantId
      }
    });

    res.json({
      success: true,
      data: {
        synced: results.success.length,
        failed: results.failed.length,
        results
      }
    });
  } catch (error) {
    console.error('Push sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to sync changes' }
    });
  }
});

// POST pull changes from cloud (mock implementation)
router.post('/pull', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { since } = req.body;

    // In a real implementation, this would fetch data from cloud
    // For now, we return empty data
    const lastSyncTime = since || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // Create sync log
    await db.syncLog.create({
      data: {
        type: 'PULL',
        entityType: 'mixed',
        itemsCount: 0,
        successCount: 0,
        failedCount: 0,
        status: 'SUCCESS',
        details: { since: lastSyncTime },
        tenantId: req.user!.tenantId
      }
    });

    res.json({
      success: true,
      data: {
        synced: 0,
        changes: [],
        message: 'No new changes from cloud'
      }
    });
  } catch (error) {
    console.error('Pull sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to pull changes' }
    });
  }
});

// POST full sync
router.post('/full', async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Mark all local changes as pending sync
    const entities = ['guard', 'shift', 'attendance', 'alert', 'incident', 'post', 'location'];

    for (const entityType of entities) {
      const model = db[entityType as keyof typeof db];
      if (model && typeof model.updateMany === 'function') {
        await model.updateMany({
          where: {
            deletedAt: null
          },
          data: {
            syncStatus: 'PENDING'
          }
        });
      }
    }

    // Create sync log
    await db.syncLog.create({
      data: {
        type: 'FULL',
        entityType: 'all',
        itemsCount: 0,
        successCount: 0,
        failedCount: 0,
        status: 'SUCCESS',
        tenantId: req.user!.tenantId
      }
    });

    res.json({
      success: true,
      data: {
        message: 'Full sync initiated',
        entities
      }
    });
  } catch (error) {
    console.error('Full sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to initiate full sync' }
    });
  }
});

// GET sync history/logs
router.get('/logs', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = {
      tenantId: req.user!.tenantId
    };

    if (status) {
      where.status = status;
    }

    const [total, logs] = await Promise.all([
      db.syncLog.count({ where }),
      db.syncLog.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' }
      })
    ]);

    res.json({
      success: true,
      data: logs,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        hasMore: skip + limitNum < total
      }
    });
  } catch (error) {
    console.error('Get sync logs error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve sync logs' }
    });
  }
});

// POST retry failed sync items
router.post('/retry', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { itemIds } = req.body;

    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Item IDs array is required' }
      });
    }

    // Reset status for failed items
    await db.syncQueue.updateMany({
      where: {
        id: { in: itemIds },
        status: 'FAILED',
        tenantId: req.user!.tenantId
      },
      data: {
        status: 'PENDING',
        attempts: 0,
        error: null
      }
    });

    res.json({
      success: true,
      data: {
        retried: itemIds.length,
        message: 'Failed items queued for retry'
      }
    });
  } catch (error) {
    console.error('Retry sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retry sync items' }
    });
  }
});

// DELETE clear synced items
router.delete('/cleared', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { beforeDate } = req.query;

    const where: Record<string, unknown> = {
      status: 'SYNCED',
      tenantId: req.user!.tenantId
    };

    if (beforeDate) {
      where.syncedAt = { lte: new Date(beforeDate as string) };
    } else {
      // Default to items older than 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      where.syncedAt = { lte: sevenDaysAgo };
    }

    const deleted = await db.syncQueue.deleteMany({ where });

    res.json({
      success: true,
      data: {
        deleted: deleted.count,
        message: 'Synced items cleared'
      }
    });
  } catch (error) {
    console.error('Clear sync items error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to clear synced items' }
    });
  }
});

// GET sync conflicts
router.get('/conflicts', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const conflicts = await db.syncConflict.findMany({
      where: {
        tenantId: req.user!.tenantId,
        resolved: false
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: conflicts
    });
  } catch (error) {
    console.error('Get sync conflicts error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve conflicts' }
    });
  }
});

// POST resolve conflict
router.post('/conflicts/:id/resolve', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { resolution, data } = req.body;

    const conflict = await db.syncConflict.findFirst({
      where: {
        id,
        tenantId: req.user!.tenantId
      }
    });

    if (!conflict) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Conflict not found' }
      });
    }

    // Update conflict record
    await db.syncConflict.update({
      where: { id },
      data: {
        resolved: true,
        resolvedAt: new Date(),
        resolvedBy: req.user!.id,
        resolution,
        resolvedData: data
      }
    });

    res.json({
      success: true,
      data: {
        message: 'Conflict resolved successfully'
      }
    });
  } catch (error) {
    console.error('Resolve conflict error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to resolve conflict' }
    });
  }
});

// GET entity sync status
router.get('/entity/:entityType', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { entityType } = req.params;

    const [synced, pending, errored, total] = await Promise.all([
      db[entityType as keyof typeof db]?.count({
        where: { deletedAt: null, syncStatus: 'SYNCED' }
      }) || 0,
      db[entityType as keyof typeof db]?.count({
        where: { deletedAt: null, syncStatus: 'PENDING' }
      }) || 0,
      db[entityType as keyof typeof db]?.count({
        where: { deletedAt: null, syncStatus: 'ERROR' }
      }) || 0,
      db[entityType as keyof typeof db]?.count({
        where: { deletedAt: null }
      }) || 0
    ]);

    res.json({
      success: true,
      data: {
        entityType,
        synced,
        pending,
        errored,
        total,
        syncPercentage: total > 0 ? Math.round((synced / total) * 100) : 100
      }
    });
  } catch (error) {
    console.error('Get entity sync status error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve entity sync status' }
    });
  }
});

// POST queue item for sync
router.post('/queue', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { entityType, entityId, operation, payload } = req.body;

    if (!entityType || !entityId || !operation) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Entity type, ID, and operation are required' }
      });
    }

    const validOperations = ['CREATE', 'UPDATE', 'DELETE'];
    if (!validOperations.includes(operation)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_OPERATION', message: `Operation must be one of: ${validOperations.join(', ')}` }
      });
    }

    const queueItem = await db.syncQueue.create({
      data: {
        entityType,
        entityId,
        operation,
        payload: payload || {},
        status: 'PENDING',
        attempts: 0,
        tenantId: req.user!.tenantId
      }
    });

    res.status(201).json({
      success: true,
      data: queueItem
    });
  } catch (error) {
    console.error('Queue sync item error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to queue sync item' }
    });
  }
});

export { router as syncRoutes };
