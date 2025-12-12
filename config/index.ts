import { env } from '../utils/env';

export const config = {
  env: env.NODE_ENV,
  app: {
    port: env.PORT,
    host: env.HOST
  },
  database: {
    url: env.DATABASE_URL
  },
  redis: {
    url: env.REDIS_URL
  },
  queues: {
    prefix: env.BULLMQ_PREFIX
  },
  auth: {
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN
  },
  graphql: {
    path: '/graphql',
    playground: env.NODE_ENV !== 'production',
    introspection: env.NODE_ENV !== 'production',
  },
  logging: {
    level: env.LOG_LEVEL,
  },
  rails: {
    databaseUrl: env.RAILS_DATABASE_URL,
  },
};

export type AppConfig = typeof config;
