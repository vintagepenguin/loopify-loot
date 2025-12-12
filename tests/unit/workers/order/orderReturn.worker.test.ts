import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../../setup/test-app';
import { createMockJob, resetMocks } from '../../../utils/mocks';
import { createTestOrder, createTestBusinessProfile, createTestSetup } from '../../../utils/fixtures';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));
vi.mock('@shopify/shopify-api', () => ({
  shopifyApi: vi.fn(() => ({})),
  LATEST_API_VERSION: '2024-01',
  Session: class {},
}));

// Mock the prisma utility to avoid env validation issues
vi.mock('../../../../src/utils/prisma', () => ({
  prisma: {} as any,
}));

import { orderReturnWorker } from '../../../../src/workers/order/orderReturn.worker';

describe('orderReturnWorker', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;

  beforeEach(async () => {
    try {
      prisma = getTestPrisma();
      app = await buildTestApp({ prisma });
      await cleanupDatabase(prisma);
      resetMocks();
    } catch (error: any) {
      if (error?.message?.includes('DATABASE_URL')) {
        throw new Error(
          'DATABASE_URL or DATABASE_URL_TEST must be set for tests.\n' +
          'Please set DATABASE_URL in your .env file or set DATABASE_URL_TEST environment variable.'
        );
      }
      throw error;
    }
  });

  afterEach(async () => {
    try {
      await cleanupDatabase(prisma);
    } catch (error) {
      // Ignore cleanup errors
    }
    try {
      if (app) {
        await closeTestApp(app);
      }
    } catch (error) {
      // Ignore close errors
    }
  });

  afterEach(async () => {
    try {
      await disconnectTestPrisma();
    } catch (error) {
      // Ignore disconnect errors
    }
  });

  it('should process order return and set returnProcessedAt', async () => {
    const { businessProfile } = await createTestSetup(prisma);
    const order = await createTestOrder(prisma, {
      businessProfileId: businessProfile.id,
      returnProcessedAt: null,
    });

    const job = createMockJob({
      orderId: order.id,
    });
    
    // Attach fastify to job data
    (job as any).data.fastify = app;

    await orderReturnWorker(job as any);

    const updatedOrder = await prisma.order.findUnique({
      where: { id: order.id },
    });

    expect(updatedOrder?.returnProcessedAt).toBeDefined();
    expect(updatedOrder?.returnProcessedAt).toBeInstanceOf(Date);
  });

  it('should set returnProcessedWithLoot based on free returns setting', async () => {
    const { businessProfile } = await createTestSetup(prisma);
    
    // Update business profile to have free returns enabled
    await prisma.businessProfile.update({
      where: { id: businessProfile.id },
      data: {
        settings: {
          ...(businessProfile.settings as any || {}),
          freeReturnsOnOrders: true,
        },
      },
    });

    const order = await createTestOrder(prisma, {
      businessProfileId: businessProfile.id,
      returnProcessedAt: null,
    });

    const job = createMockJob({
      orderId: order.id,
    });
    
    (job as any).data.fastify = app;

    await orderReturnWorker(job as any);

    const updatedOrder = await prisma.order.findUnique({
      where: { id: order.id },
    });

    expect(updatedOrder?.returnProcessedWithLoot).toBe(true);
  });

  it('should skip processing if order already processed', async () => {
    const { businessProfile } = await createTestSetup(prisma);
    const processedAt = new Date('2024-01-01');
    const order = await createTestOrder(prisma, {
      businessProfileId: businessProfile.id,
      returnProcessedAt: processedAt,
    });

    const job = createMockJob({
      orderId: order.id,
    });
    
    (job as any).data.fastify = app;

    await orderReturnWorker(job as any);

    const updatedOrder = await prisma.order.findUnique({
      where: { id: order.id },
    });

    // Should not change the processed date
    expect(updatedOrder?.returnProcessedAt?.getTime()).toBe(processedAt.getTime());
  });

  it('should handle missing order gracefully', async () => {
    const job = createMockJob({
      orderId: 'non-existent-id',
    });
    
    (job as any).data.fastify = app;

    await expect(orderReturnWorker(job as any)).resolves.not.toThrow();
  });
});

