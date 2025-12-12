# Loopify Loot

A Node.js backend built with Fastify, Apollo Server (GraphQL), Prisma ORM, and BullMQ workers. This backend is designed to eventually replace the existing Rails `staq-backend`.

## Tech Stack

- **Runtime**: Node.js 18.18+
- **Language**: TypeScript
- **HTTP Server**: Fastify
- **GraphQL**: Apollo Server 4
- **Database**: PostgreSQL with Prisma ORM
- **Job Queue**: BullMQ with Redis
- **Logging**: Pino

## Quick Start

### Prerequisites

- Node.js 18.18+
- PostgreSQL 14+
- Redis 7+

### Installation

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run prisma:generate

# Copy environment file and configure
cp .env.example .env
# Edit .env with your database credentials

# Run database migrations
npm run prisma:migrate

# (Optional) Seed the database
npm run prisma:seed
```

### Running the Application

```bash
# Start the development server (with hot reload)
npm run dev

# Start workers (in a separate terminal)
npm run worker

# Or start workers with hot reload
npm run worker:dev
```

### Using Docker

```bash
# Start all services (app, workers, postgres, redis)
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop all services
docker-compose down
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Fastify + Apollo server with hot reload |
| `npm run worker` | Start all BullMQ workers |
| `npm run worker:dev` | Start workers with hot reload |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Run compiled production build |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Run database migrations (dev) |
| `npm run prisma:migrate:prod` | Deploy migrations (production) |
| `npm run prisma:seed` | Seed the database |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm run migrate` | Run migration script |
| `npm run sync-data` | Run data sync script |
| `npm run import-from-rails` | Import data from Rails backend |
| `npm run typecheck` | Type check without emitting files |
| `npm run lint` | Run ESLint |

## Project Structure

```
node/
├── prisma/                     # Prisma ORM
│   ├── schema.prisma           # Database schema
│   ├── migrations/             # Database migrations
│   └── seed.ts                 # Seed script
│
├── src/
│   ├── app/                    # Fastify application
│   │   ├── index.ts            # App entry point
│   │   └── plugins/            # Fastify plugins
│   │       ├── graphql.ts      # Apollo Server setup
│   │       ├── prisma.ts       # Prisma client plugin
│   │       ├── redis.ts        # Redis client plugin
│   │       ├── bullmq.ts       # BullMQ queues plugin
│   │       └── auth.ts         # Authentication plugin
│   │
│   ├── modules/                # Domain modules
│   │   ├── index.ts           # Centralized module exports
│   │   ├── businessProfile/
│   │   │   ├── businessProfile.schema.ts    # GraphQL types
│   │   │   ├── businessProfile.service.ts   # Business logic
│   │   │   ├── businessProfile.loader.ts    # DataLoader for batching
│   │   │   └── businessProfile.resolver.ts  # Resolver exports
│   │   └── user/
│   │       └── ...             # Same structure
│   │
│   └── workers/                # BullMQ workers
│       ├── index.ts            # Worker entry point
│       ├── shopify/
│       │   ├── getHistoricalOrders.worker.ts
│       │   └── productUpdate.worker.ts
│       ├── marketing/
│       │   └── syncToKlaviyo.worker.ts
│       └── test/
│           └── test.worker.ts  # Test worker
│
├── utils/                      # Shared utilities
│   ├── logger.ts               # Pino logger
│   ├── env.ts                  # Environment validation
│   └── errors.ts               # Error classes
│
├── config/                     # Configuration
│   ├── index.ts                # Main config
│   ├── queues.ts               # BullMQ queue config (enum-based)
│   └── constants.ts            # App constants
│
├── scripts/                     # CLI scripts
│   ├── migrate.ts              # Migration runner
│   ├── sync-data.ts            # Data sync script
│   └── import-from-rails.ts    # Rails import script
│
├── package.json
├── tsconfig.json
├── dockerfile
├── docker-compose.yaml
└── .env.example
```

## GraphQL API

The GraphQL endpoint is available at `/graphql`.

### Example Queries

```graphql
# Health check
query {
  hello
  status {
    version
    uptime
    timestamp
  }
}

# Get business profiles
query {
  businessProfiles(limit: 10) {
    id
    uuid
    name
    slug
    user {
      email
      fullName
    }
  }
}

# Get users
query {
  users {
    id
    email
    firstName
    lastName
    businessProfiles {
      name
    }
  }
}
```

### Example Mutations

```graphql
# Create a user
mutation {
  createUser(input: {
    email: "test@example.com"
    firstName: "Test"
    lastName: "User"
  }) {
    id
    uuid
    email
  }
}

# Create a business profile
mutation {
  createBusinessProfile(input: {
    userId: 1
    name: "My Store"
    slug: "my-store"
  }) {
    id
    uuid
    name
    slug
  }
}
```

## Adding New Features

### Adding a New Module

1. Create a new folder in `src/modules/`:
   ```
   src/modules/newModule/
   ├── newModule.schema.ts
   ├── newModule.service.ts
   ├── newModule.loader.ts
   └── newModule.resolver.ts
   ```

2. Add the Prisma model to `prisma/schema.prisma`

3. Export from `src/modules/index.ts`:
   - Add typeDefs to the `typeDefs` array
   - Add resolvers to the `resolvers` array
   - Add service to `createContext` function
   - Add loader to `createContext` function

4. Run `npm run prisma:migrate` to create the migration

### Adding a New Worker

1. Create a new file in the appropriate folder under `src/workers/`

2. Export a processor function that handles the job

3. Add the queue to `config/queues.ts`:
   - Add to `QueueName` enum
   - Add to `queueCatalog` array with concurrency settings

4. Register the processor in `src/workers/index.ts`

## Migrating from Rails

The Node backend is designed to mirror the Rails `staq-backend`. When adding new features:

1. **DO NOT** modify anything in `/staq-backend`

2. Check the Rails model in `/staq-backend/app/models/`

3. Mirror the table structure in `prisma/schema.prisma`:
   - Use `@map()` for snake_case column names
   - Use `@@map()` for snake_case table names

4. Mirror the GraphQL types from Rails GraphQL schema

5. Implement equivalent service logic

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Required |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `PORT` | Server port | `4000` |
| `HOST` | Server host | `0.0.0.0` |
| `NODE_ENV` | Environment | `development` |
| `JWT_SECRET` | JWT signing secret | `development-secret-key-change-in-production` |
| `JWT_EXPIRES_IN` | JWT expiration | `7d` |
| `BULLMQ_PREFIX` | BullMQ queue prefix | `loot` |
| `LOG_LEVEL` | Logging level | `info` |
| `RAILS_DATABASE_URL` | Rails DB (for migration) | Optional |

## Health Endpoints

- `GET /healthz` - Health check (always returns OK if server is running)
- `GET /ready` - Readiness check (verifies DB and Redis connections)

## License

MIT
