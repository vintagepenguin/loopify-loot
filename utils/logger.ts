import pino from 'pino';
import { env, isDevelopment } from './env';

/**
 * Application logger using Pino
 * 
 * In development: pretty-printed output
 * In production: JSON structured logs
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  base: {
    service: 'loopify-loot',
    env: env.NODE_ENV,
  },
  redact: {
    paths: ['req.headers.authorization']
  }
});

/**
 * Create a child logger with additional context
 */
export function createLogger(context: string) {
  return logger.child({ context });
}

/**
 * Build logger instance (for compatibility with GPT branch code)
 */
export const buildLogger = () => logger;

/**
 * Request logger for Fastify
 */
export const requestLogger = {
  level: env.LOG_LEVEL,
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
};

export type Logger = ReturnType<typeof buildLogger>;
