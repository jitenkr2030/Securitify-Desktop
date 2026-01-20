import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/lib/db.js';
import jwt from 'jsonwebtoken';

describe('Guards API', () => {
  let accessToken: string;
  let userId: string;

  beforeEach(async () => {
    // Create and login a user
    const registerResponse = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'guard-test@example.com',
        password: 'securePassword123',
        firstName: 'Guard',
        lastName: 'Test',
        role: 'admin',
      });

    accessToken = registerResponse.body.data.tokens.accessToken;
    userId = registerResponse.body.data.user.id;
  });

  describe('GET /api/v1/guards', () => {
    it('should return list of guards for admin', async () => {
      const response = await request(app)
        .get('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.guards).toBeDefined();
      expect(Array.isArray(response.body.data.guards)).toBe(true);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should support pagination parameters', async () => {
      const response = await request(app)
        .get('/api/v1/guards?page=1&limit=5')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(5);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/v1/guards?status=active')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      response.body.data.guards.forEach((guard: { status: string }) => {
        expect(guard.status).toBe('active');
      });
    });

    it('should support search', async () => {
      const response = await request(app)
        .get('/api/v1/guards?search=Guard')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('POST /api/v1/guards', () => {
    it('should create a new guard', async () => {
      const response = await request(app)
        .post('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          email: 'newguard@example.com',
          password: 'securePassword123',
          firstName: 'New',
          lastName: 'Guard',
          phone: '+1234567890',
          status: 'active',
          assignedLocationId: null,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.guard.email).toBe('newguard@example.com');
      expect(response.body.data.guard.firstName).toBe('New');
    });

    it('should reject creation with missing required fields', async () => {
      const response = await request(app)
        .post('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          email: 'incomplete@example.com',
          // Missing firstName, lastName, password
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject creation with duplicate email', async () => {
      // Create first guard
      await request(app)
        .post('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          email: 'duplicate@example.com',
          password: 'securePassword123',
          firstName: 'First',
          lastName: 'Guard',
        })
        .expect(201);

      // Try to create duplicate
      const response = await request(app)
        .post('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          email: 'duplicate@example.com',
          password: 'anotherPassword123',
          firstName: 'Second',
          lastName: 'Guard',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('EMAIL_EXISTS');
    });
  });

  describe('GET /api/v1/guards/:id', () => {
    it('should return a specific guard', async () => {
      const response = await request(app)
        .get(`/api/v1/guards/${userId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.guard.id).toBe(userId);
    });

    it('should return 404 for non-existent guard', async () => {
      const response = await request(app)
        .get('/api/v1/guards/non-existent-id')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('PATCH /api/v1/guards/:id', () => {
    it('should update a guard', async () => {
      const response = await request(app)
        .patch(`/api/v1/guards/${userId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          firstName: 'Updated',
          lastName: 'Name',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.guard.firstName).toBe('Updated');
    });

    it('should update guard status', async () => {
      const response = await request(app)
        .patch(`/api/v1/guards/${userId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          status: 'on_leave',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.guard.status).toBe('on_leave');
    });
  });

  describe('DELETE /api/v1/guards/:id', () => {
    it('should soft delete a guard', async () => {
      // Create a guard to delete
      const createResponse = await request(app)
        .post('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          email: 'delete-test@example.com',
          password: 'securePassword123',
          firstName: 'Delete',
          lastName: 'Test',
        });

      const guardId = createResponse.body.data.guard.id;

      // Soft delete
      const response = await request(app)
        .delete(`/api/v1/guards/${guardId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toBe('Guard deleted successfully');

      // Guard should not appear in normal list
      const listResponse = await request(app)
        .get('/api/v1/guards')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const guardExists = listResponse.body.data.guards.some(
        (g: { id: string }) => g.id === guardId
      );
      expect(guardExists).toBe(false);
    });
  });

  describe('GET /api/v1/guards/stats/summary', () => {
    it('should return guard statistics', async () => {
      const response = await request(app)
        .get('/api/v1/guards/stats/summary')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.stats).toBeDefined();
      expect(response.body.data.stats.totalGuards).toBeDefined();
      expect(response.body.data.stats.activeGuards).toBeDefined();
    });
  });
});
