/**
 * Set up test environment variables
 * This runs before tests to ensure required env vars are set
 */

// Only set defaults if not already set - don't override existing values
if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_TEST) {
  // Try to use the main DATABASE_URL if available, otherwise use a test default
  // Note: Tests will fail if database is not accessible
  console.warn('⚠️  DATABASE_URL or DATABASE_URL_TEST not set. Tests may fail.');
  console.warn('   Set DATABASE_URL_TEST to use a separate test database, or DATABASE_URL to use the main database.');
}

if (!process.env.REDIS_URL) {
  process.env.REDIS_URL = 'redis://localhost:6379/1';
  console.warn('⚠️  REDIS_URL not set, using default: redis://localhost:6379/1');
}

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}

// Set other optional vars with defaults (only if not set)
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test-secret-key';
}
if (!process.env.BULLMQ_PREFIX) {
  process.env.BULLMQ_PREFIX = 'test';
}

