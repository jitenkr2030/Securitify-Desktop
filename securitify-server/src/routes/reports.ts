import { Router, Request, Response } from 'express';
import { db } from '../lib/db.js';
import { AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

// GET attendance report
router.get('/attendance', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate, guardId, postId } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Start date and end date are required' }
      });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    end.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;
    const where: Record<string, unknown> = {
      createdAt: { gte: start, lte: end },
      deletedAt: null,
      guard: {
        deletedAt: null,
        user: { tenantId }
      }
    };

    if (guardId) where.guardId = guardId;
    if (postId) {
      where.shift = { postId };
    }

    const attendanceRecords = await db.attendance.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        guard: {
          select: {
            id: true,
            name: true,
            phone: true,
            employeeId: true
          }
        },
        shift: {
          select: {
            id: true,
            name: true,
            post: { select: { id: true, name: true } }
          }
        }
      }
    });

    // Calculate statistics
    const stats = {
      total: attendanceRecords.length,
      present: attendanceRecords.filter(a => a.status === 'present').length,
      absent: attendanceRecords.filter(a => a.status === 'absent').length,
      late: attendanceRecords.filter(a => a.status === 'late').length,
      early: attendanceRecords.filter(a => a.status === 'early').length,
      pending: attendanceRecords.filter(a => a.status === 'pending').length
    };

    // Group by guard
    const byGuard = attendanceRecords.reduce((acc, record) => {
      const guardId = record.guardId;
      if (!acc[guardId]) {
        acc[guardId] = {
          guard: record.guard,
          records: [],
          present: 0,
          absent: 0,
          late: 0,
          early: 0
        };
      }
      acc[guardId].records.push(record);
      if (record.status === 'present') acc[guardId].present++;
      else if (record.status === 'absent') acc[guardId].absent++;
      else if (record.status === 'late') acc[guardId].late++;
      else if (record.status === 'early') acc[guardId].early++;
      return acc;
    }, {} as Record<string, unknown>);

    res.json({
      success: true,
      data: {
        period: { start: start.toISOString(), end: end.toISOString() },
        stats,
        totalRecords: attendanceRecords.length,
        byGuard: Object.values(byGuard),
        records: attendanceRecords
      }
    });
  } catch (error) {
    console.error('Get attendance report error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to generate attendance report' }
    });
  }
});

// GET guard performance report
router.get('/guard-performance', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Start date and end date are required' }
      });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    end.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    // Get all active guards
    const guards = await db.guard.findMany({
      where: {
        deletedAt: null,
        status: 'active',
        user: { tenantId }
      },
      select: {
        id: true,
        name: true,
        phone: true,
        employeeId: true,
        dateOfJoining: true
      }
    });

    // Get attendance for period
    const attendance = await db.attendance.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        deletedAt: null,
        guard: {
          deletedAt: null,
          user: { tenantId }
        }
      },
      select: {
        guardId: true,
        status: true,
        checkInTime: true,
        checkOutTime: true
      }
    });

    // Get incidents reported by guards
    const incidents = await db.incident.findMany({
      where: {
        occurredAt: { gte: start, lte: end },
        deletedAt: null,
        guardId: { not: null },
        user: { tenantId }
      },
      select: {
        guardId: true,
        id: true,
        severity: true
      }
    });

    // Calculate performance for each guard
    const performance = guards.map(guard => {
      const guardAttendance = attendance.filter(a => a.guardId === guard.id);
      const guardIncidents = incidents.filter(i => i.guardId === guard.id);

      const present = guardAttendance.filter(a => a.status === 'present').length;
      const late = guardAttendance.filter(a => a.status === 'late').length;
      const absent = guardAttendance.filter(a => a.status === 'absent').length;
      const totalShifts = guardAttendance.length;

      const criticalIncidents = guardIncidents.filter(i => i.severity === 'critical').length;
      const highIncidents = guardIncidents.filter(i => i.severity === 'high').length;

      const punctuality = totalShifts > 0 ? Math.round(((present + late) / totalShifts) * 100) : 0;
      const attendanceRate = totalShifts > 0 ? Math.round((present / totalShifts) * 100) : 0;

      return {
        guard,
        attendance: {
          totalShifts,
          present,
          late,
          absent,
          punctuality,
          attendanceRate
        },
        incidents: {
          total: guardIncidents.length,
          critical: criticalIncidents,
          high: highIncidents
        },
        performanceScore: Math.round((punctuality * 0.6 + attendanceRate * 0.4) - (criticalIncidents * 5))
      };
    });

    // Sort by performance score
    performance.sort((a, b) => b.performanceScore - a.performanceScore);

    res.json({
      success: true,
      data: {
        period: { start: start.toISOString(), end: end.toISOString() },
        topPerformers: performance.slice(0, 10),
        allGuards: performance
      }
    });
  } catch (error) {
    console.error('Get guard performance report error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to generate performance report' }
    });
  }
});

// GET incident report
router.get('/incidents', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate, type, severity } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Start date and end date are required' }
      });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    end.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;
    const where: Record<string, unknown> = {
      occurredAt: { gte: start, lte: end },
      deletedAt: null,
      user: { tenantId }
    };

    if (type) where.type = type;
    if (severity) where.severity = severity;

    const incidents = await db.incident.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      include: {
        guard: {
          select: { id: true, name: true, phone: true }
        }
      }
    });

    // Calculate statistics
    const stats = {
      total: incidents.length,
      byStatus: {
        reported: incidents.filter(i => i.status === 'reported').length,
        investigating: incidents.filter(i => i.status === 'investigating').length,
        resolved: incidents.filter(i => i.status === 'resolved').length,
        closed: incidents.filter(i => i.status === 'closed').length
      },
      bySeverity: {
        critical: incidents.filter(i => i.severity === 'critical').length,
        high: incidents.filter(i => i.severity === 'high').length,
        medium: incidents.filter(i => i.severity === 'medium').length,
        low: incidents.filter(i => i.severity === 'low').length
      },
      byType: {} as Record<string, number>
    };

    // Count by type
    incidents.forEach(incident => {
      stats.byType[incident.type] = (stats.byType[incident.type] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        period: { start: start.toISOString(), end: end.toISOString() },
        stats,
        incidents
      }
    });
  } catch (error) {
    console.error('Get incident report error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to generate incident report' }
    });
  }
});

// GET payroll report
router.get('/payroll', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Month and year are required' }
      });
    }

    const monthNum = parseInt(month as string);
    const yearNum = parseInt(year as string);

    const start = new Date(yearNum, monthNum - 1, 1);
    const end = new Date(yearNum, monthNum, 0);
    end.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    const guards = await db.guard.findMany({
      where: {
        deletedAt: null,
        user: { tenantId }
      },
      select: {
        id: true,
        name: true,
        phone: true,
        employeeId: true,
        salary: true,
        hourlyRate: true
      }
    });

    const attendance = await db.attendance.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        deletedAt: null,
        guard: {
          deletedAt: null,
          user: { tenantId }
        }
      },
      select: {
        guardId: true,
        checkInTime: true,
        checkOutTime: true,
        status: true
      }
    });

    const payroll = guards.map(guard => {
      const guardAttendance = attendance.filter(a => a.guardId === guard.id);
      const presentDays = guardAttendance.filter(a => a.status === 'present').length;
      const lateDays = guardAttendance.filter(a => a.status === 'late').length;
      const absentDays = guardAttendance.filter(a => a.status === 'absent').length;

      // Calculate total hours worked
      let totalHours = 0;
      guardAttendance.forEach(a => {
        if (a.checkInTime && a.checkOutTime) {
          const hours = (new Date(a.checkOutTime).getTime() - new Date(a.checkInTime).getTime()) / (1000 * 60 * 60);
          totalHours += hours;
        }
      });

      // Calculate pay (simplified)
      const monthlySalary = guard.salary || 0;
      const hourlyPay = guard.hourlyRate || 0;
      const hoursPay = totalHours * hourlyPay;
      const totalPay = monthlySalary + hoursPay;

      // Deduct for absences (simplified: 1 day = 1/30 of monthly salary)
      const absenceDeduction = absentDays * (monthlySalary / 30);

      return {
        guard,
        presentDays,
        lateDays,
        absentDays,
        totalHours: Math.round(totalHours * 100) / 100,
        baseSalary: monthlySalary,
        hoursPay: Math.round(hoursPay * 100) / 100,
        absenceDeduction: Math.round(absenceDeduction * 100) / 100,
        totalPay: Math.round((totalPay - absenceDeduction) * 100) / 100
      };
    });

    const totals = {
      totalPay: payroll.reduce((sum, p) => sum + p.totalPay, 0),
      totalHours: payroll.reduce((sum, p) => sum + p.totalHours, 0),
      totalAbsentDays: payroll.reduce((sum, p) => sum + p.absentDays, 0)
    };

    res.json({
      success: true,
      data: {
        period: { month: monthNum, year: yearNum },
        totals,
        payroll
      }
    });
  } catch (error) {
    console.error('Get payroll report error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to generate payroll report' }
    });
  }
});

// GET daily operations report
router.get('/daily-operations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;

    const [guards, posts, shifts, attendance, alerts, incidents] = await Promise.all([
      db.guard.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
      db.post.count({ where: { status: 'active', deletedAt: null, user: { tenantId } } }),
      db.shift.findMany({
        where: {
          startTime: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        },
        include: {
          guard: { select: { id: true, name: true } },
          post: { select: { id: true, name: true } }
        }
      }),
      db.attendance.findMany({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          guard: { deletedAt: null, user: { tenantId } }
        }
      }),
      db.alert.count({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      }),
      db.incident.count({
        where: {
          occurredAt: { gte: startOfDay, lte: endOfDay },
          deletedAt: null,
          user: { tenantId }
        }
      })
    ]);

    const activeShifts = shifts.filter(s => s.status === 'in_progress').length;
    const completedShifts = shifts.filter(s => s.status === 'completed').length;

    const attendanceStats = {
      present: attendance.filter(a => a.status === 'present').length,
      late: attendance.filter(a => a.status === 'late').length,
      absent: attendance.filter(a => a.status === 'absent').length,
      early: attendance.filter(a => a.status === 'early').length
    };

    res.json({
      success: true,
      data: {
        date: targetDate.toISOString().split('T')[0],
        summary: {
          totalGuards: guards,
          totalPosts: posts,
          totalShifts: shifts.length,
          activeShifts,
          completedShifts
        },
        attendance: attendanceStats,
        alerts,
        incidents,
        shifts
      }
    });
  } catch (error) {
    console.error('Get daily operations report error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to generate daily operations report' }
    });
  }
});

// GET export data (CSV format)
router.get('/export/attendance', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate, guardId } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Start date and end date are required' }
      });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    end.setHours(23, 59, 59, 999);

    const tenantId = req.user!.tenantId;
    const where: Record<string, unknown> = {
      createdAt: { gte: start, lte: end },
      deletedAt: null,
      guard: { deletedAt: null, user: { tenantId } }
    };

    if (guardId) where.guardId = guardId;

    const attendance = await db.attendance.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: {
        guard: {
          select: { id: true, name: true, employeeId: true, phone: true }
        },
        shift: {
          select: {
            name: true,
            post: { select: { name: true } }
          }
        }
      }
    });

    // Generate CSV
    const headers = ['Date', 'Guard Name', 'Employee ID', 'Phone', 'Shift', 'Post', 'Check In', 'Check Out', 'Status', 'Notes'];
    const rows = attendance.map(a => [
      new Date(a.createdAt).toLocaleDateString(),
      a.guard.name,
      a.guard.employeeId || '',
      a.guard.phone,
      a.shift?.name || '',
      a.shift?.post?.name || '',
      a.checkInTime ? new Date(a.checkInTime).toLocaleTimeString() : '',
      a.checkOutTime ? new Date(a.checkOutTime).toLocaleTimeString() : '',
      a.status,
      a.notes || ''
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=attendance-report-${startDate}-${endDate}.csv`);
    res.send(csv);
  } catch (error) {
    console.error('Export attendance error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to export attendance data' }
    });
  }
});

// ============================================
// Phase 7: Advanced Report Templates
// ============================================

import { reportController } from '../controllers/reportController.js';

// Report templates
router.get('/templates', (req, res, next) => reportController.getTemplates(req, res, next));
router.post('/templates', (req, res, next) => reportController.createTemplate(req, res, next));
router.put('/templates/:id', (req, res, next) => reportController.updateTemplate(req, res, next));
router.delete('/templates/:id', (req, res, next) => reportController.deleteTemplate(req, res, next));

// Report generation
router.post('/generate', (req, res, next) => reportController.generateReport(req, res, next));

// Scheduled reports
router.get('/schedules', (req, res, next) => reportController.getSchedules(req, res, next));
router.post('/schedules', (req, res, next) => reportController.createSchedule(req, res, next));
router.patch('/schedules/:id/toggle', (req, res, next) => reportController.toggleSchedule(req, res, next));

// Report history
router.get('/history', (req, res, next) => reportController.getReportHistory(req, res, next));

export { router as reportRoutes };
