import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { OrdersFactoryService } from '../../../src/services/orders/factory.service';
import { createTestUser, createTestBusinessProfile, createTestShopifyStore, createTestOrder, createTestSetup, createTestShopifyOrder } from '../../utils/fixtures';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));
vi.mock('@shopify/shopify-api', () => ({
  shopifyApi: vi.fn(() => ({})),
  LATEST_API_VERSION: '2024-01',
  Session: class {},
}));

describe('OrdersFactoryService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let ordersFactory: OrdersFactoryService;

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

  describe('processOrder', () => {
    it('should create a new order when order does not exist', async () => {
      const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
      
      // Create ShopifyOrder (order generator)
      const shopifyOrder = await createTestShopifyOrder(prisma, {
        shopifyStoreId: shopifyStore.id,
        shopifyId: '12345',
        userId: user.id,
        email: user.email || 'test@example.com',
        subtotalCents: 10000,
        totalCents: 11000,
        fulfillmentStatus: 'unfulfilled',
      });

      const orderGenerator = {
        id: shopifyOrder.id,
        shopifyId: shopifyOrder.shopifyId,
        shopifyStoreId: shopifyStore.id,
        userId: user.id,
        email: user.email,
        subtotalCents: shopifyOrder.subtotalCents,
        totalCents: shopifyOrder.totalCents,
        fulfillmentStatus: shopifyOrder.fulfillmentStatus,
        confirmationNumber: 'TEST123',
        shippingZipCode: '12345',
        rawData: shopifyOrder.rawData,
        businessProfileId: businessProfile.id,
      };

      ordersFactory = new OrdersFactoryService(app, orderGenerator);
      await ordersFactory.processOrder();

      // Verify order was created
      const order = await prisma.order.findFirst({
        where: { shopifyOrderId: shopifyOrder.shopifyId },
      });

      expect(order).toBeDefined();
      expect(order?.userId).toBe(user.id);
      expect(order?.businessProfileId).toBe(businessProfile.id);
      expect(order?.totalCents).toBe(11000);
    });

    it('should update existing order when order already exists', async () => {
      const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
      
      const shopifyOrder = await createTestShopifyOrder(prisma, {
        shopifyStoreId: shopifyStore.id,
        shopifyId: '12345',
        userId: user.id,
        email: user.email || 'test@example.com',
        subtotalCents: 10000,
        totalCents: 11000,
        fulfillmentStatus: 'unfulfilled',
      });

      // Create existing order
      const existingOrder = await createTestOrder(prisma, {
        userId: user.id,
        businessProfileId: businessProfile.id,
        shopifyOrderId: shopifyOrder.shopifyId,
        totalCents: 5000,
      });

      const orderGenerator = {
        id: shopifyOrder.id,
        shopifyId: shopifyOrder.shopifyId,
        shopifyStoreId: shopifyStore.id,
        userId: user.id,
        email: user.email,
        subtotalCents: shopifyOrder.subtotalCents,
        totalCents: 15000, // Updated total
        fulfillmentStatus: 'fulfilled',
        confirmationNumber: 'TEST123',
        shippingZipCode: '12345',
        rawData: shopifyOrder.rawData,
        businessProfileId: businessProfile.id,
      };

      ordersFactory = new OrdersFactoryService(app, orderGenerator);
      await ordersFactory.processOrder();

      // Verify order was updated
      const updatedOrder = await prisma.order.findUnique({
        where: { id: existingOrder.id },
      });

      expect(updatedOrder?.totalCents).toBe(15000);
      expect(updatedOrder?.fulfilled).toBe(true);
    });

    it('should process discount redemptions', async () => {
      const { user, businessProfile, shopifyStore } = await createTestSetup(prisma);
      
      // Create discount with code
      const discount = await prisma.discount.create({
        data: {
          uuid: `Discount_${Date.now()}`,
          businessProfileId: businessProfile.id,
          userId: user.id,
          discountType: 'FIXED_AMOUNT',
          amountCents: 1000,
          discountCode: 'TEST10',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          availableAt: new Date(),
        },
      });

      // Create discount user
      await prisma.discountUser.create({
        data: {
          discountId: discount.id,
          userId: user.id,
        },
      });

      const shopifyOrder = await createTestShopifyOrder(prisma, {
        shopifyStoreId: shopifyStore.id,
        shopifyId: '12345',
        userId: user.id,
        email: user.email || 'test@example.com',
        subtotalCents: 10000,
        totalCents: 11000,
        fulfillmentStatus: 'unfulfilled',
        rawData: {
          created_at: new Date().toISOString(),
          line_items: [],
          discount_codes: [{ code: 'TEST10' }],
        },
      });

      const orderGenerator = {
        id: shopifyOrder.id,
        shopifyId: shopifyOrder.shopifyId,
        shopifyStoreId: shopifyStore.id,
        userId: user.id,
        email: user.email,
        subtotalCents: shopifyOrder.subtotalCents,
        totalCents: shopifyOrder.totalCents,
        fulfillmentStatus: shopifyOrder.fulfillmentStatus,
        confirmationNumber: 'TEST123',
        shippingZipCode: '12345',
        rawData: shopifyOrder.rawData,
        businessProfileId: businessProfile.id,
      };

      // Mock queues
      const mockAdd = vi.fn();
      app.queues = {
        [app.queues?.['marketing:sync-user-to-platforms'] as any]: {
          add: mockAdd,
        },
      } as any;

      ordersFactory = new OrdersFactoryService(app, orderGenerator);
      await ordersFactory.processOrder();

      // Verify discount user was marked as redeemed
      const discountUser = await prisma.discountUser.findFirst({
        where: {
          discountId: discount.id,
          userId: user.id,
        },
      });

      expect(discountUser?.discountRedeemedAt).toBeDefined();
    });
  });
});

