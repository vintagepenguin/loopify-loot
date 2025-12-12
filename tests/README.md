# Testing Setup

This directory contains the test suite for the Loopify Loot Node.js backend using Vitest.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up test database:**
   - Create a test database (or use a separate database URL)
   - Set `DATABASE_URL_TEST` environment variable (optional, falls back to `DATABASE_URL`)
   - Run migrations:
     ```bash
     npm run prisma:migrate
     ```

3. **Run tests:**
   ```bash
   # Run all tests
   npm test

   # Run tests in watch mode
   npm run test:watch

   # Run tests with UI
   npm run test:ui

   # Run tests with coverage
   npm run test:coverage
   ```

## Test Structure

```
tests/
├── setup/              # Test configuration and utilities
│   ├── test-db.ts      # Database setup and cleanup
│   ├── test-app.ts     # Fastify app builder
│   ├── test-context.ts  # GraphQL context builder
│   ├── global-setup.ts  # Global test setup
│   └── global-teardown.ts # Global test teardown
├── unit/               # Unit tests
│   ├── services/       # Service layer tests
│   └── workers/        # Worker tests
├── integration/        # Integration tests
│   └── graphql/        # GraphQL resolver tests
├── utils/              # Shared test utilities
│   ├── mocks.ts        # Mock utilities
│   └── fixtures.ts     # Test data factories
└── helpers/            # Test helpers
    ├── graphql.ts      # GraphQL helpers
    └── bullmq.ts       # BullMQ helpers
```

## Writing Tests

### Service Tests

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getTestPrisma, cleanupDatabase } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { YourService } from '../../../src/modules/yourModule/yourModule.service';
import { createTestUser } from '../../utils/fixtures';

describe('YourService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let service: YourService;

  beforeEach(async () => {
    prisma = getTestPrisma();
    app = await buildTestApp({ prisma });
    service = new YourService(app);
    await cleanupDatabase(prisma);
  });

  afterEach(async () => {
    await cleanupDatabase(prisma);
    await closeTestApp(app);
  });

  it('should do something', async () => {
    const user = await createTestUser(prisma);
    // Your test here
  });
});
```

### GraphQL Resolver Tests

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getTestPrisma, cleanupDatabase } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { mergedResolvers, mergedTypeDefs } from '../../../src/modules';
import mercurius from 'mercurius';

describe('YourResolver', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildTestApp();
    await app.register(mercurius, {
      schema: mergedTypeDefs,
      resolvers: mergedResolvers,
    });
  });

  it('should execute query', async () => {
    const query = `query { hello }`;
    const response = await app.graphql(query);
    expect(response.data.hello).toBeDefined();
  });
});
```

### Worker Tests

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { createMockJob } from '../../utils/mocks';
import { yourWorker } from '../../../src/workers/yourWorker';

describe('yourWorker', () => {
  it('should process job', async () => {
    const job = createMockJob({ data: 'test' });
    await yourWorker(job);
    // Assertions
  });
});
```

## Test Fixtures

Use the fixture functions to create test data:

```typescript
import { createTestUser, createTestBusinessProfile, createTestSetup } from '../../utils/fixtures';

// Create individual entities
const user = await createTestUser(prisma, { email: 'test@example.com' });
const businessProfile = await createTestBusinessProfile(prisma, { userId: user.id });

// Or create a complete setup
const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
```

## Mocking

Use the mock utilities for external services:

```typescript
import { createMockShopifyGraphQLClient, createMockRedis } from '../../utils/mocks';

const mockClient = createMockShopifyGraphQLClient();
// Use mockClient in your tests
```

## Database Cleanup

Tests automatically clean up the database after each test. The cleanup order respects foreign key constraints.

## Notes

- Tests use a separate test database (via `DATABASE_URL_TEST`)
- Each test suite cleans up after itself
- Global setup/teardown handles database connections
- Mock external services (Shopify, Redis, etc.) to avoid real API calls

