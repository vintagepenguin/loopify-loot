"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const env_1 = require("../utils/env");
exports.config = {
    env: env_1.env.NODE_ENV,
    app: {
        port: env_1.env.PORT,
        host: env_1.env.HOST
    },
    database: {
        url: env_1.env.DATABASE_URL
    },
    redis: {
        url: env_1.env.REDIS_URL
    },
    queues: {
        prefix: env_1.env.BULLMQ_PREFIX
    },
    auth: {
        jwtSecret: env_1.env.JWT_SECRET,
        jwtExpiresIn: env_1.env.JWT_EXPIRES_IN
    },
    graphql: {
        path: '/graphql',
        playground: env_1.env.NODE_ENV !== 'production',
        introspection: env_1.env.NODE_ENV !== 'production',
    },
    logging: {
        level: env_1.env.LOG_LEVEL,
    },
    rails: {
        databaseUrl: env_1.env.RAILS_DATABASE_URL,
    },
};
//# sourceMappingURL=index.js.map