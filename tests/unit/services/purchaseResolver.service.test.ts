import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { PurchaseResolverService } from '../../../src/services/upsell/purchaseResolver.service';
import { createTestUser, createTestBusinessProfile, createTestShopifyStore, createTestOrder, createTestSetup, createTestShopifyUser } from '../../utils/fixtures';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));
vi.mock('@shopify/shopify-api', () => ({
  shopifyApi: vi.fn(() => ({})),
  LATEST_API_VERSION: '2024-01',
  Session: class {},
}));

describe('PurchaseResolverService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let purchaseResolver: PurchaseResolverService;

  beforeEach(async () => {
    try {
      prisma = getTestPrisma();
      app = await buildTestApp({ prisma });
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

  describe('initialize', () => {
    it('should find existing discount by initiator', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const order = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
      });

      // Create a discount with order as initiator
      const discount = await prisma.discount.create({
        data: {
          uuid: `Discount_${Date.now()}`,
          businessProfileId: businessProfile.id,
          userId: user.id,
          initiatorId: order.id,
          initiatorType: 'Order',
          discountType: 'FIXED_AMOUNT',
          amountCents: 1000,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          availableAt: new Date(),
        },
      });

      const shopifyUpsellProduct = {
        id: 'test-upsell-product-id',
        creditBoostCents: 500,
        vipMemberDurationDays: 30,
      };

      purchaseResolver = new PurchaseResolverService(app, {
        shopifyUpsellProduct,
        order,
      });

      await purchaseResolver.initialize();

      // Verify discount was found (accessing private property for testing)
      expect((purchaseResolver as any).discount).toBeDefined();
      expect((purchaseResolver as any).discount.id).toBe(discount.id);
    });

    it('should not find discount when none exists', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const order = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
      });

      const shopifyUpsellProduct = {
        id: 'test-upsell-product-id',
        creditBoostCents: 500,
      };

      purchaseResolver = new PurchaseResolverService(app, {
        shopifyUpsellProduct,
        order,
      });

      await purchaseResolver.initialize();

      // Verify no discount was found
      expect((purchaseResolver as any).discount).toBeNull();
    });
  });

  describe('issueUpsellOfferings', () => {
    it('should issue store credit discount when credit back perk is enabled', async () => {
      const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
      
      // Create shopify user
      const shopifyUser = await createTestShopifyUser(prisma, {
        userId: user.id,
        shopifyStoreId: shopifyStore.id,
        shopifyId: '12345',
      });

      const order = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
        orderPlacedAt: new Date(),
      });

      const shopifyUpsellProductVariant = {
        id: 'variant-id',
        creditBackPerk: { enabled: true },
        discountAmountCents: 1000,
        discountExpirationIntervalDays: 30,
        discountAdvancedSettings: {},
        discountType: 0, // fixed_amount
      };

      const shopifyUpsellProduct = {
        id: 'upsell-product-id',
        creditBoostCents: 500,
        vipMemberDurationDays: 30,
      };

      // Mock queues
      const mockAdd = vi.fn();
      app.queues = {
        [app.queues?.['order:upsell-product-purchased'] as any]: {
          add: mockAdd,
        },
      } as any;

      // Mock BusinessProfileService.generateDiscount
      vi.spyOn(require('../../../src/modules/businessProfile/businessProfile.service'), 'BusinessProfileService')
        .mockImplementation(() => ({
          generateDiscount: vi.fn().mockResolvedValue({
            id: 'discount-id',
            discountCode: 'TEST123',
          }),
        }));

      purchaseResolver = new PurchaseResolverService(app, {
        shopifyUpsellProduct,
        order: {
          ...order,
          purchasedShopifyUpsellVariant: shopifyUpsellProductVariant,
        },
      });

      await purchaseResolver.issueUpsellOfferings();

      // Verify shopify user was updated
      const updatedShopifyUser = await prisma.shopifyUser.findUnique({
        where: { id: shopifyUser.id },
      });
      expect(updatedShopifyUser?.firstTimeUpsellPurchaseComplete).toBe(true);
    });

    it('should update shopify user with VIP expiration when configured', async () => {
      const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
      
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
      });

      const shopifyUpsellProduct = {
        id: 'upsell-product-id',
        creditBoostCents: 500,
        vipMemberDurationDays: 60, // 60 days VIP
      };

      purchaseResolver = new PurchaseResolverService(app, {
        shopifyUpsellProduct,
        order: {
          ...order,
          purchasedShopifyUpsellVariant: null,
        },
      });

      await purchaseResolver.issueUpsellOfferings();

      const updatedShopifyUser = await prisma.shopifyUser.findUnique({
        where: { id: shopifyUser.id },
      });
      expect(updatedShopifyUser?.vipExpiresAt).toBeDefined();
      expect(updatedShopifyUser?.vipExpiresAt).toBeInstanceOf(Date);
    });
  });
});

