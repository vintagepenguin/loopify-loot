import type { PrismaClient } from '@prisma/client';
import { PrismaClient as PrismaClientConstructor } from '@prisma/client';
import { randomBytes } from 'crypto';

/**
 * Test database utilities for managing Prisma client in tests
 */

let testPrisma: PrismaClient | null = null;

/**
 * Get or create a test Prisma client instance
 * Uses DATABASE_URL_TEST if available, otherwise falls back to DATABASE_URL
 */
export function getTestPrisma(): PrismaClient {
  if (testPrisma) {
    return testPrisma;
  }

  const databaseUrl = process.env.DATABASE_URL_TEST || process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL or DATABASE_URL_TEST must be set for tests.\n' +
      'Set DATABASE_URL_TEST to use a separate test database, or DATABASE_URL to use the main database.'
    );
  }

  testPrisma = new PrismaClientConstructor({
    datasources: {
      db: {
        url: databaseUrl,
      },
    },
    log: process.env.DEBUG ? ['query', 'error', 'warn'] : ['error'],
  });

  return testPrisma;
}

/**
 * Clean up all test data from the database
 * This should be called after each test or test suite
 * Delete in reverse order of dependencies to respect foreign keys
 */
/**
 * Clean up all test data from the database
 * This should be called after each test or test suite
 * Delete in reverse order of dependencies to respect foreign keys
 */
export async function cleanupDatabase(prisma: PrismaClient): Promise<void> {
  // Helper to safely delete from a model
  const deleteMany = async (model: any, modelName: string) => {
    try {
      if (model && typeof model.deleteMany === 'function') {
        await model.deleteMany();
      }
    } catch (error: any) {
      // Ignore errors for missing tables, permission issues, or empty tables
      // Only log if it's not a permission or table-not-found error
      if (error?.code !== 'P2025' && error?.code !== '42P01' && !error?.message?.includes('denied')) {
        // Silently ignore - this is expected in test environments
      }
    }
  };

  try {
    // Delete in reverse order of dependencies
    await deleteMany(prisma.orderDiscountUser, 'orderDiscountUser');
    await deleteMany(prisma.orderProduct, 'orderProduct');
    await deleteMany(prisma.order, 'order');
    await deleteMany(prisma.discountUser, 'discountUser');
    await deleteMany(prisma.discount, 'discount');
    await deleteMany(prisma.shopifyUpsellVariantRule, 'shopifyUpsellVariantRule');
    await deleteMany(prisma.shopifyUpsellProductVariant, 'shopifyUpsellProductVariant');
    await deleteMany(prisma.shopifyUpsellProduct, 'shopifyUpsellProduct');
    await deleteMany(prisma.shopifyCollectionsProduct, 'shopifyCollectionsProduct');
    await deleteMany(prisma.shopifyCollection, 'shopifyCollection');
    await deleteMany(prisma.shopifyProductView, 'shopifyProductView');
    await deleteMany(prisma.shopifyProduct, 'shopifyProduct');
    await deleteMany(prisma.shopifyOrder, 'shopifyOrder');
    await deleteMany(prisma.shopifyUser, 'shopifyUser');
    await deleteMany(prisma.shopifyDiscount, 'shopifyDiscount');
    await deleteMany(prisma.shopifyDiscountConfiguration, 'shopifyDiscountConfiguration');
    await deleteMany(prisma.shopifyWebhook, 'shopifyWebhook');
    await deleteMany(prisma.shopifySession, 'shopifySession');
    await deleteMany(prisma.shopifyStore, 'shopifyStore');
    await deleteMany(prisma.businessRelation, 'businessRelation');
    await deleteMany(prisma.businessProfile, 'businessProfile');
    await deleteMany(prisma.viewOnlyUser, 'viewOnlyUser');
    await deleteMany(prisma.user, 'user');
    await deleteMany(prisma.stripeToken, 'stripeToken');
    await deleteMany(prisma.sendgridDomainAuthentication, 'sendgridDomainAuthentication');
    await deleteMany(prisma.historicalShopifyOrder, 'historicalShopifyOrder');
    await deleteMany(prisma.combinedDiscountEvent, 'combinedDiscountEvent');
    await deleteMany(prisma.generalBranding, 'generalBranding');
    await deleteMany(prisma.lootBoxBranding, 'lootBoxBranding');
  } catch (error) {
    // Ignore cleanup errors - this is expected in test environments
  }
}

/**
 * Run a test within a database transaction
 * The transaction is rolled back after the test completes
 */
export async function withTransaction<T>(
  prisma: PrismaClient,
  callback: (tx: PrismaClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const result = await callback(tx as PrismaClient);
    // Force rollback by throwing an error
    throw new Error('ROLLBACK_TRANSACTION');
  }).catch((error) => {
    if (error.message === 'ROLLBACK_TRANSACTION') {
      // Extract the result from the error if needed
      // For now, we'll just return undefined and handle it differently
      return undefined as T;
    }
    throw error;
  });
}

/**
 * Generate a unique test identifier
 */
export function generateTestId(prefix: string = 'test'): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

/**
 * Disconnect the test Prisma client
 */
export async function disconnectTestPrisma(): Promise<void> {
  if (testPrisma) {
    await testPrisma.$disconnect();
    testPrisma = null;
  }
}

