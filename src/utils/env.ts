import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('3000'),
  HOST: z.string().default('0.0.0.0'),

  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),

  JWT_SECRET: z.string().min(8),
  JWT_EXPIRES_IN: z.string().default('7d'),

  SHOPIFY_API_KEY: z.string(),
  SHOPIFY_API_SECRET_KEY: z.string(),
  SHOPIFY_SCOPES: z.string(),
  SHOPIFY_API_VERSION: z.string().optional(),
  SHOPIFY_APP_NAME: z.string().optional(),
  SHOPIFY_FUNCTION_ID: z.string().optional(),

  SERVER_HOST_URL: z.string().url(),
  API_AUTH_TOKEN: z.string().optional(),

  BULLMQ_PREFIX: z.string().min(1).default('loot'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

let env: Env;

try {
  env = envSchema.parse(process.env);
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('❌ Invalid environment variables:');
    error.errors.forEach((err) => {
      console.error(`  ${err.path.join('.')}: ${err.message}`);
    });
    process.exit(1);
  }
  throw error;
}

export { env };
