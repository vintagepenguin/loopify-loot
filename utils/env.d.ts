import { z } from 'zod';
/**
 * Environment variable schema with validation
 */
declare const envSchema: z.ZodObject<{
    DATABASE_URL: z.ZodString;
    REDIS_URL: z.ZodDefault<z.ZodString>;
    PORT: z.ZodDefault<z.ZodEffects<z.ZodString, number, string>>;
    HOST: z.ZodDefault<z.ZodString>;
    NODE_ENV: z.ZodDefault<z.ZodEnum<["development", "production", "test"]>>;
    JWT_SECRET: z.ZodDefault<z.ZodString>;
    JWT_EXPIRES_IN: z.ZodDefault<z.ZodString>;
    BULLMQ_PREFIX: z.ZodDefault<z.ZodString>;
    RAILS_DATABASE_URL: z.ZodOptional<z.ZodString>;
    LOG_LEVEL: z.ZodDefault<z.ZodEnum<["fatal", "error", "warn", "info", "debug", "trace"]>>;
}, "strip", z.ZodTypeAny, {
    DATABASE_URL: string;
    REDIS_URL: string;
    PORT: number;
    HOST: string;
    NODE_ENV: "development" | "production" | "test";
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    BULLMQ_PREFIX: string;
    LOG_LEVEL: "fatal" | "error" | "warn" | "info" | "debug" | "trace";
    RAILS_DATABASE_URL?: string | undefined;
}, {
    DATABASE_URL: string;
    REDIS_URL?: string | undefined;
    PORT?: string | undefined;
    HOST?: string | undefined;
    NODE_ENV?: "development" | "production" | "test" | undefined;
    JWT_SECRET?: string | undefined;
    JWT_EXPIRES_IN?: string | undefined;
    BULLMQ_PREFIX?: string | undefined;
    RAILS_DATABASE_URL?: string | undefined;
    LOG_LEVEL?: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | undefined;
}>;
export declare const env: {
    DATABASE_URL: string;
    REDIS_URL: string;
    PORT: number;
    HOST: string;
    NODE_ENV: "development" | "production" | "test";
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    BULLMQ_PREFIX: string;
    LOG_LEVEL: "fatal" | "error" | "warn" | "info" | "debug" | "trace";
    RAILS_DATABASE_URL?: string | undefined;
};
export type Env = z.infer<typeof envSchema>;
/**
 * Check if we're in production
 */
export declare const isProduction: boolean;
/**
 * Check if we're in development
 */
export declare const isDevelopment: boolean;
/**
 * Check if we're in test
 */
export declare const isTest: boolean;
export {};
//# sourceMappingURL=env.d.ts.map