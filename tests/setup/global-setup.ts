import { setupTestDatabase } from './test-db-setup';

/**
 * Global setup for all tests
 * Runs once before all tests
 */
export default async function globalSetup() {
  // Check if DATABASE_URL_TEST or DATABASE_URL is already set
  if (process.env.DATABASE_URL_TEST || process.env.DATABASE_URL) {
    console.log('✅ Using existing database connection');
    return;
  }

  // Try to setup test database using testcontainers
  try {
    await setupTestDatabase();
  } catch (error) {
    console.error('❌ Failed to setup test database:', error);
    console.error('💡 Make sure Docker is running and testcontainers can start containers');
    throw error;
  }
}

