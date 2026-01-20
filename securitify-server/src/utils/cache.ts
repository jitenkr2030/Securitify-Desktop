import Redis from 'ioredis';
import { logger } from './logger.js';

// Redis client singleton
let redisClient: Redis | null = null;

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      enableReadyCheck: true,
      lazyConnect: true,
    });

    redisClient.on('error', (err) => {
      logger.error('Redis connection error:', { error: err.message, stack: err.stack });
    });

    redisClient.on('connect', () => {
      logger.info('Redis client connected');
    });

    redisClient.on('reconnecting', () => {
      logger.warn('Redis client reconnecting');
    });
  }

  return redisClient;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();
  try {
    await client.connect();
    logger.info('Redis connection established');
  } catch (error) {
    logger.error('Failed to connect to Redis:', { error: (error as Error).message });
    throw error;
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info('Redis connection closed');
  }
}

// Cache configuration
export interface CacheConfig {
  ttl: number; // Time to live in seconds
  prefix: string;
}

const defaultConfig: CacheConfig = {
  ttl: 300, // 5 minutes
  prefix: 'securitify:',
};

// Cache operations
export const cache = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const client = getRedisClient();
      const data = await client.get(`${defaultConfig.prefix}${key}`);
      if (data) {
        return JSON.parse(data) as T;
      }
      return null;
    } catch (error) {
      logger.error('Cache get error:', { key, error: (error as Error).message });
      return null;
    }
  },

  async set(key: string, value: unknown, ttl?: number): Promise<void> {
    try {
      const client = getRedisClient();
      const serialized = JSON.stringify(value);
      const expiry = ttl || defaultConfig.ttl;
      await client.setex(`${defaultConfig.prefix}${key}`, expiry, serialized);
    } catch (error) {
      logger.error('Cache set error:', { key, error: (error as Error).message });
    }
  },

  async delete(key: string): Promise<void> {
    try {
      const client = getRedisClient();
      await client.del(`${defaultConfig.prefix}${key}`);
    } catch (error) {
      logger.error('Cache delete error:', { key, error: (error as Error).message });
    }
  },

  async deletePattern(pattern: string): Promise<void> {
    try {
      const client = getRedisClient();
      const keys = await client.keys(`${defaultConfig.prefix}${pattern}`);
      if (keys.length > 0) {
        await client.del(...keys);
      }
    } catch (error) {
      logger.error('Cache deletePattern error:', { pattern, error: (error as Error).message });
    }
  },

  async invalidate(pattern: string): Promise<void> {
    await this.deletePattern(pattern);
  },

  // Tag-based cache invalidation
  async invalidateByTag(tag: string): Promise<void> {
    await this.deletePattern(`tag:${tag}:*`);
  },

  // Check if cache exists
  async exists(key: string): Promise<boolean> {
    try {
      const client = getRedisClient();
      const result = await client.exists(`${defaultConfig.prefix}${key}`);
      return result === 1;
    } catch (error) {
      logger.error('Cache exists error:', { key, error: (error as Error).message });
      return false;
    }
  },

  // Get or set pattern
  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttl?: number
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const data = await fetchFn();
    await this.set(key, data, ttl);
    return data;
  },

  // Increment with TTL
  async increment(key: string, ttl?: number): Promise<number> {
    try {
      const client = getRedisClient();
      const value = await client.incr(`${defaultConfig.prefix}${key}`);
      
      if (value === 1 && ttl) {
        await client.expire(`${defaultConfig.prefix}${key}`, ttl);
      }
      
      return value;
    } catch (error) {
      logger.error('Cache increment error:', { key, error: (error as Error).message });
      return 0;
    }
  },

  // Decrement
  async decrement(key: string): Promise<number> {
    try {
      const client = getRedisClient();
      return await client.decr(`${defaultConfig.prefix}${key}`);
    } catch (error) {
      logger.error('Cache decrement error:', { key, error: (error as Error).message });
      return 0;
    }
  },

  // Hash operations
  hash: {
    async get<T>(key: string, field: string): Promise<T | null> {
      try {
        const client = getRedisClient();
        const data = await client.hget(`${defaultConfig.prefix}${key}`, field);
        if (data) {
          return JSON.parse(data) as T;
        }
        return null;
      } catch (error) {
        logger.error('Cache hash get error:', { key, field, error: (error as Error).message });
        return null;
      }
    },

    async set(key: string, field: string, value: unknown): Promise<void> {
      try {
        const client = getRedisClient();
        await client.hset(`${defaultConfig.prefix}${key}`, field, JSON.stringify(value));
      } catch (error) {
        logger.error('Cache hash set error:', { key, field, error: (error as Error).message });
      }
    },

    async getAll<T>(key: string): Promise<Record<string, T> | null> {
      try {
        const client = getRedisClient();
        const data = await client.hgetall(`${defaultConfig.prefix}${key}`);
        if (Object.keys(data).length === 0) {
          return null;
        }
        const result: Record<string, T> = {};
        for (const [field, value] of Object.entries(data)) {
          result[field] = JSON.parse(value) as T;
        }
        return result;
      } catch (error) {
        logger.error('Cache hash getAll error:', { key, error: (error as Error).message });
        return null;
      }
    },

    async delete(key: string, field: string): Promise<void> {
      try {
        const client = getRedisClient();
        await client.hdel(`${defaultConfig.prefix}${key}`, field);
      } catch (error) {
        logger.error('Cache hash delete error:', { key, field, error: (error as Error).message });
      }
    },
  },

  // Sorted set operations for leaderboards/ranking
  sortedSet: {
    async add(key: string, score: number, member: string): Promise<void> {
      try {
        const client = getRedisClient();
        await client.zadd(`${defaultConfig.prefix}${key}`, score, member);
      } catch (error) {
        logger.error('Cache sortedSet add error:', { key, error: (error as Error).message });
      }
    },

    async range<T>(
      key: string,
      start: number,
      stop: number,
      withScores = false
    ): Promise<T[] | Array<{ member: string; score: number }>> {
      try {
        const client = getRedisClient();
        if (withScores) {
          const data = await client.zrange(`${defaultConfig.prefix}${key}`, start, stop, 'WITHSCORES');
          const result: Array<{ member: string; score: number }> = [];
          for (let i = 0; i < data.length; i += 2) {
            result.push({
              member: data[i],
              score: parseFloat(data[i + 1]),
            });
          }
          return result;
        }
        return await client.zrange(`${defaultConfig.prefix}${key}`, start, stop) as T[];
      } catch (error) {
        logger.error('Cache sortedSet range error:', { key, error: (error as Error).message });
        return [];
      }
    },

    async remove(key: string, member: string): Promise<void> {
      try {
        const client = getRedisClient();
        await client.zrem(`${defaultConfig.prefix}${key}`, member);
      } catch (error) {
        logger.error('Cache sortedSet remove error:', { key, error: (error as Error).message });
      }
    },
  },
};

// Export Redis client for advanced use cases
export { getRedisClient as redis };

export default cache;
