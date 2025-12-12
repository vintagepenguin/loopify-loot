"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isTest = exports.isDevelopment = exports.isProduction = exports.env = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
// Load environment variables from .env file
dotenv_1.default.config();
/**
 * Environment variable schema with validation
 */
const envSchema = zod_1.z.object({
    // Database
    DATABASE_URL: zod_1.z.string().url().describe('PostgreSQL connection string'),
    // Redis
    REDIS_URL: zod_1.z.string().url().default('redis://localhost:6379').describe('Redis connection string'),
    // Server
    PORT: zod_1.z.string().transform(Number).default('4000'),
    HOST: zod_1.z.string().default('0.0.0.0'),
    NODE_ENV: zod_1.z.enum(['development', 'production', 'test']).default('development'),
    // Auth
    JWT_SECRET: zod_1.z.string().min(32).default('development-secret-key-change-in-production'),
    JWT_EXPIRES_IN: zod_1.z.string().default('7d'),
    // BullMQ
    BULLMQ_PREFIX: zod_1.z.string().min(1).default('staq'),
    // Rails Backend (for migration)
    RAILS_DATABASE_URL: zod_1.z.string().url().optional(),
    // Logging
    LOG_LEVEL: zod_1.z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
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
exports.env = parseEnv();
/**
 * Check if we're in production
 */
exports.isProduction = exports.env.NODE_ENV === 'production';
/**
 * Check if we're in development
 */
exports.isDevelopment = exports.env.NODE_ENV === 'development';
/**
 * Check if we're in test
 */
exports.isTest = exports.env.NODE_ENV === 'test';
//# sourceMappingURL=env.js.map