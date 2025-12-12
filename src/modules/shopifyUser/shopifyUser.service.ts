import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { QUEUE_NAMES } from '../../config/constants';

export class ShopifyUserService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const shopifyUser = await this.fastify.prisma.shopifyUser.findUnique({
      where: { id },
      include: {
        user: true,
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!shopifyUser) {
      throw new NotFoundError('ShopifyUser', id);
    }

    return shopifyUser;
  }

  async list() {
    return this.fastify.prisma.shopifyUser.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyUser.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.shopifyUser.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyId(shopifyId: string) {
    const shopifyUser = await this.fastify.prisma.shopifyUser.findUnique({
      where: { shopifyId },
      include: {
        user: true,
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!shopifyUser) {
      throw new NotFoundError('ShopifyUser', shopifyId);
    }

    return shopifyUser;
  }

  async getByUuid(uuid: string) {
    const shopifyUser = await this.fastify.prisma.shopifyUser.findUnique({
      where: { uuid },
      include: {
        user: true,
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!shopifyUser) {
      throw new NotFoundError('ShopifyUser', uuid);
    }

    return shopifyUser;
  }

  /**
   * Create in Shopify
   * Mirrors Rails: create_in_shopify
   */
  async createInShopify(email: string, shopifyStore: any) {
    if (!email) return null;

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyStore.businessProfileId },
    });

    if (!businessProfile?.canMakeCustomers) {
      return null;
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const restClient = shopifyStoreService.shopifyClient(shopifyStore);

    let shopifyResponse: any;
    try {
      shopifyResponse = await restClient.post({
        path: 'customers.json',
        body: { customer: { email } },
      });
    } catch (error: any) {
      const failureReason = error.extensions?.errors?.email?.[0];
      if (failureReason === 'is invalid') {
        return null;
      }
      if (failureReason !== 'has already been taken') {
        throw new CriticalError(`Failed to make shopify customer for ${email}`, error.extensions);
      }

      // Try to fetch existing customer
      shopifyResponse = await restClient.get({
        path: 'customers/search.json',
        query: { query: `email:"${email}"` },
      });
    }

    if (!shopifyResponse) return null;

    const shopifyCustomerData = shopifyResponse.body.customer || shopifyResponse.body.customers?.[0];
    if (!shopifyCustomerData) return null;

    // Use UserService.findOrCreateFromShopifyCustomerResponse
    const { UserService } = await import('../user/user.service');
    const userService = new UserService(this.fastify);
    const user = await userService.findOrCreateFromShopifyCustomerResponse(shopifyCustomerData);

    if (!user) {
      this.fastify.log.error({ shopifyCustomerData }, 'Failed creating user for list');
      return null;
    }

    return await this.fastify.prisma.shopifyUser.upsert({
      where: {
        shopifyStoreId_shopifyId: {
          shopifyStoreId: shopifyStore.id,
          shopifyId: String(shopifyCustomerData.id),
        },
      },
      create: {
        userId: user.id,
        shopifyStoreId: shopifyStore.id,
        shopifyId: String(shopifyCustomerData.id),
      },
      update: {
        userId: user.id,
      },
    });
  }

  /**
   * Get from API
   * Mirrors Rails: get_from_api
   */
  async getFromApi(id: string, shopifyStore: any) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const restClient = shopifyStoreService.shopifyClient(shopifyStore);

    return restClient.get({
      path: `customers/${id}.json`,
    });
  }

  /**
   * Get from Shopify API (GraphQL)
   * Mirrors Rails: get_from_shopify_api
   */
  async getFromShopifyApi(shopifyUser: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyUser.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyUser.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const shopifyGid = this.shopifyGid(shopifyUser);
    return graphqlClient.customers.getCustomerByGid(shopifyGid);
  }

  /**
   * Shopify GID
   * Mirrors Rails: shopify_gid
   */
  shopifyGid(shopifyUser: any): string {
    return `gid://shopify/Customer/${shopifyUser.shopifyId}`;
  }

  /**
   * Get discounts
   * Mirrors Rails: discounts
   */
  async discounts(shopifyUser: any) {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyUser.shopifyStore?.businessProfileId },
    });

    if (!businessProfile) return [];

    return this.fastify.prisma.discount.findMany({
      where: {
        businessProfileId: businessProfile.id,
        discountUsers: {
          some: {
            userId: shopifyUser.userId,
          },
        },
      },
    });
  }

  /**
   * Get Klaviyo ID
   * Mirrors Rails: get_klaviyo_id
   */
  async getKlaviyoId(shopifyUser: any): Promise<string | null> {
    if (shopifyUser.integrationIds?.klaviyoId) {
      return shopifyUser.integrationIds.klaviyoId;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyUser.shopifyStore?.businessProfileId },
    });

    if (!businessProfile?.klaviyoApiKey) {
      return null;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: shopifyUser.userId },
    });

    if (!user?.email) {
      return null;
    }

    // Queue a background sync to fetch Klaviyo ID
    await this.fastify.queues[QUEUE_NAMES.MARKETING_SYNC_KLAVIYO].add(
      'sync-klaviyo-id',
      {
        businessProfileId: businessProfile.id,
        shopifyUserId: shopifyUser.id,
        userId: shopifyUser.userId,
        email: user.email,
      },
      { removeOnComplete: true, attempts: 3 }
    );

    this.fastify.log.info({ shopifyUserId: shopifyUser.id }, 'Queued Klaviyo ID sync');
    return null;
  }

  /**
   * Get Omnisend ID
   * Mirrors Rails: get_omnisend_id
   */
  async getOmnisendId(shopifyUser: any): Promise<string | null> {
    if (shopifyUser.integrationIds?.omnisendId) {
      return shopifyUser.integrationIds.omnisendId;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyUser.shopifyStore?.businessProfileId },
    });

    if (!businessProfile?.omnisendApiKey) {
      return null;
    }

    const user = await this.fastify.prisma.user.findUnique({
      where: { id: shopifyUser.userId },
    });

    if (!user?.email) {
      return null;
    }

    // Queue a background sync to fetch Omnisend ID
    await this.fastify.queues[QUEUE_NAMES.MARKETING_SYNC_OMNISEND].add(
      'sync-omnisend-id',
      {
        businessProfileId: businessProfile.id,
        shopifyUserId: shopifyUser.id,
        userId: shopifyUser.userId,
        email: user.email,
      },
      { removeOnComplete: true, attempts: 3 }
    );

    this.fastify.log.info({ shopifyUserId: shopifyUser.id }, 'Queued Omnisend ID sync');
    return null;
  }

  /**
   * Sync to Klaviyo
   * Mirrors Rails: sync_to_klaviyo
   */
  async syncToKlaviyo(shopifyUser: any) {
    await this.fastify.queues[QUEUE_NAMES.MARKETING_SYNC_USER_TO_PLATFORMS].add(
      'sync-user-to-klaviyo',
      {
        businessProfileId: shopifyUser.shopifyStore?.businessProfileId,
        userId: shopifyUser.userId,
        shopifyUserId: shopifyUser.id,
        platforms: ['klaviyo'],
      },
      { removeOnComplete: true, attempts: 3 }
    );

    this.fastify.log.info(
      {
        shopifyUserId: shopifyUser.id,
        businessProfileId: shopifyUser.shopifyStore?.businessProfileId,
        userId: shopifyUser.userId,
      },
      'Queued sync to Klaviyo'
    );
  }

  /**
   * VIP active
   * Mirrors Rails: vip_active
   */
  vipActive(shopifyUser: any): boolean {
    if (!shopifyUser.vipExpiresAt) return false;
    return new Date(shopifyUser.vipExpiresAt) > new Date();
  }

  /**
   * Is still a subscription user?
   * Mirrors Rails: is_still_a_subscription_user?
   */
  async isStillASubscriptionUser(shopifyUser: any): Promise<boolean> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const now = new Date();

    const order = await this.fastify.prisma.order.findFirst({
      where: {
        userId: shopifyUser.userId,
        orderPlacedAt: {
          gte: thirtyDaysAgo,
          lte: now,
        },
        firstSubscriptionWasPurchased: true,
      },
    });

    return !!order;
  }

  /**
   * Still has second subscription?
   * Mirrors Rails: still_has_second_subscription?
   */
  async stillHasSecondSubscription(shopifyUser: any): Promise<boolean> {
    const thirtyOneDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    const now = new Date();

    const order = await this.fastify.prisma.order.findFirst({
      where: {
        userId: shopifyUser.userId,
        orderPlacedAt: {
          gte: thirtyOneDaysAgo,
          lte: now,
        },
        secondSubscriptionWasPurchased: true,
      },
    });

    return !!order;
  }

  /**
   * Discounts from subscription variant purchase
   * Mirrors Rails: discounts_from_subscription_variant_purchase
   */
  async discountsFromSubscriptionVariantPurchase(shopifyUser: any) {
    const now = new Date();

    return this.fastify.prisma.discount.findMany({
      where: {
        userId: shopifyUser.userId,
        isFromSubscriptionVariantPurchase: true,
        expiresAt: { gte: now },
        availableAt: { lte: now },
        expired: false,
        deletedInExternalPlatform: false,
      },
    });
  }

  /**
   * Subscription free shipping discount
   * Mirrors Rails: subscription_free_shipping_discount
   */
  async subscriptionFreeShippingDiscount(shopifyUser: any) {
    const discounts = await this.discountsFromSubscriptionVariantPurchase(shopifyUser);
    const freeShippingDiscounts = discounts.filter(
      (d) => d.discountType === 'FREE_SHIPPING'
    );
    if (freeShippingDiscounts.length === 0) return null;

    // Sort by expiration date ascending
    freeShippingDiscounts.sort((a, b) => {
      const aDate = a.expiresAt ? new Date(a.expiresAt).getTime() : 0;
      const bDate = b.expiresAt ? new Date(b.expiresAt).getTime() : 0;
      return aDate - bDate;
    });

    return freeShippingDiscounts[0];
  }

  /**
   * Subscription percent off discount
   * Mirrors Rails: subscription_percent_off_discount
   */
  async subscriptionPercentOffDiscount(shopifyUser: any) {
    const discounts = await this.discountsFromSubscriptionVariantPurchase(shopifyUser);
    const percentDiscounts = discounts.filter((d) => d.discountType === 'PERCENTAGE');
    if (percentDiscounts.length === 0) return null;

    // Sort by expiration date ascending
    percentDiscounts.sort((a, b) => {
      const aDate = a.expiresAt ? new Date(a.expiresAt).getTime() : 0;
      const bDate = b.expiresAt ? new Date(b.expiresAt).getTime() : 0;
      return aDate - bDate;
    });

    return percentDiscounts[0];
  }

  /**
   * Shopify GID
   * Mirrors Rails: shopify_gid
   * Returns the GraphQL GID for the Shopify customer
   */
  shopifyGid(shopifyUser: any): string {
    return `gid://shopify/Customer/${shopifyUser.shopifyId}`;
  }

  /**
   * VIP Active
   * Mirrors Rails: vip_active
   * Returns true if VIP expiration date is in the future
   */
  vipActive(shopifyUser: any): boolean {
    if (!shopifyUser.vipExpiresAt) {
      return false;
    }
    return new Date(shopifyUser.vipExpiresAt) > new Date();
  }
}
