import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { buildTestContext } from '../../setup/test-context';
import { createTestDiscount, createTestBusinessProfile, createTestUser, createTestSetup } from '../../utils/fixtures';
import { mergedResolvers, mergedTypeDefs } from '../../../src/modules';
import mercurius from 'mercurius';
import type { FastifyInstance } from 'fastify';

// Mock the Shopify API adapter to avoid import errors
vi.mock('@shopify/shopify-api/adapters/node', () => ({}));
vi.mock('@shopify/shopify-api', () => ({
  shopifyApi: vi.fn(() => ({})),
  LATEST_API_VERSION: '2024-01',
  Session: class {},
}));

// Skip GraphQL tests if source code has compilation errors
const canRunGraphQLTests = !process.env.SKIP_GRAPHQL_TESTS;

describe.skipIf(!canRunGraphQLTests)('Discount GraphQL Resolvers', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let context: Awaited<ReturnType<typeof buildTestContext>>;

  beforeEach(async () => {
    prisma = getTestPrisma();
    app = await buildTestApp({ prisma });
    
    try {
      // Register GraphQL
      await app.register(mercurius, {
        schema: mergedTypeDefs,
        resolvers: mergedResolvers,
        context: async () => {
          return await buildTestContext({ fastify: app });
        },
      });

      context = await buildTestContext({ fastify: app });
      await cleanupDatabase(prisma);
    } catch (error) {
      // If GraphQL setup fails, skip these tests
      console.warn('GraphQL setup failed, skipping tests:', error);
      throw error;
    }
  });

  afterEach(async () => {
    await cleanupDatabase(prisma);
    await closeTestApp(app);
  });

  afterEach(async () => {
    await disconnectTestPrisma();
  });

  describe('Query.discount', () => {
    it('should return a discount by id', async () => {
      const discount = await createTestDiscount(prisma);

      const query = `
        query {
          discount(id: "${discount.id}") {
            id
            uuid
            amountCents
            discountType
            expiresAt
            availableAt
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discount).toBeDefined();
      expect(response.data.discount.id).toBe(discount.id);
      expect(response.data.discount.amountCents).toBe(discount.amountCents);
    });

    it('should return error when discount not found', async () => {
      const query = `
        query {
          discount(id: "non-existent-id") {
            id
            amountCents
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.errors).toBeDefined();
      expect(response.errors?.[0]?.message).toContain('not found');
    });
  });

  describe('Query.discountByUuid', () => {
    it('should return a discount by uuid', async () => {
      const discount = await createTestDiscount(prisma, { uuid: 'Discount_test-uuid-123' });

      const query = `
        query {
          discountByUuid(uuid: "Discount_test-uuid-123") {
            id
            uuid
            amountCents
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discountByUuid).toBeDefined();
      expect(response.data.discountByUuid.uuid).toBe('Discount_test-uuid-123');
    });
  });

  describe('Query.discounts', () => {
    it('should return all discounts for a business profile', async () => {
      const { businessProfile } = await createTestSetup(prisma);
      const discount1 = await createTestDiscount(prisma, { businessProfileId: businessProfile.id });
      const discount2 = await createTestDiscount(prisma, { businessProfileId: businessProfile.id });

      const query = `
        query {
          discountsByBusinessProfile(businessProfileId: "${businessProfile.id}") {
            id
            uuid
            amountCents
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discounts).toBeDefined();
      expect(response.data.discounts.length).toBeGreaterThanOrEqual(2);
      expect(response.data.discounts.some((d: any) => d.id === discount1.id)).toBe(true);
      expect(response.data.discounts.some((d: any) => d.id === discount2.id)).toBe(true);
    });

    it('should return empty array when no discounts exist', async () => {
      const { businessProfile } = await createTestSetup(prisma);

      const query = `
        query {
          discountsByBusinessProfile(businessProfileId: "${businessProfile.id}") {
            id
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discounts).toEqual([]);
    });
  });

  describe('Discount field resolvers', () => {
    it('should format dates correctly', async () => {
      const expiresAt = new Date('2024-12-31T23:59:59Z');
      const availableAt = new Date('2024-01-01T00:00:00Z');
      const discount = await createTestDiscount(prisma, {
        expiresAt,
        availableAt,
      });

      const query = `
        query {
          discount(id: "${discount.id}") {
            id
            expiresAt
            availableAt
            available_at
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discount.expiresAt).toBe(expiresAt.toISOString());
      expect(response.data.discount.availableAt).toBe(availableAt.toISOString());
      expect(response.data.discount.available_at).toBe(availableAt.toISOString());
    });

    it('should return discount type', async () => {
      const discount = await createTestDiscount(prisma, {
        discountType: 'PERCENTAGE',
        orderPercentage: 10,
      });

      const query = `
        query {
          discount(id: "${discount.id}") {
            id
            discountType
            orderPercentage
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discount.discountType).toBe('PERCENTAGE');
      expect(response.data.discount.orderPercentage).toBe(10);
    });
  });

  describe('Discount.businessProfile', () => {
    it('should return business profile for a discount', async () => {
      const { businessProfile } = await createTestSetup(prisma);
      const discount = await createTestDiscount(prisma, {
        businessProfileId: businessProfile.id,
      });

      const query = `
        query {
          discount(id: "${discount.id}") {
            id
            businessProfile {
              id
              uuid
              name
            }
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discount.businessProfile).toBeDefined();
      expect(response.data.discount.businessProfile.id).toBe(businessProfile.id);
    });
  });

  describe('Discount.user', () => {
    it('should return user for a discount when assigned', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const discount = await createTestDiscount(prisma, {
        businessProfileId: businessProfile.id,
        userId: user.id,
      });

      const query = `
        query {
          discount(id: "${discount.id}") {
            id
            user {
              id
              email
            }
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discount.user).toBeDefined();
      expect(response.data.discount.user.id).toBe(user.id);
    });

    it('should return null when discount has no user', async () => {
      const discount = await createTestDiscount(prisma, {
        userId: null,
      });

      const query = `
        query {
          discount(id: "${discount.id}") {
            id
            user {
              id
            }
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.discount.user).toBeNull();
    });
  });
});

