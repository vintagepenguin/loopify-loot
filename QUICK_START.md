# Quick Start Guide

## Initial Setup

1. **Install dependencies:**
   ```bash
   cd node
   npm install
   ```

2. **Set up environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your DATABASE_URL and REDIS_URL
   ```

3. **Set up database:**
   ```bash
   # Generate Prisma Client
   npm run prisma:generate
   
   # Create initial migration
   npm run prisma:migrate:dev -- --name init
   ```

## Running the Application

### Development Server
```bash
npm run dev
```
- Server starts on `http://localhost:3000`
- GraphQL endpoint: `http://localhost:3000/graphql`
- Health check: `http://localhost:3000/health`

### Workers
```bash
npm run worker
```
- Starts all BullMQ workers
- Processes jobs from Redis queues

### Using Docker
```bash
docker-compose up
```
- Starts PostgreSQL, Redis, app, and workers together

## Testing GraphQL

### Test Query
```graphql
query {
  hello
}
```

Expected response:
```json
{
  "data": {
    "hello": "Hello from Node.js backend!"
  }
}
```

### BusinessProfile Query
```graphql
query {
  businessProfiles {
    id
    uuid
    userId
    createdAt
  }
}
```

## Testing Workers

Add a test job to the queue (you can do this via a script or GraphQL mutation):

```typescript
// Example: Add test job
await fastify.queues[QUEUE_NAMES.TEST].add('test-job', {});
```

The test worker will log "worker OK" when it processes the job.

## Project Structure for Mirroring Rails

When mirroring Rails models, follow this pattern:

1. **Add Prisma Model** (`prisma/schema.prisma`):
   ```prisma
   model YourModel {
     id        String   @id @default(uuid())
     // ... fields matching Rails model
     createdAt DateTime @default(now())
     updatedAt DateTime @updatedAt
   }
   ```

2. **Create Module** (`src/modules/yourModel/`):
   - `yourModel.schema.ts` - GraphQL type definitions
   - `yourModel.resolver.ts` - GraphQL resolvers
   - `yourModel.service.ts` - Business logic (mirrors Rails service)
   - `yourModel.loader.ts` - DataLoader for N+1 prevention

3. **Update GraphQL**:
   - Add types to `src/modules/graphql/schema.ts`
   - Add resolvers to `src/modules/graphql/resolvers.ts`
   - Register service in `src/app/plugins/graphql.ts`

4. **Run Migration**:
   ```bash
   npm run prisma:migrate:dev
   ```

## Key Files

- **App Entry**: `src/app/index.ts`
- **GraphQL Schema**: `src/modules/graphql/schema.ts`
- **GraphQL Resolvers**: `src/modules/graphql/resolvers.ts`
- **Prisma Schema**: `prisma/schema.prisma`
- **Workers**: `src/workers/index.ts`
- **Config**: `src/config/`

## Environment Variables

Required:
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `PORT` - Server port (default: 3000)
- `NODE_ENV` - Environment (development/production/test)

Optional:
- `JWT_SECRET` - For authentication (when implemented)
