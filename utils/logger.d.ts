import pino from 'pino';
/**
 * Application logger using Pino
 *
 * In development: pretty-printed output
 * In production: JSON structured logs
 */
export declare const logger: pino.Logger<never, boolean>;
/**
 * Create a child logger with additional context
 */
export declare function createLogger(context: string): pino.Logger<never, boolean>;
/**
 * Build logger instance (for compatibility with GPT branch code)
 */
export declare const buildLogger: () => pino.Logger<never, boolean>;
/**
 * Request logger for Fastify
 */
export declare const requestLogger: {
    level: "fatal" | "error" | "warn" | "info" | "debug" | "trace";
    transport: {
        target: string;
        options: {
            colorize: boolean;
            translateTime: string;
            ignore: string;
        };
    } | undefined;
};
export type Logger = ReturnType<typeof buildLogger>;
//# sourceMappingURL=logger.d.ts.map