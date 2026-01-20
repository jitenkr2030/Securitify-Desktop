import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('Incidents API', () => {
  let accessToken: string;

  beforeEach(async () => {
    // Create and login a user
    const registerResponse = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'incident-test@example.com',
        password: 'securePassword123',
        firstName: 'Incident',
        lastName: 'Test',
        role: 'guard',
      });

    accessToken = registerResponse.body.data.tokens.accessToken;
  });

  describe('POST /api/v1/incidents', () => {
    it('should create a new incident', async () => {
      const response = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'theft',
          title: 'Vehicle Break-in',
          description: 'Suspects attempted to break into parked vehicle',
          severity: 'high',
          location: 'Parking Lot B',
          coordinates: {
            lat: 40.7128,
            lng: -74.0060,
          },
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.incident.type).toBe('theft');
      expect(response.body.data.incident.title).toBe('Vehicle Break-in');
      expect(response.body.data.incident.status).toBe('open');
    });

    it('should reject incident with missing required fields', async () => {
      const response = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'theft',
          // Missing title and description
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject incident with invalid type', async () => {
      const response = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'invalid_type',
          title: 'Test Incident',
          description: 'Test description',
          severity: 'low',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/incidents', () => {
    beforeEach(async () => {
      // Create some incidents
      await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'theft',
          title: 'Incident 1',
          description: 'Test',
          severity: 'high',
        });

      await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'vandalism',
          title: 'Incident 2',
          description: 'Test',
          severity: 'low',
        });
    });

    it('should return list of incidents', async () => {
      const response = await request(app)
        .get('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.incidents).toBeDefined();
      expect(response.body.data.incidents.length).toBe(2);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/v1/incidents?status=open')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.incidents.forEach((incident: { status: string }) => {
        expect(incident.status).toBe('open');
      });
    });

    it('should filter by type', async () => {
      const response = await request(app)
        .get('/api/v1/incidents?type=theft')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.incidents.forEach((incident: { type: string }) => {
        expect(incident.type).toBe('theft');
      });
    });

    it('should support pagination', async () => {
      const response = await request(app)
        .get('/api/v1/incidents?page=1&limit=1')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(1);
    });
  });

  describe('GET /api/v1/incidents/:id', () => {
    let incidentId: string;

    beforeEach(async () => {
      const createResponse = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'theft',
          title: 'Test Incident',
          description: 'Test description',
          severity: 'medium',
        });

      incidentId = createResponse.body.data.incident.id;
    });

    it('should return a specific incident', async () => {
      const response = await request(app)
        .get(`/api/v1/incidents/${incidentId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.incident.id).toBe(incidentId);
    });

    it('should return 404 for non-existent incident', async () => {
      const response = await request(app)
        .get('/api/v1/incidents/non-existent-id')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PATCH /api/v1/incidents/:id', () => {
    let incidentId: string;

    beforeEach(async () => {
      const createResponse = await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'theft',
          title: 'Update Test',
          description: 'Test',
          severity: 'low',
        });

      incidentId = createResponse.body.data.incident.id;
    });

    it('should update incident status', async () => {
      const response = await request(app)
        .patch(`/api/v1/incidents/${incidentId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'investigating',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.incident.status).toBe('investigating');
    });

    it('should update incident with notes', async () => {
      const response = await request(app)
        .patch(`/api/v1/incidents/${incidentId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          notes: 'Initial investigation started',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.incident.notes).toBe('Initial investigation started');
    });
  });

  describe('GET /api/v1/incidents/stats/summary', () => {
    beforeEach(async () => {
      // Create incidents of different types
      await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'theft',
          title: 'Incident 1',
          description: 'Test',
          severity: 'high',
        });

      await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          type: 'vandalism',
          title: 'Incident 2',
          description: 'Test',
          severity: 'low',
        });
    });

    it('should return incident statistics', async () => {
      const response = await request(app)
        .get('/api/v1/incidents/stats/summary')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.stats).toBeDefined();
      expect(response.body.data.stats.totalIncidents).toBeDefined();
      expect(response.body.data.stats.byType).toBeDefined();
      expect(response.body.data.stats.bySeverity).toBeDefined();
    });
  });
});
