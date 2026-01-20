import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { logger } from '../utils/logger.js';
import { cache, isRedisConnected } from '../utils/cache.js';
import { generateReportPDF } from './pdf-generator.js';
import { generateReportExcel } from './excel-generator.js';

export class ReportController {
  
  /**
   * Generate a report immediately
   * POST /api/v1/reports/generate
   */
  async generateReport(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { templateId, format, filters, dateRange, output } = req.body;
      
      // Get template
      const template = await prisma.reportTemplate.findUnique({
        where: { id: templateId }
      });
      
      if (!template) {
        return res.status(404).json({
          success: false,
          error: { code: 'TEMPLATE_NOT_FOUND', message: 'Report template not found' }
        });
      }
      
      // Parse filters and date range
      const filterConfig = filters ? JSON.parse(filters) : {};
      const dateConfig = dateRange ? JSON.parse(dateRange) : {};
      
      // Fetch data based on template type and filters
      const reportData = await this.fetchReportData(template.type, filterConfig, dateConfig, user.tenantId);
      
      // Generate report file
      const outputDir = './reports/generated';
      const timestamp = Date.now();
      const filename = `${template.type}_${timestamp}`;
      
      let filePath: string;
      let mimeType: string;
      
      if (format === 'excel' || format === 'xlsx') {
        const result = await generateReportExcel(template, reportData, outputDir, filename);
        filePath = result.filePath;
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      } else {
        const result = await generateReportPDF(template, reportData, outputDir, filename);
        filePath = result.filePath;
        mimeType = 'application/pdf';
      }
      
      // Log export
      await prisma.reportExport.create({
        data: {
          format,
          status: 'completed',
          filePath,
          filters,
          dateRange,
          recordCount: Array.isArray(reportData) ? reportData.length : 1,
          userId: user.id,
          tenantId: user.tenantId,
          templateId: template.id
        }
      });
      
      // Send file
      res.download(filePath, `${template.name}_${timestamp}.${format}`, (err) => {
        if (err) {
          logger.error('Report download error', { error: err, templateId });
        }
      });
      
    } catch (error) {
      logger.error('Report generation error', { error });
      next(error);
    }
  }
  
  /**
   * Get list of report templates
   * GET /api/v1/reports/templates
   */
  async getTemplates(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { category, type, page = 1, limit = 20 } = req.query;
      
      const where: any = { tenantId: user.tenantId, isActive: true };
      if (category) where.category = category;
      if (type) where.type = type;
      
      const [templates, total] = await Promise.all([
        prisma.reportTemplate.findMany({
          where,
          skip: (Number(page) - 1) * Number(limit),
          take: Number(limit),
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            description: true,
            type: true,
            category: true,
            format: true,
            isDefault: true,
            createdAt: true,
            user: { select: { name: true } }
          }
        }),
        prisma.reportTemplate.count({ where })
      ]);
      
      res.json({
        success: true,
        data: {
          templates,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            totalPages: Math.ceil(total / Number(limit))
          }
        }
      });
      
    } catch (error) {
      logger.error('Get templates error', { error });
      next(error);
    }
  }
  
  /**
   * Create a new report template
   * POST /api/v1/reports/templates
   */
  async createTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { name, description, type, category, config, format } = req.body;
      
      const template = await prisma.reportTemplate.create({
        data: {
          name,
          description,
          type,
          category: category || 'general',
          config: JSON.stringify(config || {}),
          format: format || 'pdf',
          userId: user.id,
          tenantId: user.tenantId
        }
      });
      
      res.status(201).json({
        success: true,
        data: { template }
      });
      
    } catch (error) {
      logger.error('Create template error', { error });
      next(error);
    }
  }
  
  /**
   * Update a report template
   * PUT /api/v1/reports/templates/:id
   */
  async updateTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      const { name, description, type, category, config, format, isActive } = req.body;
      
      const template = await prisma.reportTemplate.update({
        where: { id, tenantId: user.tenantId },
        data: {
          ...(name && { name }),
          ...(description !== undefined && { description }),
          ...(type && { type }),
          ...(category && { category }),
          ...(config && { config: JSON.stringify(config) }),
          ...(format && { format }),
          ...(isActive !== undefined && { isActive })
        }
      });
      
      res.json({
        success: true,
        data: { template }
      });
      
    } catch (error) {
      logger.error('Update template error', { error });
      next(error);
    }
  }
  
  /**
   * Delete a report template
   * DELETE /api/v1/reports/templates/:id
   */
  async deleteTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      
      await prisma.reportTemplate.delete({
        where: { id, tenantId: user.tenantId }
      });
      
      res.json({
        success: true,
        message: 'Template deleted successfully'
      });
      
    } catch (error) {
      logger.error('Delete template error', { error });
      next(error);
    }
  }
  
  /**
   * Get scheduled reports
   * GET /api/v1/reports/schedules
   */
  async getSchedules(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { page = 1, limit = 20, isActive } = req.query;
      
      const where: any = { tenantId: user.tenantId };
      if (isActive !== undefined) where.isActive = isActive === 'true';
      
      const [schedules, total] = await Promise.all([
        prisma.scheduledReport.findMany({
          where,
          skip: (Number(page) - 1) * Number(limit),
          take: Number(limit),
          orderBy: { createdAt: 'desc' },
          include: {
            template: { select: { name: true, type: true } }
          }
        }),
        prisma.scheduledReport.count({ where })
      ]);
      
      res.json({
        success: true,
        data: {
          schedules,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            totalPages: Math.ceil(total / Number(limit))
          }
        }
      });
      
    } catch (error) {
      logger.error('Get schedules error', { error });
      next(error);
    }
  }
  
  /**
   * Create a new scheduled report
   * POST /api/v1/reports/schedules
   */
  async createSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { name, templateId, cronExpression, recipients, subject, body, timezone } = req.body;
      
      // Calculate next run time
      const nextRunAt = this.calculateNextRun(cronExpression, timezone || 'Asia/Kolkata');
      
      const schedule = await prisma.scheduledReport.create({
        data: {
          name,
          templateId,
          cronExpression,
          recipients: JSON.stringify(recipients),
          subject,
          body,
          timezone: timezone || 'Asia/Kolkata',
          nextRunAt,
          userId: user.id,
          tenantId: user.tenantId
        }
      });
      
      res.status(201).json({
        success: true,
        data: { schedule }
      });
      
    } catch (error) {
      logger.error('Create schedule error', { error });
      next(error);
    }
  }
  
  /**
   * Toggle schedule status
   * PATCH /api/v1/reports/schedules/:id/toggle
   */
  async toggleSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { id } = req.params;
      
      const schedule = await prisma.scheduledReport.findUnique({
        where: { id }
      });
      
      if (!schedule || schedule.tenantId !== user.tenantId) {
        return res.status(404).json({
          success: false,
          error: { code: 'SCHEDULE_NOT_FOUND', message: 'Schedule not found' }
        });
      }
      
      const updated = await prisma.scheduledReport.update({
        where: { id },
        data: { isActive: !schedule.isActive }
      });
      
      res.json({
        success: true,
        data: { schedule: updated }
      });
      
    } catch (error) {
      logger.error('Toggle schedule error', { error });
      next(error);
    }
  }
  
  /**
   * Get report history/exports
   * GET /api/v1/reports/history
   */
  async getReportHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      const { page = 1, limit = 20, status } = req.query;
      
      const where: any = { tenantId: user.tenantId };
      if (status) where.status = status;
      
      const [exports, total] = await Promise.all([
        prisma.reportExport.findMany({
          where,
          skip: (Number(page) - 1) * Number(limit),
          take: Number(limit),
          orderBy: { requestedAt: 'desc' },
          include: {
            template: { select: { name: true, type: true } },
            user: { select: { name: true } }
          }
        }),
        prisma.reportExport.count({ where })
      ]);
      
      res.json({
        success: true,
        data: {
          exports,
          pagination: {
            page: Number(page),
            limit: Number(limit),
            total,
            totalPages: Math.ceil(total / Number(limit))
          }
        }
      });
      
    } catch (error) {
      logger.error('Get history error', { error });
      next(error);
    }
  }
  
  /**
   * Fetch report data based on template type
   */
  private async fetchReportData(type: string, filters: any, dateRange: any, tenantId: string) {
    const { startDate, endDate } = dateRange;
    const dateFilter = startDate && endDate ? {
      createdAt: {
        gte: new Date(startDate),
        lte: new Date(endDate)
      }
    } : {};
    
    switch (type) {
      case 'incident_summary':
        return prisma.incident.findMany({
          where: { tenantId, ...dateFilter, ...filters },
          include: {
            guard: { select: { name: true, phone: true } },
            user: { select: { name: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        
      case 'attendance_report':
        return prisma.attendance.findMany({
          where: { user: { tenantId }, ...dateFilter, ...filters },
          include: {
            guard: { select: { name: true, phone: true } },
            shift: { select: { name: true, startTime: true, endTime: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        
      case 'guard_performance':
        return prisma.attendance.groupBy({
          by: ['guardId'],
          where: { user: { tenantId }, ...dateFilter },
          _count: { id: true },
          _avg: { checkInTime: true }
        });
        
      case 'alert_summary':
        return prisma.alert.findMany({
          where: { user: { tenantId }, ...dateFilter, ...filters },
          include: {
            guard: { select: { name: true } },
            geofence: { select: { name: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        
      case 'payroll_report':
        return prisma.salary.findMany({
          where: { user: { tenantId }, ...filters },
          include: {
            guard: { select: { name: true, employeeId: true } }
          },
          orderBy: { createdAt: 'desc' }
        });
        
      case 'psara_compliance':
        return prisma.psaraComplianceReport.findMany({
          where: { tenantId, ...filters },
          orderBy: { createdAt: 'desc' }
        });
        
      default:
        return prisma.$queryRaw`
          SELECT * FROM Incident WHERE userId IN 
          (SELECT id FROM User WHERE tenantId = ${tenantId})
          LIMIT 100
        `;
    }
  }
  
  /**
   * Calculate next run time from cron expression
   */
  private calculateNextRun(cronExpression: string, timezone: string): Date {
    // Simple cron parser for common patterns
    // Format: "minute hour day month day-of-week"
    const [minute, hour, day, month, dow] = cronExpression.split(' ');
    
    const now = new Date();
    const next = new Date();
    
    next.setMinutes(parseInt(minute) || 0);
    next.setHours(parseInt(hour) || 9);
    next.setSeconds(0);
    next.setMilliseconds(0);
    
    if (day !== '*') next.setDate(parseInt(day));
    if (month !== '*') next.setMonth(parseInt(month) - 1);
    if (dow !== '*') next.setDay(parseInt(dow));
    
    if (next <= now) {
      // Move to next occurrence
      if (dow !== '*') {
        // Weekly
        next.setDate(next.getDate() + 7);
      } else if (day !== '*') {
        // Monthly
        next.setMonth(next.getMonth() + 1);
      } else if (hour !== '*') {
        // Daily
        next.setDate(next.getDate() + 1);
      } else {
        // Hourly
        next.setHours(next.getHours() + 1);
      }
    }
    
    return next;
  }
}

export const reportController = new ReportController();
