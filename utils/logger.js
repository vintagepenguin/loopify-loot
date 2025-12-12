"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLogger = exports.buildLogger = exports.logger = void 0;
exports.createLogger = createLogger;
const pino_1 = __importDefault(require("pino"));
const env_1 = require("./env");
/**
 * Application logger using Pino
 *
 * In development: pretty-printed output
 * In production: JSON structured logs
 */
exports.logger = (0, pino_1.default)({
    level: env_1.env.LOG_LEVEL,
    transport: env_1.isDevelopment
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
        env: env_1.env.NODE_ENV,
    },
    redact: {
        paths: ['req.headers.authorization']
    }
});
/**
 * Create a child logger with additional context
 */
function createLogger(context) {
    return exports.logger.child({ context });
}
/**
 * Build logger instance (for compatibility with GPT branch code)
 */
const buildLogger = () => exports.logger;
exports.buildLogger = buildLogger;
/**
 * Request logger for Fastify
 */
exports.requestLogger = {
    level: env_1.env.LOG_LEVEL,
    transport: env_1.isDevelopment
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
//# sourceMappingURL=logger.js.map