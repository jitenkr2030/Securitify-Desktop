import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET dashboard overview statistics
router.get('/overview', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    // Parallel fetch all dashboard metrics
    const [
      guardStats,
      attendanceStats,
      shiftStats,
      alertStats,
      incidentStats,
      postStats,
      deviceStats
    ] = await Promise.all([
      // Guard statistics
      Promise.all([
        db.guard.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
        db.guard.count({ where: { status: 'on_leave', deletedAt: null, user: { tenantId } } }),
        db.guard.count({ where: { deletedAt: null, user: { tenantId } } })
      ]),
      // Attendance for today
      Promise.all([
        db.attendance.count({ where: { status: 'present', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
        db.attendance.count({ where: { status: 'late', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
        db.attendance.count({ where: { status: 'absent', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } })
      ]),
      // Shifts for today
      Promise.all([
        db.shift.count({ where: { status: 'in_progress', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
        db.shift.count({ where: { status: 'scheduled', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
        db.shift.count({ where: { status: 'completed', startTime: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } })
      ]),
      // Active alerts
      Promise.all([
        db.alert.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
        db.alert.count({ where: { status: 'active', severity: 'critical', deletedAt: null, user: { tenantId } } }),
        db.alert.count({ where: { status: 'active', type: 'sos', deletedAt: null, user: { tenantId } } })
      ]),
      // Incidents today
      Promise.all([
        db.incident.count({ where: { occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
        db.incident.count({ where: { status: 'reported', occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } })
      ]),
      // Post statistics
      Promise.all([
        db.post.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
        db.post.count({ where: { guardId: { not: null }, status: 'active', deletedAt: null, user: { tenantId } } })
      ]),
      // Device statistics
      Promise.all([
        db.device.count({ where: { status: 'approved', tenantId } }),
        db.device.count({ where: { status: 'approved', tenantId, lastSyncAt: { gte: new Date(Date.now() - 5 * 60 * 1000) } } })
      ])
    ]);

    const totalGuards = guardStats[2];
    const activeGuards = guardStats[0];
    const onLeaveGuards = guardStats[1];
    const onDutyGuards = attendanceStats[0] + attendanceStats[1];

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        guards: {
          total: totalGuards,
          active: activeGuards,
          onLeave: onLeaveGuards,
          onDuty: onDutyGuards,
          utilizationRate: totalGuards > 0 ? Math.round((onDutyGuards / totalGuards) * 100) : 0
        },
        attendance: {
          present: attendanceStats[0],
          late: attendanceStats[1],
          absent: attendanceStats[2],
          attendanceRate: (attendanceStats[0] + attendanceStats[1] + attendanceStats[2]) > 0 
            ? Math.round(((attendanceStats[0] + attendanceStats[1]) / (attendanceStats[0] + attendanceStats[1] + attendanceStats[2])) * 100) 
            : 0
        },
        shifts: {
          inProgress: shiftStats[0],
          scheduled: shiftStats[1],
          completed: shiftStats[2]
        },
        alerts: {
          active: alertStats[0],
          critical: alertStats[1],
          sos: alertStats[2]
        },
        incidents: {
          today: incidentStats[0],
          pending: incidentStats[1]
        },
        posts: {
          total: postStats[0],
          withGuards: postStats[1]
        },
        devices: {
          connected: deviceStats[1],
          totalApproved: deviceStats[0]
        }
      }
    });
  } catch (error) {
    console.error('Get dashboard overview error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve dashboard data' }
    });
  }
});

// GET live tracking data for dashboard
router.get('/live-tracking', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    // Get guards currently on duty with their latest locations
    const now = new Date();

    const onDutyGuards = await db.guard.findMany({
      where: {
        deletedAt: null,
        status: 'active',
        user: { tenantId },
        shifts: {
          some: {
            startTime: { lte: now },
            endTime: { gte: now },
            status: { in: ['scheduled', 'in_progress'] },
            deletedAt: null
          }
        }
      },
      select: {
        id: true,
        name: true,
        phone: true,
        photo: true,
        status: true
      }
    });

    // Get latest location for each guard
    const guardLocations = await Promise.all(
      onDutyGuards.map(async (guard) => {
        const location = await db.location.findFirst({
          where: { guardId: guard.id },
          orderBy: { createdAt: 'desc' }
        });

        const currentShift = await db.shift.findFirst({
          where: {
            guardId: guard.id,
            startTime: { lte: now },
            endTime: { gte: now },
            deletedAt: null
          },
          include: {
            post: {
              select: {
                id: true,
                name: true,
                address: true,
                latitude: true,
                longitude: true
              }
            }
          }
        });

        // Check if guard is within geofence of post
        let isInGeofence = false;
        if (location && currentShift?.post) {
          const distance = calculateDistance(
            location.latitude, location.longitude,
            currentShift.post.latitude, currentShift.post.longitude
          );
          isInGeofence = distance <= 0.1; // 100 meters
        }

        return {
          guard,
          location: location ? {
            latitude: location.latitude,
            longitude: location.longitude,
            timestamp: location.createdAt,
            speed: location.speed,
            accuracy: location.accuracy
          } : null,
          currentShift: currentShift ? {
            id: currentShift.id,
            name: currentShift.name,
            startTime: currentShift.startTime,
            endTime: currentShift.endTime,
            post: currentShift.post
          } : null,
          isInGeofence
        };
      })
    );

    res.json({
      success: true,
      data: {
        totalGuardsOnDuty: guardLocations.length,
        guards: guardLocations
      }
    });
  } catch (error) {
    console.error('Get live tracking error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve live tracking data' }
    });
  }
});

// GET recent activity feed
router.get('/activity-feed', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { limit = 20 } = req.query;
    const limitNum = parseInt(limit as string);
    const tenantId = req.user!.tenantId;

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Get recent attendance check-ins
    const recentCheckIns = await db.attendance.findMany({
      where: {
        createdAt: { gte: oneHourAgo },
        deletedAt: null,
        guard: { deletedAt: null, user: { tenantId } }
      },
      take: Math.floor(limitNum / 3),
      orderBy: { createdAt: 'desc' },
      include: {
        guard: { select: { id: true, name: true, photo: true } }
      }
    }).then(records => records.map(r => ({
      type: 'check_in',
      message: `${r.guard.name} checked in`,
      timestamp: r.createdAt,
      data: r
    })));

    // Get recent alerts
    const recentAlerts = await db.alert.findMany({
      where: {
        createdAt: { gte: oneHourAgo },
        deletedAt: null,
        user: { tenantId }
      },
      take: Math.floor(limitNum / 3),
      orderBy: { createdAt: 'desc' }
    }).then(records => records.map(r => ({
      type: 'alert',
      message: `${r.type.toUpperCase()}: ${r.message}`,
      severity: r.severity,
      timestamp: r.createdAt,
      data: r
    })));

    // Get recent incidents
    const recentIncidents = await db.incident.findMany({
      where: {
        createdAt: { gte: oneHourAgo },
        deletedAt: null,
        user: { tenantId }
      },
      take: Math.floor(limitNum / 3),
      orderBy: { createdAt: 'desc' },
      include: {
        guard: { select: { id: true, name: true, photo: true } }
      }
    }).then(records => records.map(r => ({
      type: 'incident',
      message: `${r.title} (${r.severity})`,
      timestamp: r.createdAt,
      data: r
    })));

    // Merge and sort by timestamp
    const activity = [...recentCheckIns, ...recentAlerts, ...recentIncidents]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limitNum);

    res.json({
      success: true,
      data: activity
    });
  } catch (error) {
    console.error('Get activity feed error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve activity feed' }
    });
  }
});

// GET hourly attendance chart data
router.get('/charts/hourly-attendance', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);

    const tenantId = req.user!.tenantId;

    // Get attendance by hour
    const hourlyData = await db.$queryRaw`
      SELECT 
        strftime('%H', createdAt) as hour,
        COUNT(*) as count,
        SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present,
        SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late
      FROM Attendance
      WHERE 
        DATE(createdAt) = DATE(${startOfDay.toISOString()})
        AND deletedAt IS NULL
        AND guardId IN (SELECT id FROM Guard WHERE deletedAt IS NULL AND userId IN (SELECT id FROM User WHERE tenantId = ${tenantId}))
      GROUP BY hour
      ORDER BY hour
    ` as Array<{ hour: string; count: number; present: number; late: number }>;

    // Format for chart
    const chartData = Array.from({ length: 24 }, (_, i) => {
      const hourStr = i.toString().padStart(2, '0');
      const hourData = hourlyData.find(h => h.hour === hourStr);
      return {
        hour: `${i}:00`,
        total: hourData?.count || 0,
        present: hourData?.present || 0,
        late: hourData?.late || 0
      };
    });

    res.json({
      success: true,
      data: chartData
    });
  } catch (error) {
    console.error('Get hourly attendance chart error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve chart data' }
    });
  }
});

// GET weekly comparison data
router.get('/charts/weekly-comparison', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    // Get last 7 days data
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - i));
      return date;
    });

    const weeklyData = await Promise.all(
      days.map(async (date) => {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);

        const [present, late, absent, incidents, alerts] = await Promise.all([
          db.attendance.count({ where: { status: 'present', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
          db.attendance.count({ where: { status: 'late', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
          db.attendance.count({ where: { status: 'absent', createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, guard: { deletedAt: null, user: { tenantId } } } }),
          db.incident.count({ where: { occurredAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } }),
          db.alert.count({ where: { createdAt: { gte: startOfDay, lte: endOfDay }, deletedAt: null, user: { tenantId } } })
        ]);

        const total = present + late + absent;

        return {
          date: date.toISOString().split('T')[0],
          dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
          attendance: {
            present,
            late,
            absent,
            total,
            rate: total > 0 ? Math.round(((present + late) / total) * 100) : 0
          },
          incidents,
          alerts
        };
      })
    );

    res.json({
      success: true,
      data: weeklyData
    });
  } catch (error) {
    console.error('Get weekly comparison error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve weekly comparison data' }
    });
  }
});

// GET pending approvals
router.get('/pending-approvals', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    const [pendingDevices, pendingShifts] = await Promise.all([
      db.device.count({ where: { status: 'pending', tenantId } }),
      db.shift.count({
        where: {
          status: 'scheduled',
          startTime: { gte: new Date() },
          deletedAt: null,
          user: { tenantId }
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        pendingDevices,
        pendingShifts,
        totalPending: pendingDevices + pendingShifts
      }
    });
  } catch (error) {
    console.error('Get pending approvals error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve pending approvals' }
    });
  }
});

// GET quick actions summary
router.get('/quick-actions', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const tenantId = req.user!.tenantId;

    const [unresolvedAlerts, openIncidents, absentToday, devicesOffline] = await Promise.all([
      db.alert.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
      db.incident.count({ where: { status: { in: ['reported', 'investigating'] }, deletedAt: null, user: { tenantId } } }),
      db.attendance.count({
        where: {
          status: 'absent',
          createdAt: { gte: new Date(), lte: new Date(Date.now() + 24 * 60 * 60 * 1000) },
          deletedAt: null,
          guard: { deletedAt: null, status: 'active', user: { tenantId } }
        }
      }),
      db.device.count({
        where: {
          status: 'approved',
          tenantId,
          lastSyncAt: { lt: new Date(Date.now() - 30 * 60 * 1000) }
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        alerts: {
          count: unresolvedAlerts,
          critical: unresolvedAlerts > 0
        },
        incidents: {
          count: openIncidents,
          needsAttention: openIncidents > 0
        },
        attendance: {
          absentCount: absentToday,
          needsFollowUp: absentToday > 0
        },
        devices: {
          offlineCount: devicesOffline,
          needsAttention: devicesOffline > 0
        }
      }
    });
  } catch (error) {
    console.error('Get quick actions error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to retrieve quick actions data' }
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

export { router as dashboardRoutes };
