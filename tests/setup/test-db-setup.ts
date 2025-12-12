import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { getTestPrisma } from './test-db';

let container: StartedPostgreSqlContainer | null = null;

/**
 * Setup test database using testcontainers
 * This will start a PostgreSQL container for testing
 */
export async function setupTestDatabase(): Promise<string> {
  if (container) {
    return container.getConnectionUri();
  }

  console.log('🐳 Starting PostgreSQL test container...');
  container = await new PostgreSqlContainer('postgres:15-alpine')
    .withDatabase('test_db')
    .withUsername('postgres')
    .withPassword('postgres')
    .start();

  const connectionUri = container.getConnectionUri();
  console.log(`✅ Test database started at: ${connectionUri.replace(/:[^:@]+@/, ':****@')}`);

  // Set environment variable for tests
  process.env.DATABASE_URL_TEST = connectionUri;

  // Run migrations
  const { execSync } = require('child_process');
  try {
    console.log('📦 Running database migrations...');
    execSync(`DATABASE_URL="${connectionUri}" npx prisma migrate deploy`, {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: connectionUri },
    });
    console.log('✅ Migrations completed');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }

  return connectionUri;
}

/**
 * Stop test database container
 */
export async function stopTestDatabase(): Promise<void> {
  if (container) {
    console.log('🛑 Stopping test database container...');
    await container.stop();
    container = null;
    delete process.env.DATABASE_URL_TEST;
    console.log('✅ Test database stopped');
  }
}

