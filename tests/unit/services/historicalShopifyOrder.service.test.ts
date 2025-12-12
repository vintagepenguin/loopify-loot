import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { HistoricalShopifyOrderService } from '../../../src/modules/historicalShopifyOrder/historicalShopifyOrder.service';
import { createTestShopifyStore, createTestSetup } from '../../utils/fixtures';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));

describe('HistoricalShopifyOrderService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let service: HistoricalShopifyOrderService;

  beforeEach(async () => {
    try {
      prisma = getTestPrisma();
      app = await buildTestApp({ prisma });
      service = new HistoricalShopifyOrderService(app);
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

  describe('createFromJson', () => {
    it('should create a new historical order from JSON', async () => {
      const { shopifyStore } = await createTestSetup(prisma);

      const orderJson = {
        id: '12345',
        customer: {
          id: '67890',
        },
        total_price: '100.50',
        financial_status: 'paid',
        created_at: '2024-01-01T00:00:00Z',
      };

      const result = await service.createFromJson(shopifyStore.id, orderJson);

      expect(result).toBeDefined();
      expect(result.shopifyId).toBe('12345');
      expect(result.shopifyStoreId).toBe(shopifyStore.id);
      expect(result.shopifyCustomerId).toBe('67890');
      expect(result.totalCents).toBe(10050); // $100.50 * 100
      expect(result.financialStatus).toBe('paid');
      expect(result.orderPlacedAt).toBeInstanceOf(Date);
    });

    it('should update existing historical order from JSON', async () => {
      const { shopifyStore } = await createTestSetup(prisma);

      // Create existing order
      const existing = await prisma.historicalShopifyOrder.create({
        data: {
          shopifyId: '12345',
          shopifyStoreId: shopifyStore.id,
          totalCents: 5000,
          financialStatus: 'pending',
        },
      });

      const orderJson = {
        id: '12345',
        customer: {
          id: '67890',
        },
        total_price: '200.75',
        financial_status: 'paid',
        created_at: '2024-01-02T00:00:00Z',
      };

      const result = await service.createFromJson(shopifyStore.id, orderJson);

      expect(result.id).toBe(existing.id);
      expect(result.totalCents).toBe(20075); // Updated value
      expect(result.financialStatus).toBe('paid'); // Updated status
    });

    it('should handle missing customer gracefully', async () => {
      const { shopifyStore } = await createTestSetup(prisma);

      const orderJson = {
        id: '12345',
        total_price: '100.50',
        financial_status: 'paid',
        created_at: '2024-01-01T00:00:00Z',
      };

      const result = await service.createFromJson(shopifyStore.id, orderJson);

      expect(result).toBeDefined();
      expect(result.shopifyCustomerId).toBeNull();
    });

    it('should handle missing total_price gracefully', async () => {
      const { shopifyStore } = await createTestSetup(prisma);

      const orderJson = {
        id: '12345',
        financial_status: 'paid',
        created_at: '2024-01-01T00:00:00Z',
      };

      const result = await service.createFromJson(shopifyStore.id, orderJson);

      expect(result).toBeDefined();
      expect(result.totalCents).toBeNull();
    });

    it('should convert price string to cents correctly', async () => {
      const { shopifyStore } = await createTestSetup(prisma);

      const orderJson = {
        id: '12345',
        total_price: '99.99',
        financial_status: 'paid',
        created_at: '2024-01-01T00:00:00Z',
      };

      const result = await service.createFromJson(shopifyStore.id, orderJson);

      expect(result.totalCents).toBe(9999); // $99.99 * 100
    });

    it('should handle missing created_at gracefully', async () => {
      const { shopifyStore } = await createTestSetup(prisma);

      const orderJson = {
        id: '12345',
        total_price: '100.50',
        financial_status: 'paid',
      };

      const result = await service.createFromJson(shopifyStore.id, orderJson);

      expect(result).toBeDefined();
      expect(result.orderPlacedAt).toBeNull();
    });
  });
});

