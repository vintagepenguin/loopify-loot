import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { SubscriptionsDiscountService } from '../../../src/services/subscriptions/discountService.service';
import { createTestUser, createTestBusinessProfile, createTestOrder, createTestSetup } from '../../utils/fixtures';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));
vi.mock('@shopify/shopify-api', () => ({
  shopifyApi: vi.fn(() => ({})),
  LATEST_API_VERSION: '2024-01',
  Session: class {},
}));

describe('SubscriptionsDiscountService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let subscriptionsService: SubscriptionsDiscountService;

  beforeEach(async () => {
    try {
      prisma = getTestPrisma();
      app = await buildTestApp({ prisma });
      subscriptionsService = new SubscriptionsDiscountService(app);
      await cleanupDatabase(prisma);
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

  describe('createTwentyPercentOffDiscount', () => {
    it('should create a 20% off discount for subscription', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const order = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
        orderPlacedAt: new Date(),
      });

      // Mock DiscountService.create
      const mockCreate = vi.fn().mockResolvedValue({
        id: 'discount-id',
        discountCode: 'TEST20',
        orderPercentage: 20,
      });

      vi.spyOn(require('../../../src/modules/discount/discount.service'), 'DiscountService')
        .mockImplementation(() => ({
          create: mockCreate,
        }));

      const result = await subscriptionsService.createTwentyPercentOffDiscount(order);

      expect(mockCreate).toHaveBeenCalled();
      const callArgs = mockCreate.mock.calls[0][0];
      expect(callArgs.order_percentage).toBe(20);
      expect(callArgs.discount_type).toBe('percentage');
      expect(callArgs.is_from_subscription_variant_purchase).toBe(true);
      expect(callArgs.unlimited_use).toBe(true);
    });

    it('should set expires_at to 1 month from order placed date', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const orderPlacedAt = new Date('2024-01-01');
      const order = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
        orderPlacedAt,
      });

      const mockCreate = vi.fn().mockResolvedValue({
        id: 'discount-id',
        discountCode: 'TEST20',
      });

      vi.spyOn(require('../../../src/modules/discount/discount.service'), 'DiscountService')
        .mockImplementation(() => ({
          create: mockCreate,
        }));

      await subscriptionsService.createTwentyPercentOffDiscount(order);

      const callArgs = mockCreate.mock.calls[0][0];
      const expiresAt = new Date(callArgs.expires_at);
      const expectedExpiresAt = new Date(orderPlacedAt);
      expectedExpiresAt.setDate(expectedExpiresAt.getDate() + 30);

      // Allow 1 day difference for test timing
      const diffDays = Math.abs((expiresAt.getTime() - expectedExpiresAt.getTime()) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBeLessThan(2);
    });
  });

  describe('createFreeShippingDiscount', () => {
    it('should create a free shipping discount for subscription', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const order = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
        orderPlacedAt: new Date(),
      });

      const mockCreate = vi.fn().mockResolvedValue({
        id: 'discount-id',
        discountCode: 'FREESHIP',
        discountType: 'free_shipping',
      });

      vi.spyOn(require('../../../src/modules/discount/discount.service'), 'DiscountService')
        .mockImplementation(() => ({
          create: mockCreate,
        }));

      const result = await subscriptionsService.createFreeShippingDiscount(order);

      expect(mockCreate).toHaveBeenCalled();
      const callArgs = mockCreate.mock.calls[0][0];
      expect(callArgs.discount_type).toBe('free_shipping');
      expect(callArgs.order_percentage).toBe(100);
      expect(callArgs.is_from_subscription_variant_purchase).toBe(true);
      expect(callArgs.unlimited_use).toBe(true);
    });
  });
});

