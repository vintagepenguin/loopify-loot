import 'dotenv/config';
import fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { requestLogger, createLogger } from '../../utils/logger';
import { config } from '../../config';
import { HEALTHCHECK_PATH, SERVICE_NAME } from '../../config/constants';
import prismaPlugin from './plugins/prisma';
import redisPlugin from './plugins/redis';
import bullmqPlugin from './plugins/bullmq';
import authPlugin from './plugins/auth';
import graphqlPlugin from './plugins/graphql';
import { registerWebhookRoutes } from './routes/webhooks';
import { registerAuthRoutes } from './routes/auth';

const logger = createLogger('app');

/**
 * Build the Fastify application
 */
async function buildApp() {
  const app = fastify({
    logger: requestLogger,
    disableRequestLogging: false,
    trustProxy: true,
  });

  // Register security plugins
  await app.register(helmet, {
    contentSecurityPolicy: config.env === 'production',
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  // Register core plugins in order
  await app.register(prismaPlugin);
  await app.register(redisPlugin);
  await app.register(bullmqPlugin);
  await app.register(authPlugin);
  await app.register(graphqlPlugin);

  // OAuth install/callback routes
  await registerAuthRoutes(app);

  // Register webhook routes
  await registerWebhookRoutes(app);

  // Initialize cron jobs (only in production or when explicitly enabled)
  if (config.env === 'production' || process.env.ENABLE_CRON_JOBS === 'true') {
    const { initializeCronJobs } = await import('../jobs/cron');
    initializeCronJobs(app.queues);
  }

  // Health check endpoint
  app.get(HEALTHCHECK_PATH, async () => ({
    status: 'ok',
    service: SERVICE_NAME,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
  }));

  // Ready check endpoint
  app.get('/ready', async () => {
    // Check database connection
    try {
      await app.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new Error('Database not ready');
    }

    // Check Redis connection
    try {
      await app.redis.ping();
    } catch {
      throw new Error('Redis not ready');
    }

    return { status: 'ready' };
  });

  return app;
}

/**
 * Start the server
 */
async function start() {
  try {
    const app = await buildApp();

    // Handle graceful shutdown
    const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT', 'SIGHUP'];
    for (const signal of signals) {
      process.on(signal, async () => {
        logger.info({ signal }, 'Received shutdown signal');
        await app.close();
        process.exit(0);
      });
    }

    // Start listening
    await app.listen({
      port: config.app.port,
      host: config.app.host,
    });

    logger.info('🚀 Loopify Loot');
    logger.info(`   Environment: ${config.env}`);
    logger.info(`   Server: http://${config.app.host}:${config.app.port}`);
    logger.info(`   GraphQL: http://${config.app.host}:${config.app.port}${config.graphql.path}`);
    logger.info(`   Health: http://${config.app.host}:${config.app.port}${HEALTHCHECK_PATH}`);
  } catch (error) {
    logger.error({ 
      error: error instanceof Error ? {
        message: error.message,
        stack: error.stack,
        name: error.name
      } : error 
    }, 'Failed to start server');
    process.exit(1);
  }
}

// Start the application
start();
