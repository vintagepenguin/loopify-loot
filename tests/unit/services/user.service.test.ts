import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getTestPrisma, cleanupDatabase, disconnectTestPrisma } from '../../setup/test-db';
import { buildTestApp, closeTestApp } from '../../setup/test-app';
import { UserService } from '../../../src/modules/user/user.service';
import { NotFoundError, ValidationError } from '../../../src/utils/errors';
import { createTestUser, createTestBusinessProfile, createTestSetup } from '../../utils/fixtures';
import type { FastifyInstance } from 'fastify';

describe('UserService', () => {
  let prisma: ReturnType<typeof getTestPrisma>;
  let app: FastifyInstance;
  let userService: UserService;

  beforeEach(async () => {
    try {
      prisma = getTestPrisma();
      app = await buildTestApp({ prisma });
      userService = new UserService(app);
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

  describe('getById', () => {
    it('should return a user when found', async () => {
      const user = await createTestUser(prisma);

      const result = await userService.getById(user.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(user.id);
      expect(result.email).toBe(user.email);
    });

    it('should throw NotFoundError when user does not exist', async () => {
      const nonExistentId = 'non-existent-id';

      await expect(userService.getById(nonExistentId)).rejects.toThrow(NotFoundError);
      await expect(userService.getById(nonExistentId)).rejects.toThrow('User with identifier non-existent-id not found');
    });
  });

  describe('getByEmail', () => {
    it('should return a user when found by email', async () => {
      const user = await createTestUser(prisma, { email: 'test@example.com' });

      const result = await userService.getByEmail('test@example.com');

      expect(result).toBeDefined();
      expect(result.id).toBe(user.id);
      expect(result.email).toBe('test@example.com');
    });

    it('should throw NotFoundError when user does not exist', async () => {
      await expect(userService.getByEmail('nonexistent@example.com')).rejects.toThrow(NotFoundError);
    });
  });

  describe('getByUuid', () => {
    it('should return a user when found by uuid', async () => {
      const user = await createTestUser(prisma, { uuid: 'User_test-uuid-123' });

      const result = await userService.getByUuid('User_test-uuid-123');

      expect(result).toBeDefined();
      expect(result.uuid).toBe('User_test-uuid-123');
    });

    it('should throw NotFoundError when user does not exist', async () => {
      await expect(userService.getByUuid('User_nonexistent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('should return all users ordered by createdAt desc', async () => {
      const user1 = await createTestUser(prisma, { email: 'user1@example.com' });
      const user2 = await createTestUser(prisma, { email: 'user2@example.com' });

      const result = await userService.list();

      expect(result.length).toBeGreaterThanOrEqual(2);
      // Most recent should be first
      const user2Index = result.findIndex((u) => u.id === user2.id);
      const user1Index = result.findIndex((u) => u.id === user1.id);
      expect(user2Index).toBeLessThan(user1Index);
    });
  });

  describe('validateAndNormalize', () => {
    it('should lowercase and trim email', async () => {
      const updates = await userService.validateAndNormalize({
        email: '  TEST@EXAMPLE.COM  ',
      });

      expect(updates.email).toBe('test@example.com');
    });

    it('should handle null email', async () => {
      const updates = await userService.validateAndNormalize({
        email: null,
      });

      expect(updates.email).toBeUndefined();
    });
  });

  describe('validatePresenceEmailOrNumber', () => {
    it('should not throw when email is provided', () => {
      expect(() => {
        userService.validatePresenceEmailOrNumber({ email: 'test@example.com' });
      }).not.toThrow();
    });

    it('should not throw when mobilePhoneNumber is provided', () => {
      expect(() => {
        userService.validatePresenceEmailOrNumber({ mobilePhoneNumber: '+1234567890' });
      }).not.toThrow();
    });

    it('should throw ValidationError when neither email nor mobilePhoneNumber is provided', () => {
      expect(() => {
        userService.validatePresenceEmailOrNumber({});
      }).toThrow(ValidationError);
      expect(() => {
        userService.validatePresenceEmailOrNumber({});
      }).toThrow("One is required. Both can't be blank.");
    });
  });

  describe('findOrCreateFromShopifyCustomerResponse', () => {
    it('should create a new user from Shopify customer response with email', async () => {
      const customerJson = {
        email: 'shopify@example.com',
        first_name: 'John',
        phone: '+1234567890',
      };

      const result = await userService.findOrCreateFromShopifyCustomerResponse(customerJson);

      expect(result).toBeDefined();
      expect(result.email).toBe('shopify@example.com');
      expect(result.displayName).toBe('John');
      expect(result.mobilePhoneNumber).toBe('+1234567890');
      expect(result.oauthProvider).toBe('shopify');
    });

    it('should find existing user by email', async () => {
      const existingUser = await createTestUser(prisma, { email: 'existing@example.com' });

      const customerJson = {
        email: 'existing@example.com',
        first_name: 'Updated Name',
      };

      const result = await userService.findOrCreateFromShopifyCustomerResponse(customerJson);

      expect(result.id).toBe(existingUser.id);
      expect(result.email).toBe('existing@example.com');
    });

    it('should find existing user by phone if email not found', async () => {
      const existingUser = await createTestUser(prisma, {
        email: null,
        mobilePhoneNumber: '+1234567890',
      });

      const customerJson = {
        phone: '+1234567890',
        first_name: 'Phone User',
      };

      const result = await userService.findOrCreateFromShopifyCustomerResponse(customerJson);

      expect(result.id).toBe(existingUser.id);
    });

    it('should return null when neither email nor phone is provided', async () => {
      const customerJson = {
        first_name: 'John',
      };

      const result = await userService.findOrCreateFromShopifyCustomerResponse(customerJson);

      expect(result).toBeNull();
    });

    it('should update user if found and new data provided', async () => {
      const existingUser = await createTestUser(prisma, {
        email: 'existing@example.com',
        mobilePhoneNumber: null,
      });

      const customerJson = {
        email: 'existing@example.com',
        phone: '+1234567890',
        first_name: 'Updated Name',
      };

      const result = await userService.findOrCreateFromShopifyCustomerResponse(customerJson);

      expect(result.id).toBe(existingUser.id);
      expect(result.mobilePhoneNumber).toBe('+1234567890');
    });
  });

  describe('acceptTerms', () => {
    it('should update tosAcceptedAt timestamp', async () => {
      const user = await createTestUser(prisma);

      const result = await userService.acceptTerms(user.id);

      expect(result.tosAcceptedAt).toBeDefined();
      expect(result.tosAcceptedAt).toBeInstanceOf(Date);
    });
  });

  describe('anonymousId', () => {
    it('should return existing ViewOnlyUser uuid if exists', async () => {
      const user = await createTestUser(prisma);
      const viewOnlyUser = await prisma.viewOnlyUser.create({
        data: {
          userId: user.id,
          uuid: 'vou_existing-uuid',
        },
      });

      const result = await userService.anonymousId(user.id);

      expect(result).toBe('vou_existing-uuid');
    });

    it('should create new ViewOnlyUser if none exists', async () => {
      const user = await createTestUser(prisma);

      const result = await userService.anonymousId(user.id);

      expect(result).toBeDefined();
      expect(result).toMatch(/^vou_/);
      const viewOnlyUser = await prisma.viewOnlyUser.findFirst({
        where: { userId: user.id },
      });
      expect(viewOnlyUser).toBeDefined();
      expect(viewOnlyUser?.uuid).toBe(result);
    });
  });

  describe('oneTimePurchasers', () => {
    it('should return users with exactly one order', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      const order1 = await prisma.order.create({
        data: {
          uuid: `Order_${Date.now()}`,
          businessProfileId: businessProfile.id,
          userId: user.id,
          totalCents: 10000,
        },
      });

      const result = await userService.oneTimePurchasers(businessProfile.id);

      expect(result.length).toBeGreaterThanOrEqual(1);
      expect(result.some((u) => u.id === user.id)).toBe(true);
    });

    it('should not return users with multiple orders', async () => {
      const { user, businessProfile } = await createTestSetup(prisma);
      await prisma.order.createMany({
        data: [
          {
            uuid: `Order_${Date.now()}_1`,
            businessProfileId: businessProfile.id,
            userId: user.id,
            totalCents: 10000,
          },
          {
            uuid: `Order_${Date.now()}_2`,
            businessProfileId: businessProfile.id,
            userId: user.id,
            totalCents: 20000,
          },
        ],
      });

      const result = await userService.oneTimePurchasers(businessProfile.id);

      expect(result.some((u) => u.id === user.id)).toBe(false);
    });
  });
});

