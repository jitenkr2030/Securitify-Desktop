import { Router } from 'express';
import { mapController } from '../controllers/mapController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Patrol routes
router.get('/routes', (req, res, next) => mapController.getRoutes(req, res, next));
router.get('/routes/:id/geojson', (req, res, next) => mapController.getRouteGeoJSON(req, res, next));
router.post('/routes', (req, res, next) => mapController.createRoute(req, res, next));
router.put('/routes/:id', (req, res, next) => mapController.updateRoute(req, res, next));
router.delete('/routes/:id', (req, res, next) => mapController.deleteRoute(req, res, next));
router.post('/routes/:id/assign', (req, res, next) => mapController.assignRoute(req, res, next));

// Guard locations
router.get('/guards/active', (req, res, next) => mapController.getActiveGuardLocations(req, res, next));
router.get('/guards/:id/location-history', (req, res, next) => mapController.getGuardLocationHistory(req, res, next));

// Location ping (mobile app)
router.post('/location/ping', (req, res, next) => mapController.submitLocationPing(req, res, next));

// Map data
router.get('/posts', (req, res, next) => mapController.getPosts(req, res, next));
router.get('/geofences', (req, res, next) => mapController.getGeofences(req, res, next));
router.get('/incidents/heatmap', (req, res, next) => mapController.getIncidentsHeatmap(req, res, next));

export const mapRoutes = router;
