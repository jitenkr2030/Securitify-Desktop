import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { logger } from '../utils/logger.js';
import { cache, isRedisConnected } from '../utils/cache.js';

export class AnalyticsController {
  
  /**
   * Get dashboard widgets
   * GET /api/v1/analytics/dashboard/widgets
   */
  async getDashboardWidgets(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { dashboardId } = req.query;
      
      const where: any = { tenantId: user.tenantId, isActive: true };
      
      if (dashboardId) {
        where.dashboardId = dashboardId;
      } else if (!user.id) {
        where.isDefault = true;
      } else {
        where.OR = [
          { userId: user.id },
          { isDefault: true }
        ];
      }
      
      const widgets = await prisma.dashboardWidget.findMany({
        where,
        orderBy: [
          { dashboardId: 'asc' },
          { createdAt: 'asc' }
        ]
      });
      
      res.json({
        success: true,
        data: { widgets }
      });
      
    } catch (error) {
      logger.error('Get dashboard widgets error', { error });
      next(error);
    }
  }
  
  /**
   * Create dashboard widget
   * POST /api/v1/analytics/dashboard/widgets
   */
  async createWidget(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { name, type, config, position, dashboardId, refreshInterval } = req.body;
      
      const widget = await prisma.dashboardWidget.create({
        data: {
          name,
          type,
          config: JSON.stringify(config || {}),
          position: JSON.stringify(position || { x: 0, y: 0, w: 4, h: 3 }),
          dashboardId,
          refreshInterval,
          userId: user.id,
          tenantId: user.tenantId
        }
      });
      
      res.status(201).json({
        success: true,
        data: { widget }
      });
      
    } catch (error) {
      logger.error('Create widget error', { error });
      next(error);
    }
  }
  
  /**
   * Update dashboard widget
   * PUT /api/v1/analytics/dashboard/widgets/:id
   */
  async updateWidget(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      const { name, type, config, position, isActive, refreshInterval } = req.body;
      
      const widget = await prisma.dashboardWidget.update({
        where: { id, tenantId: user.tenantId },
        data: {
          ...(name && { name }),
          ...(type && { type }),
          ...(config && { config: JSON.stringify(config) }),
          ...(position && { position: JSON.stringify(position) }),
          ...(isActive !== undefined && { isActive }),
          ...(refreshInterval && { refreshInterval })
        }
      });
      
      res.json({
        success: true,
        data: { widget }
      });
      
    } catch (error) {
      logger.error('Update widget error', { error });
      next(error);
    }
  }
  
  /**
   * Delete dashboard widget
   * DELETE /api/v1/analytics/dashboard/widgets/:id
   */
  async deleteWidget(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      
      await prisma.dashboardWidget.delete({
        where: { id, tenantId: user.tenantId }
      });
      
      res.json({
        success: true,
        message: 'Widget deleted successfully'
      });
      
    } catch (error) {
      logger.error('Delete widget error', { error });
      next(error);
    }
  }
  
  /**
   * Get dashboards list
   * GET /api/v1/analytics/dashboards
   */
  async getDashboards(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      
      const dashboards = await prisma.dashboard.findMany({
        where: {
          tenantId: user.tenantId,
          OR: [
            { userId: user.id },
            { isPublic: true }
          ]
        },
        include: {
          widgets: { where: { isActive: true } },
          user: { select: { name: true } }
        },
        orderBy: { createdAt: 'desc' }
      });
      
      res.json({
        success: true,
        data: { dashboards }
      });
      
    } catch (error) {
      logger.error('Get dashboards error', { error });
      next(error);
    }
  }
  
  /**
   * Create dashboard
   * POST /api/v1/analytics/dashboards
   */
  async createDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { name, description, type, isPublic, shareWith } = req.body;
      
      const dashboard = await prisma.dashboard.create({
        data: {
          name,
          description,
          type: type || 'custom',
          isPublic: isPublic || false,
          shareWith: shareWith ? JSON.stringify(shareWith) : null,
          userId: user.id,
          tenantId: user.tenantId
        }
      });
      
      res.status(201).json({
        success: true,
        data: { dashboard }
      });
      
    } catch (error) {
      logger.error('Create dashboard error', { error });
      next(error);
    }
  }
  
  /**
   * Execute analytics query
   * POST /api/v1/analytics/query
   */
  async executeQuery(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { metric, groupBy, filters, dateRange, aggregation } = req.body;
      
      const result = await this.executeAnalyticsQuery(
        metric,
        groupBy,
        filters,
        dateRange,
        aggregation,
        user.tenantId
      );
      
      res.json({
        success: true,
        data: result
      });
      
    } catch (error) {
      logger.error('Execute analytics query error', { error });
      next(error);
    }
  }
  
  /**
   * Get summary statistics
   * GET /api/v1/analytics/summary
   */
  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { period = 'today' } = req.query;
      
      const cacheKey = `analytics:summary:${user.tenantId}:${period}`;
      
      // Try cache first
      if (isRedisConnected()) {
        const cached = await cache.get(cacheKey);
        if (cached) {
          return res.json({ success: true, data: JSON.parse(cached), cached: true });
        }
      }
      
      const dateFilter = this.getDateFilter(period as string);
      
      // Get counts in parallel
      const [
        totalGuards,
        activeGuards,
        todayShifts,
        todayAttendance,
        todayIncidents,
        openIncidents,
        todayAlerts,
        pendingAlerts
      ] = await Promise.all([
        prisma.guard.count({ where: { user: { tenantId: user.tenantId }, deletedAt: null } }),
        prisma.guard.count({ where: { user: { tenantId: user.tenantId }, status: 'active', deletedAt: null } }),
        prisma.shift.count({ where: { user: { tenantId: user.tenantId }, ...dateFilter } }),
        prisma.attendance.count({ where: { user: { tenantId: user.tenantId }, ...dateFilter } }),
        prisma.incident.count({ where: { user: { tenantId: user.tenantId }, ...dateFilter } }),
        prisma.incident.count({ where: { user: { tenantId: user.tenantId }, status: { not: 'resolved' } } }),
        prisma.alert.count({ where: { user: { tenantId: user.tenantId }, ...dateFilter } }),
        prisma.alert.count({ where: { user: { tenantId: user.tenantId }, status: 'active' } })
      ]);
      
      const summary = {
        guards: {
          total: totalGuards,
          active: activeGuards,
          inactive: totalGuards - activeGuards
        },
        shifts: {
          scheduled: todayShifts,
          completed: todayAttendance
        },
        incidents: {
          today: todayIncidents,
          open: openIncidents
        },
        alerts: {
          today: todayAlerts,
          pending: pendingAlerts
        },
        period,
        timestamp: new Date().toISOString()
      };
      
      // Cache for 5 minutes
      if (isRedisConnected()) {
        await cache.set(cacheKey, JSON.stringify(summary), 5 * 60);
      }
      
      res.json({
        success: true,
        data: summary
      });
      
    } catch (error) {
      logger.error('Get summary error', { error });
      next(error);
    }
  }
  
  /**
   * Get incident trends
   * GET /api/v1/analytics/incidents/trends
   */
  async getIncidentTrends(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { period = '7d' } = req.query;
      
      const cacheKey = `analytics:incident-trends:${user.tenantId}:${period}`;
      
      if (isRedisConnected()) {
        const cached = await cache.get(cacheKey);
        if (cached) {
          return res.json({ success: true, data: JSON.parse(cached), cached: true });
        }
      }
      
      const days = period === '30d' ? 30 : period === '90d' ? 90 : 7;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      
      // Get incidents grouped by date
      const incidents = await prisma.$queryRaw`
        SELECT 
          DATE(createdAt) as date,
          COUNT(*) as total,
          SUM(CASE WHEN severity = 'critical' THEN 1 ELSE 0 END) as critical,
          SUM(CASE WHEN severity = 'high' THEN 1 ELSE 0 END) as high,
          SUM(CASE WHEN severity = 'medium' THEN 1 ELSE 0 END) as medium,
          SUM(CASE WHEN severity = 'low' THEN 1 ELSE 0 END) as low
        FROM Incident
        WHERE userId IN (SELECT id FROM User WHERE tenantId = ${user.tenantId})
        AND createdAt >= ${startDate}
        GROUP BY DATE(createdAt)
        ORDER BY date ASC
      `;
      
      // Fill in missing dates
      const trends = this.fillMissingDates(incidents, days);
      
      if (isRedisConnected()) {
        await cache.set(cacheKey, JSON.stringify(trends), 15 * 60);
      }
      
      res.json({
        success: true,
        data: trends
      });
      
    } catch (error) {
      logger.error('Get incident trends error', { error });
      next(error);
    }
  }
  
  /**
   * Get guard performance metrics
   * GET /api/v1/analytics/guards/performance
   */
  async getGuardPerformance(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { period = '30d', limit = 10 } = req.query;
      
      const cacheKey = `analytics:guard-performance:${user.tenantId}:${period}`;
      
      if (isRedisConnected()) {
        const cached = await cache.get(cacheKey);
        if (cached) {
          return res.json({ success: true, data: JSON.parse(cached), cached: true });
        }
      }
      
      const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      
      const performance = await prisma.$queryRaw`
        SELECT 
          g.id,
          g.name,
          g.phone,
          g.status,
          COUNT(DISTINCT s.id) as total_shifts,
          COUNT(DISTINCT a.id) as total_attendance,
          SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
          SUM(CASE WHEN a.checkInTime IS NOT NULL AND TIME(a.checkInTime) <= TIME(s.startTime) THEN 1 ELSE 0 END) as on_time_count,
          COUNT(DISTINCT i.id) as incident_count,
          COUNT(DISTINCT al.id) as alert_count
        FROM Guard g
        LEFT JOIN Shift s ON s.guardId = g.id AND s.createdAt >= ${startDate}
        LEFT JOIN Attendance a ON a.guardId = g.id AND a.createdAt >= ${startDate}
        LEFT JOIN Incident i ON i.guardId = g.id AND i.createdAt >= ${startDate}
        LEFT JOIN Alert al ON al.guardId = g.id AND al.createdAt >= ${startDate}
        WHERE g.userId IN (SELECT id FROM User WHERE tenantId = ${user.tenantId})
        AND g.deletedAt IS NULL
        GROUP BY g.id
        ORDER BY present_count DESC
        LIMIT ${Number(limit)}
      `;
      
      const formatted = (performance as any[]).map(p => ({
        ...p,
        attendanceRate: p.total_attendance > 0 ? (p.present_count / p.total_attendance * 100).toFixed(1) + '%' : '0%',
        punctualityRate: p.total_shifts > 0 ? (p.on_time_count / p.total_shifts * 100).toFixed(1) + '%' : '0%'
      }));
      
      if (isRedisConnected()) {
        await cache.set(cacheKey, JSON.stringify(formatted), 15 * 60);
      }
      
      res.json({
        success: true,
        data: formatted
      });
      
    } catch (error) {
      logger.error('Get guard performance error', { error });
      next(error);
    }
  }
  
  /**
   * Get location analytics
   * GET /api/v1/analytics/locations
   */
  async getLocationAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { period = '30d' } = req.query;
      
      const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      
      const locationStats = await prisma.$queryRaw`
        SELECT 
          p.id,
          p.name,
          p.address,
          COUNT(DISTINCT s.id) as shift_count,
          COUNT(DISTINCT a.id) as attendance_count,
          COUNT(DISTINCT i.id) as incident_count,
          COUNT(DISTINCT al.id) as alert_count,
          COUNT(DISTINCT sc.id) as safety_check_count,
          AVG(CASE WHEN a.checkInLat IS NOT NULL AND a.checkInLng IS NOT NULL THEN 1 ELSE 0 END) as check_in_accuracy
        FROM Post p
        LEFT JOIN Shift s ON s.postId = p.id AND s.createdAt >= ${startDate}
        LEFT JOIN Attendance a ON a.shiftId = s.id AND a.createdAt >= ${startDate}
        LEFT JOIN Incident i ON i.userId = p.userId AND i.createdAt >= ${startDate}
        LEFT JOIN Alert al ON al.userId = p.userId AND al.createdAt >= ${startDate}
        LEFT JOIN SafetyCheck sc ON sc.postId = p.id AND sc.createdAt >= ${startDate}
        WHERE p.userId IN (SELECT id FROM User WHERE tenantId = ${user.tenantId})
        AND p.deletedAt IS NULL
        GROUP BY p.id
        ORDER BY shift_count DESC
      `;
      
      res.json({
        success: true,
        data: locationStats
      });
      
    } catch (error) {
      logger.error('Get location analytics error', { error });
      next(error);
    }
  }
  
  /**
   * Export analytics data
   * POST /api/v1/analytics/export
   */
  async exportAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { type, dateRange, format = 'json' } = req.body;
      
      const startDate = new Date(dateRange?.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
      const endDate = new Date(dateRange?.end || new Date());
      
      let data: any;
      
      switch (type) {
        case 'incidents':
          data = await prisma.incident.findMany({
            where: {
              user: { tenantId: user.tenantId },
              createdAt: { gte: startDate, lte: endDate }
            },
            include: {
              guard: { select: { name: true, phone: true } },
              user: { select: { name: true } }
            }
          });
          break;
          
        case 'attendance':
          data = await prisma.attendance.findMany({
            where: {
              user: { tenantId: user.tenantId },
              createdAt: { gte: startDate, lte: endDate }
            },
            include: {
              guard: { select: { name: true } },
              shift: { select: { name: true } }
            }
          });
          break;
          
        case 'guards':
          data = await prisma.guard.findMany({
            where: { user: { tenantId: user.tenantId }, deletedAt: null },
            select: {
              id: true,
              name: true,
              phone: true,
              email: true,
              status: true,
              salary: true,
              createdAt: true
            }
          });
          break;
          
        default:
          return res.status(400).json({
            success: false,
            error: { code: 'INVALID_TYPE', message: 'Invalid export type' }
          });
      }
      
      if (format === 'csv') {
        // Convert to CSV
        const headers = Object.keys(data[0] || {});
        const csv = [
          headers.join(','),
          ...data.map((row: any) => headers.map(h => JSON.stringify(row[h] || '')).join(','))
        ].join('\n');
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=analytics-${type}-${Date.now()}.csv`);
        return res.send(csv);
      }
      
      res.json({
        success: true,
        data,
        exportedAt: new Date().toISOString(),
        dateRange: { start: startDate, end: endDate }
      });
      
    } catch (error) {
      logger.error('Export analytics error', { error });
      next(error);
    }
  }
  
  /**
   * Get PSARA compliance metrics
   * GET /api/v1/analytics/psara
   */
  async getPSARAMetrics(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      
      const [licenses, trainings, clientAgreements, complianceReports] = await Promise.all([
        prisma.psaraLicense.findMany({
          where: { tenantId: user.tenantId },
          select: { expiryDate: true, status: true }
        }),
        prisma.psaraTraining.findMany({
          where: { tenantId: user.tenantId },
          include: {
            trainingRecords: { select: { expiryDate: true, status: true } }
          }
        }),
        prisma.psaraClientAgreement.findMany({
          where: { tenantId: user.tenantId },
          select: { endDate: true, status: true, value: true }
        }),
        prisma.psaraComplianceReport.findMany({
          where: { tenantId: user.tenantId },
          select: { status: true, submissionDate: true }
        })
      ]);
      
      // Calculate metrics
      const now = new Date();
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      
      const metrics = {
        licenses: {
          total: licenses.length,
          active: licenses.filter(l => l.status === 'active').length,
          expiringSoon: licenses.filter(l => new Date(l.expiryDate) <= thirtyDaysFromNow).length,
          expired: licenses.filter(l => new Date(l.expiryDate) < now).length
        },
        trainings: {
          total: trainings.length,
          active: trainings.filter(t => t.status === 'active').length,
          guardsWithValidTraining: trainings.reduce((acc, t) => {
            return acc + t.trainingRecords.filter(tr => tr.status === 'completed' && new Date(tr.expiryDate) > now).length;
          }, 0)
        },
        clientAgreements: {
          total: clientAgreements.length,
          active: clientAgreements.filter(a => a.status === 'active').length,
          expiringSoon: clientAgreements.filter(a => new Date(a.endDate) <= thirtyDaysFromNow && new Date(a.endDate) > now).length,
          totalValue: clientAgreements.reduce((sum, a) => sum + (a.value || 0), 0)
        },
        complianceReports: {
          total: complianceReports.length,
          submitted: complianceReports.filter(r => r.status === 'submitted').length,
          pending: complianceReports.filter(r => r.status === 'generated').length
        }
      };
      
      res.json({
        success: true,
        data: metrics
      });
      
    } catch (error) {
      logger.error('Get PSARA metrics error', { error });
      next(error);
    }
  }
  
  /**
   * Execute analytics query helper
   */
  private async executeAnalyticsQuery(
    metric: string,
    groupBy: string,
    filters: any,
    dateRange: any,
    aggregation: string,
    tenantId: string
  ): Promise<any> {
    const dateFilter = dateRange ? {
      createdAt: {
        gte: new Date(dateRange.start),
        lte: new Date(dateRange.end)
      }
    } : {};
    
    switch (metric) {
      case 'incidents':
        return prisma.incident.groupBy({
          by: [groupBy || 'severity'],
          where: { user: { tenantId }, ...dateFilter, ...filters },
          _count: { id: true }
        });
        
      case 'attendance':
        return prisma.attendance.groupBy({
          by: [groupBy || 'status'],
          where: { user: { tenantId }, ...dateFilter, ...filters },
          _count: { id: true }
        });
        
      case 'alerts':
        return prisma.alert.groupBy({
          by: [groupBy || 'type'],
          where: { user: { tenantId }, ...dateFilter, ...filters },
          _count: { id: true }
        });
        
      default:
        return { error: 'Unknown metric type' };
    }
  }
  
  /**
   * Get date filter from period
   */
  private getDateFilter(period: string): any {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    switch (period) {
      case 'today':
        return { createdAt: { gte: today } };
      case 'week':
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return { createdAt: { gte: weekAgo } };
      case 'month':
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return { createdAt: { gte: monthAgo } };
      default:
        return {};
    }
  }
  
  /**
   * Fill missing dates in trends data
   */
  private fillMissingDates(data: any[], days: number): any[] {
    const result: any[] = [];
    const today = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      const existing = data.find((d: any) => d.date === dateStr || d.date?.toISOString?.().split('T')[0] === dateStr);
      
      result.push(existing || {
        date: dateStr,
        total: 0,
        critical: 0,
        high: 0,
        medium: 0,
        low: 0
      });
    }
    
    return result;
  }
}

export const analyticsController = new AnalyticsController();
