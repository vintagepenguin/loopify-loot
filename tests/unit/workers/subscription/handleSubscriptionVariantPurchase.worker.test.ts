import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../../setup/test-app';
import { createMockJob, resetMocks } from '../../../utils/mocks';
import { createTestOrder, createTestBusinessProfile, createTestShopifyStore, createTestSetup, createTestShopifyUser, createTestShopifyUpsellProduct, createTestShopifyUpsellProductVariant } from '../../../utils/fixtures';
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

import { handleSubscriptionVariantPurchaseWorker } from '../../../../src/workers/subscription/handleSubscriptionVariantPurchase.worker';

describe('handleSubscriptionVariantPurchaseWorker', () => {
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

  it('should update shopify user with first subscription flag', async () => {
    const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
    
    // Update shopify store to be subscription store
    await prisma.shopifyStore.update({
      where: { id: shopifyStore.id },
      data: { isSubscriptionStore: true },
    });

    const shopifyUser = await createTestShopifyUser(prisma, {
      userId: user.id,
      shopifyStoreId: shopifyStore.id,
      shopifyId: '12345',
      hasFirstSubscription: false,
      hasSecondSubscription: false,
    });

    const order = await createTestOrder(prisma, {
      userId: user.id,
      businessProfileId: businessProfile.id,
      orderPlacedAt: new Date(),
    });

    // Create upsell product and variant
    const shopifyUpsellProduct = await createTestShopifyUpsellProduct(prisma, {
      shopifyStoreId: shopifyStore.id,
    });
    const shopifyUpsellProductVariant = await createTestShopifyUpsellProductVariant(prisma, {
      shopifyUpsellProductId: shopifyUpsellProduct.id,
      optionName: 'Test',
      isFirstSubscription: true,
      isSecondSubscription: false,
      subscriptionVariantId: '123',
      discountExpirationIntervalDays: 30,
      discountAdvancedSettings: {},
      shopifyMetafields: {},
    });

    // Mock DiscountService.create
    const mockCreate = vi.fn().mockResolvedValue({
      id: 'discount-id',
      discountCode: 'TEST20',
    });

    vi.spyOn(require('../../../../src/modules/discount/discount.service'), 'DiscountService')
      .mockImplementation(() => ({
        create: mockCreate,
      }));

    const job = createMockJob({
      orderId: order.id,
      shopifyUserId: shopifyUser.id,
      shopifyUpsellProductVariantId: shopifyUpsellProductVariant.id,
      fastify: {
        prisma,
        log: {
          info: vi.fn(),
          warn: vi.fn(),
          error: vi.fn(),
        },
      },
    });

    await handleSubscriptionVariantPurchaseWorker(job as any);

    // Verify shopify user was updated
    const updatedShopifyUser = await prisma.shopifyUser.findUnique({
      where: { id: shopifyUser.id },
    });

    expect(updatedShopifyUser?.hasFirstSubscription).toBe(true);
    expect(updatedShopifyUser?.hasSecondSubscription).toBe(false);
  });

  it('should update shopify user with second subscription flag', async () => {
    const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
    
    await prisma.shopifyStore.update({
      where: { id: shopifyStore.id },
      data: { isSubscriptionStore: true },
    });

    const shopifyUser = await createTestShopifyUser(prisma, {
      userId: user.id,
      shopifyStoreId: shopifyStore.id,
      shopifyId: '12345',
      hasFirstSubscription: false,
      hasSecondSubscription: false,
    });

    const order = await createTestOrder(prisma, {
      userId: user.id,
      businessProfileId: businessProfile.id,
      orderPlacedAt: new Date(),
    });

    // Create upsell product and variant
    const shopifyUpsellProduct2 = await createTestShopifyUpsellProduct(prisma, {
      shopifyStoreId: shopifyStore.id,
    });
    const shopifyUpsellProductVariant = await createTestShopifyUpsellProductVariant(prisma, {
      shopifyUpsellProductId: shopifyUpsellProduct2.id,
      optionName: 'Test',
      isFirstSubscription: false,
      isSecondSubscription: true,
      subscriptionVariantId: '123',
      discountExpirationIntervalDays: 30,
      discountAdvancedSettings: {},
      shopifyMetafields: {},
    });

    const mockCreate = vi.fn().mockResolvedValue({
      id: 'discount-id',
      discountCode: 'TEST20',
    });

    vi.spyOn(require('../../../../src/modules/discount/discount.service'), 'DiscountService')
      .mockImplementation(() => ({
        create: mockCreate,
      }));

    const job = createMockJob({
      orderId: order.id,
      shopifyUserId: shopifyUser.id,
      shopifyUpsellProductVariantId: shopifyUpsellProductVariant.id,
    });
    
    (job as any).data.fastify = app;

    await handleSubscriptionVariantPurchaseWorker(job as any);

    const updatedShopifyUser = await prisma.shopifyUser.findUnique({
      where: { id: shopifyUser.id },
    });

    expect(updatedShopifyUser?.hasFirstSubscription).toBe(false);
    expect(updatedShopifyUser?.hasSecondSubscription).toBe(true);
  });

  it('should create 20% off and free shipping discounts', async () => {
    const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
    
    await prisma.shopifyStore.update({
      where: { id: shopifyStore.id },
      data: { isSubscriptionStore: true },
    });

    const shopifyUser = await prisma.shopifyUser.create({
      data: {
        userId: user.id,
        shopifyStoreId: shopifyStore.id,
        shopifyId: '12345',
      },
    });

    const order = await createTestOrder(prisma, {
      userId: user.id,
      businessProfileId: businessProfile.id,
      orderPlacedAt: new Date(),
      user: user,
      businessProfile: businessProfile,
    });

    // Create upsell product and variant
    const shopifyUpsellProduct3 = await createTestShopifyUpsellProduct(prisma, {
      shopifyStoreId: shopifyStore.id,
    });
    const shopifyUpsellProductVariant = await createTestShopifyUpsellProductVariant(prisma, {
      shopifyUpsellProductId: shopifyUpsellProduct3.id,
      optionName: 'Test',
      isFirstSubscription: true,
      subscriptionVariantId: '123',
      discountExpirationIntervalDays: 30,
      discountAdvancedSettings: {},
      shopifyMetafields: {},
    });

    const mockCreate = vi.fn().mockResolvedValue({
      id: 'discount-id',
      discountCode: 'TEST20',
    });

    vi.spyOn(require('../../../../src/modules/discount/discount.service'), 'DiscountService')
      .mockImplementation(() => ({
        create: mockCreate,
      }));

    const job = createMockJob({
      orderId: order.id,
      shopifyUserId: shopifyUser.id,
      shopifyUpsellProductVariantId: shopifyUpsellProductVariant.id,
    });
    
    (job as any).data.fastify = app;

    await handleSubscriptionVariantPurchaseWorker(job as any);

    // Verify discounts were created (should be called twice - once for 20% off, once for free shipping)
    expect(mockCreate).toHaveBeenCalledTimes(2);
    
    // Check first call (20% off)
    const firstCall = mockCreate.mock.calls[0][0];
    expect(firstCall.discount_type).toBe('percentage');
    expect(firstCall.order_percentage).toBe(20);
    
    // Check second call (free shipping)
    const secondCall = mockCreate.mock.calls[1][0];
    expect(secondCall.discount_type).toBe('free_shipping');
    expect(secondCall.order_percentage).toBe(100);
  });

  it('should skip processing if order is not from subscription store', async () => {
    const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
    
    // Don't set isSubscriptionStore to true
    const shopifyUser = await prisma.shopifyUser.create({
      data: {
        userId: user.id,
        shopifyStoreId: shopifyStore.id,
        shopifyId: '12345',
      },
    });

    const order = await createTestOrder(prisma, {
      userId: user.id,
      businessProfileId: businessProfile.id,
    });

    const mockCreate = vi.fn();

    vi.spyOn(require('../../../../src/modules/discount/discount.service'), 'DiscountService')
      .mockImplementation(() => ({
        create: mockCreate,
      }));

    const job = createMockJob({
      orderId: order.id,
      shopifyUserId: shopifyUser.id,
      shopifyUpsellProductVariantId: 'variant-id',
    });
    
    (job as any).data.fastify = app;

    await handleSubscriptionVariantPurchaseWorker(job as any);

    // Should not create discounts for non-subscription stores
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('should handle missing order gracefully', async () => {
    const job = createMockJob({
      orderId: 'non-existent-id',
      shopifyUserId: 'user-id',
      shopifyUpsellProductVariantId: 'variant-id',
    });
    
    (job as any).data.fastify = app;

    await expect(handleSubscriptionVariantPurchaseWorker(job as any)).resolves.not.toThrow();
  });
});

