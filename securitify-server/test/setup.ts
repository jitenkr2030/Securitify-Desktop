import { beforeAll, afterAll, afterEach, vi } from 'vitest';
import { db, resetDatabase } from '../src/lib/db.js';

// Increase timeout for database operations
beforeAll(async () => {
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key';
  process.env.JWT_EXPIRES_IN = '1h';
  process.env.DATABASE_URL = 'file:./test.db';
  
  // Setup database for testing
  await resetDatabase();
}, 60000);

afterAll(async () => {
  // Close database connection after all tests
  await db.$disconnect();
}, 30000);

afterEach(async () => {
  // Reset database state after each test
  await resetDatabase();
});

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};
