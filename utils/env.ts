import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

/**
 * Environment variable schema with validation
 */
const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url().describe('PostgreSQL connection string'),
  
  // Redis
  REDIS_URL: z.string().url().default('redis://localhost:6379').describe('Redis connection string'),
  
  // Server
  PORT: z.string().transform(Number).default('4000'),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Auth
  JWT_SECRET: z.string().min(32).default('development-secret-key-change-in-production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  
  // Shopify
  SHOPIFY_API_KEY: z.string(),
  SHOPIFY_API_SECRET_KEY: z.string(),
  SHOPIFY_SCOPES: z.string(),
  SHOPIFY_API_VERSION: z.string().optional(),
  SHOPIFY_APP_NAME: z.string().optional(),
  SHOPIFY_FUNCTION_ID: z.string().optional(),
  SERVER_HOST_URL: z.string().url().describe('Public https URL for callbacks and webhooks'),
  API_AUTH_TOKEN: z.string().optional(),
  
  // BullMQ
  BULLMQ_PREFIX: z.string().min(1).default('loot'),
  
  // Rails Backend (for migration)
  RAILS_DATABASE_URL: z.string().url().optional(),
  
  // Logging
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

/**
 * Parsed and validated environment variables
 */
function parseEnv() {
  const parsed = envSchema.safeParse(process.env);
  
  if (!parsed.success) {
    console.error('❌ Invalid environment variables:');
    console.error(parsed.error.format());
    throw new Error('Invalid environment variables');
  }
  
  return parsed.data;
}

export const env = parseEnv();

export type Env = z.infer<typeof envSchema>;

/**
 * Check if we're in production
 */
export const isProduction = env.NODE_ENV === 'production';

/**
 * Check if we're in development
 */
export const isDevelopment = env.NODE_ENV === 'development';

/**
 * Check if we're in test
 */
export const isTest = env.NODE_ENV === 'test';
