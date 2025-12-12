import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { buildTestContext } from '../../setup/test-context';
import { createTestUser, createTestBusinessProfile, createTestDiscount, createTestOrder, createTestSetup, createTestViewOnlyUser } from '../../utils/fixtures';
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

describe.skipIf(!canRunGraphQLTests)('User GraphQL Resolvers', () => {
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

  describe('Query.user', () => {
    it('should return a user by id', async () => {
      const user = await createTestUser(prisma);

      const query = `
        query {
          user(id: "${user.id}") {
            id
            uuid
            email
            displayName
          }
        }
      `;

      const response = await app.graphql(query);

      // Check for GraphQL errors first
      if (response.errors) {
        console.error('GraphQL errors:', response.errors);
      }
      
      expect(response.errors).toBeUndefined();
      expect(response.data).toBeDefined();
      expect(response.data.user).toBeDefined();
      expect(response.data.user.id).toBe(user.id);
      expect(response.data.user.email).toBe(user.email);
    });

    it('should return error when user not found', async () => {
      const query = `
        query {
          user(id: "non-existent-id") {
            id
            email
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.errors).toBeDefined();
      expect(response.errors?.[0]?.message).toContain('not found');
    });
  });

  describe('Query.userByEmail', () => {
    it('should return a user by email', async () => {
      const user = await createTestUser(prisma, { email: 'test@example.com' });

      const query = `
        query {
          userByEmail(email: "test@example.com") {
            id
            email
            displayName
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.userByEmail).toBeDefined();
      expect(response.data.userByEmail.id).toBe(user.id);
      expect(response.data.userByEmail.email).toBe('test@example.com');
    });
  });

  describe('Query.userByUuid', () => {
    it('should return a user by uuid', async () => {
      const user = await createTestUser(prisma, { uuid: 'User_test-uuid-123' });

      const query = `
        query {
          userByUuid(uuid: "User_test-uuid-123") {
            id
            uuid
            email
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.userByUuid).toBeDefined();
      expect(response.data.userByUuid.uuid).toBe('User_test-uuid-123');
    });
  });

  describe('Mutation.acceptTerms', () => {
    it('should update tosAcceptedAt timestamp', async () => {
      const user = await createTestUser(prisma);

      const mutation = `
        mutation {
          acceptTerms(userId: "${user.id}") {
            id
            tosAcceptedAt
          }
        }
      `;

      const response = await app.graphql(mutation);

      expect(response.data).toBeDefined();
      expect(response.data.acceptTerms).toBeDefined();
      expect(response.data.acceptTerms.tosAcceptedAt).toBeDefined();
      expect(response.data.acceptTerms.tosAcceptedAt).not.toBeNull();
    });
  });

  describe('User.businessProfiles', () => {
    it('should return business profiles for a user', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);

      const query = `
        query {
          user(id: "${user.id}") {
            id
            businessProfiles {
              id
              uuid
              name
            }
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.user.businessProfiles).toBeDefined();
      expect(response.data.user.businessProfiles.length).toBeGreaterThanOrEqual(1);
      expect(response.data.user.businessProfiles.some((bp: any) => bp.id === businessProfile.id)).toBe(true);
    });
  });

  describe('User.discounts', () => {
    it('should return discounts for a user', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const discount = await createTestDiscount(prisma, {
        businessProfileId: businessProfile.id,
        userId: user.id,
      });

      const query = `
        query {
          user(id: "${user.id}") {
            id
            discounts {
              id
              uuid
              amountCents
            }
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.user.discounts).toBeDefined();
      expect(response.data.user.discounts.length).toBeGreaterThanOrEqual(1);
      expect(response.data.user.discounts.some((d: any) => d.id === discount.id)).toBe(true);
    });
  });

  describe('User.orders', () => {
    it('should return orders for a user', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const order = await createTestOrder(prisma, {
        businessProfileId: businessProfile.id,
        userId: user.id,
      });

      const query = `
        query {
          user(id: "${user.id}") {
            id
            orders {
              id
              uuid
              totalCents
            }
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.user.orders).toBeDefined();
      expect(response.data.user.orders.length).toBeGreaterThanOrEqual(1);
      expect(response.data.user.orders.some((o: any) => o.id === order.id)).toBe(true);
    });
  });

  describe('User.anonymousId', () => {
    it('should return anonymousId (ViewOnlyUser uuid)', async () => {
      const user = await createTestUser(prisma);
      // Create ViewOnlyUser for this user
      const viewOnlyUser = await createTestViewOnlyUser(prisma, {
        userId: user.id,
        uuid: `vou_${Date.now()}`,
      });

      const query = `
        query {
          user(id: "${user.id}") {
            id
            anonymousId
          }
        }
      `;

      const response = await app.graphql(query);

      expect(response.data).toBeDefined();
      expect(response.data.user).toBeDefined();
      expect(response.data.user.anonymousId).toBeDefined();
      expect(response.data.user.anonymousId).toMatch(/^vou_/);
    });
  });
});

