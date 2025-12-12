import { disconnectTestPrisma } from './test-db';

/**
 * Global teardown for all tests
 * Runs once after all tests
 */
export default async function globalTeardown() {
  await disconnectTestPrisma();
  console.log('✅ Test database disconnected');
}

