export declare const config: {
    env: "development" | "production" | "test";
    app: {
        port: number;
        host: string;
    };
    database: {
        url: string;
    };
    redis: {
        url: string;
    };
    queues: {
        prefix: string;
    };
    auth: {
        jwtSecret: string;
        jwtExpiresIn: string;
    };
    graphql: {
        path: string;
        playground: boolean;
        introspection: boolean;
    };
    logging: {
        level: "fatal" | "error" | "warn" | "info" | "debug" | "trace";
    };
    rails: {
        databaseUrl: string | undefined;
    };
};
export type AppConfig = typeof config;
//# sourceMappingURL=index.d.ts.map