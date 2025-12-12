import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * Generate a test ID
 */
export function generateTestId(prefix: string = 'test'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(7)}`;
}

/**
 * Create a test user
 */
export async function createTestUser(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const uuid = overrides.uuid || `User_${randomUUID()}`;
  
  return prisma.user.create({
    data: {
      uuid,
      email: overrides.email || `test-${generateTestId()}@example.com`,
      ...overrides,
    },
  });
}

/**
 * Create a test business profile
 */
export async function createTestBusinessProfile(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const userId = overrides.userId || (await createTestUser(prisma)).id;
  const uuid = overrides.uuid || `BusinessProfile_${randomUUID()}`;
  const testId = generateTestId();
  const username = overrides.username || `test-business-${testId}`;
  const formattedUsername = overrides.formattedUsername || `@test-business-${testId}`;

  return prisma.businessProfile.create({
    data: {
      uuid,
      userId,
      username,
      formattedUsername,
      email: overrides.email || `business-${testId}@example.com`,
      website: overrides.website || `https://test-business-${testId}.com`,
      shopifyDomain: overrides.shopifyDomain || `test-store-${testId}.myshopify.com`,
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify store
 */
export async function createTestShopifyStore(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const businessProfileId =
    overrides.businessProfileId || (await createTestBusinessProfile(prisma)).id;
  const testId = generateTestId();
  const shopifyDomain = overrides.shopifyDomain || `test-store-${testId}.myshopify.com`;
  const uuid = overrides.uuid || `ShopifyStore_${randomUUID()}`;

  return prisma.shopifyStore.create({
    data: {
      businessProfileId,
      uuid,
      shopifyDomain,
      accessToken: overrides.accessToken || `test-access-token-${testId}`,
      ...overrides,
    },
  });
}

/**
 * Create a test discount
 */
export async function createTestDiscount(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const businessProfileId =
    overrides.businessProfileId || (await createTestBusinessProfile(prisma)).id;
  const userId = overrides.userId || (await createTestUser(prisma)).id;
  const uuid = overrides.uuid || `Discount_${randomUUID()}`;

  return prisma.discount.create({
    data: {
      uuid,
      businessProfileId,
      userId,
      discountType: overrides.discountType || 'FIXED_AMOUNT',
      amountCents: overrides.amountCents || 1000,
      expiresAt: overrides.expiresAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      availableAt: overrides.availableAt || new Date(),
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify discount
 */
export async function createTestShopifyDiscount(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const shopifyStoreId =
    overrides.shopifyStoreId || (await createTestShopifyStore(prisma)).id;

  return prisma.shopifyDiscount.create({
    data: {
      shopifyStoreId,
      discountCode: overrides.discountCode || `TEST${generateTestId().toUpperCase()}`,
      shopifyDiscountCodeId: overrides.shopifyDiscountCodeId || generateTestId('shopify-code'),
      amountCents: overrides.amountCents || 1000,
      discountType: overrides.discountType || 0,
      ...overrides,
    },
  });
}

/**
 * Create a test order
 */
export async function createTestOrder(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const businessProfileId =
    overrides.businessProfileId || (await createTestBusinessProfile(prisma)).id;
  const userId = overrides.userId || (await createTestUser(prisma)).id;
  const uuid = overrides.uuid || `Order_${randomUUID()}`;

  return prisma.order.create({
    data: {
      uuid,
      businessProfileId,
      userId,
      shopifyOrderId: overrides.shopifyOrderId || null,
      totalCents: overrides.totalCents || 10000, // $100.00
      subtotalCents: overrides.subtotalCents || 9000, // $90.00
      taxCents: overrides.taxCents || 1000, // $10.00
      discountCents: overrides.discountCents || 0,
      freeReturnIncluded: overrides.freeReturnIncluded !== undefined ? overrides.freeReturnIncluded : false,
      orderPlacedAt: overrides.orderPlacedAt || new Date(), // Required field
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify user
 */
export async function createTestShopifyUser(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const userId = overrides.userId || (await createTestUser(prisma)).id;
  const shopifyStoreId = overrides.shopifyStoreId || (await createTestShopifyStore(prisma)).id;
  const shopifyId = overrides.shopifyId || `gid://shopify/Customer/${generateTestId()}`;
  const uuid = overrides.uuid || `ShopifyUser_${randomUUID()}`;

  return prisma.shopifyUser.create({
    data: {
      userId,
      shopifyStoreId,
      shopifyId,
      uuid,
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify product
 */
export async function createTestShopifyProduct(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const shopifyStoreId = overrides.shopifyStoreId || (await createTestShopifyStore(prisma)).id;
  const shopifyId = overrides.shopifyId || `gid://shopify/Product/${generateTestId()}`;

  return prisma.shopifyProduct.create({
    data: {
      shopifyStoreId,
      shopifyId,
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify upsell product
 */
export async function createTestShopifyUpsellProduct(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const shopifyStoreId = overrides.shopifyStoreId || (await createTestShopifyStore(prisma)).id;
  const shopifyProductId = overrides.shopifyProductId || (await createTestShopifyProduct(prisma, { shopifyStoreId })).id;

  return prisma.shopifyUpsellProduct.create({
    data: {
      shopifyStoreId,
      shopifyProductId,
      creditBoostCents: overrides.creditBoostCents || 0,
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify upsell product variant
 */
export async function createTestShopifyUpsellProductVariant(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const shopifyUpsellProductId = overrides.shopifyUpsellProductId || (await createTestShopifyUpsellProduct(prisma)).id;
  const uuid = overrides.uuid || `ShopifyUpsellProductVariant_${randomUUID()}`;

  return prisma.shopifyUpsellProductVariant.create({
    data: {
      shopifyUpsellProductId,
      uuid,
      perks: overrides.perks || [],
      discountType: overrides.discountType || 0,
      discountIssuanceTiming: overrides.discountIssuanceTiming || 0,
      ...overrides,
    },
  });
}

/**
 * Create a test Shopify order
 */
export async function createTestShopifyOrder(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const shopifyStoreId = overrides.shopifyStoreId || (await createTestShopifyStore(prisma)).id;
  const userId = overrides.userId || (await createTestUser(prisma)).id;
  const shopifyId = overrides.shopifyId || `gid://shopify/Order/${generateTestId()}`;

  return prisma.shopifyOrder.create({
    data: {
      shopifyStoreId,
      shopifyId,
      userId,
      email: overrides.email || `test-${generateTestId()}@example.com`,
      subtotalCents: overrides.subtotalCents || 10000,
      totalCents: overrides.totalCents || 11000,
      fulfillmentStatus: overrides.fulfillmentStatus || 'unfulfilled',
      rawData: overrides.rawData || {
        created_at: new Date().toISOString(),
        line_items: [],
        discount_codes: [],
      },
      ...overrides,
    },
  });
}

/**
 * Create a test ViewOnlyUser
 */
export async function createTestViewOnlyUser(
  prisma: PrismaClient,
  overrides: Partial<any> = {}
): Promise<any> {
  const uuid = overrides.uuid || `vou_${randomUUID()}`;

  return prisma.viewOnlyUser.create({
    data: {
      uuid,
      ...overrides,
    },
  });
}

/**
 * Create a complete test setup with user, business profile, and shopify store
 */
export async function createTestSetup(
  prisma: PrismaClient,
  overrides: {
    user?: Partial<any>;
    businessProfile?: Partial<any>;
    shopifyStore?: Partial<any>;
    shopifyStoreOverrides?: Partial<any>;
  } = {}
): Promise<{
  user: any;
  businessProfile: any;
  shopifyStore: any;
}> {
  const user =
    overrides.user ||
    (await createTestUser(prisma, overrides.user || {}));
  const businessProfile =
    overrides.businessProfile ||
    (await createTestBusinessProfile(prisma, { userId: user.id, ...overrides.businessProfile }));
  const shopifyStore =
    overrides.shopifyStore ||
    (await createTestShopifyStore(prisma, {
      businessProfileId: businessProfile.id,
      ...overrides.shopifyStoreOverrides,
    }));

  return {
    user,
    businessProfile,
    shopifyStore,
  };
}
