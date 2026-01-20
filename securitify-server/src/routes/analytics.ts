import { Router } from 'express';
import { analyticsController } from '../controllers/analyticsController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Dashboard widgets
router.get('/dashboard/widgets', (req, res, next) => analyticsController.getDashboardWidgets(req, res, next));
router.post('/dashboard/widgets', (req, res, next) => analyticsController.createWidget(req, res, next));
router.put('/dashboard/widgets/:id', (req, res, next) => analyticsController.updateWidget(req, res, next));
router.delete('/dashboard/widgets/:id', (req, res, next) => analyticsController.deleteWidget(req, res, next));

// Dashboards
router.get('/dashboards', (req, res, next) => analyticsController.getDashboards(req, res, next));
router.post('/dashboards', (req, res, next) => analyticsController.createDashboard(req, res, next));

// Analytics queries
router.post('/query', (req, res, next) => analyticsController.executeQuery(req, res, next));

// Summary statistics
router.get('/summary', (req, res, next) => analyticsController.getSummary(req, res, next));

// Trends and metrics
router.get('/incidents/trends', (req, res, next) => analyticsController.getIncidentTrends(req, res, next));
router.get('/guards/performance', (req, res, next) => analyticsController.getGuardPerformance(req, res, next));
router.get('/locations', (req, res, next) => analyticsController.getLocationAnalytics(req, res, next));
router.get('/psara', (req, res, next) => analyticsController.getPSARAMetrics(req, res, next));

// Export
router.post('/export', (req, res, next) => analyticsController.exportAnalytics(req, res, next));

export const analyticsRoutes = router;
