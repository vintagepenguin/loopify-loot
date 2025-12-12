import fastify, { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type Redis from 'ioredis';
import { getTestPrisma } from './test-db';

/**
 * Build a test Fastify app instance with minimal plugins
 * Useful for integration tests that need a real app instance
 */

export interface TestAppOptions {
  prisma?: PrismaClient;
  redis?: Redis;
  skipAuth?: boolean;
  skipGraphQL?: boolean;
}

/**
 * Create a minimal Fastify app for testing
 */
export async function buildTestApp(options: TestAppOptions = {}): Promise<FastifyInstance> {
  const app = fastify({
    logger: false, // Disable logging in tests
    disableRequestLogging: true,
  });

  // Register Prisma plugin
  const prisma = options.prisma || getTestPrisma();
  app.decorate('prisma', prisma);
  app.addHook('onClose', async () => {
    // Don't disconnect if it's the shared test instance
    if (!options.prisma) {
      // Will be cleaned up by global teardown
    }
  });

  // Register Redis plugin (optional, can be mocked)
  if (options.redis) {
    app.decorate('redis', options.redis);
    app.addHook('onClose', async () => {
      await options.redis!.quit();
    });
  } else {
    // Create a mock Redis instance
    const mockRedis = {
      ping: async () => 'PONG',
      get: async () => null,
      set: async () => 'OK',
      del: async () => 0,
      quit: async () => 'OK',
    } as unknown as Redis;
    app.decorate('redis', mockRedis);
  }

  // Register BullMQ queues (mocked for tests)
  const mockQueues: any = {};
  app.decorate('queues', mockQueues);

  // Register auth plugin (optional)
  if (!options.skipAuth) {
    // Mock auth plugin - just add a user property to request
    app.decorateRequest('user', null);
    app.addHook('onRequest', async (request) => {
      // No-op: auth is mocked in tests
    });
  }

  // Register GraphQL plugin (optional)
  if (!options.skipGraphQL) {
    // GraphQL can be registered if needed for integration tests
    // For now, we'll skip it to keep tests simple
  }

  // Health check endpoint
  app.get('/healthz', async () => ({
    status: 'ok',
    service: 'test',
    timestamp: new Date().toISOString(),
  }));

  return app;
}

/**
 * Close and cleanup test app
 */
export async function closeTestApp(app: FastifyInstance): Promise<void> {
  await app.close();
}

