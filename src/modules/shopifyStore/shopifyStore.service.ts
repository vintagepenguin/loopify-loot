import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError } from '../../utils/errors';
import { ShopifyRestClient } from '../../services/shopify/rest.client';
import { ShopifyGraphQLClient } from '../../services/shopify/graphql.client';
import { ShopifySessionClient } from '../../services/shopify/session.client';
import { ShopifyProductService } from '../shopifyProduct/shopifyProduct.service';
import { ShopifyCollectionService } from '../shopifyCollection/shopifyCollection.service';
import { ShopifyOrderService } from '../shopifyOrder/shopifyOrder.service';
import { ShopifyUserService } from '../shopifyUser/shopifyUser.service';
import { UserService } from '../user/user.service';
import { ShopifyWebhookService } from '../shopifyWebhook/shopifyWebhook.service';

export class ShopifyStoreService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', id);
    }

    return shopifyStore;
  }

  async list() {
    return this.fastify.prisma.shopifyStore.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { uuid },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', uuid);
    }

    return shopifyStore;
  }

  async getByShopifyDomain(shopifyDomain: string) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { shopifyDomain },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyDomain);
    }

    return shopifyStore;
  }

  async getByBusinessProfileId(businessProfileId: string) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', businessProfileId);
    }

    return shopifyStore;
  }

  /**
   * Get REST API client with rate limiting
   * Mirrors Rails: shopify_client
   */
  shopifyClient(shopifyStore: any) {
    if (!shopifyStore.accessToken) {
      throw new CriticalError('Store does not have an access token, please auth first');
    }
    if (shopifyStore.businessProfile?.installedApp === false) {
      throw new CriticalError('This business does not have the Staq App installed');
    }

    return new ShopifyRestClient(shopifyStore.shopifyDomain, shopifyStore.accessToken);
  }

  /**
   * Get GraphQL API client
   * Mirrors Rails: graphql_client
   */
  graphqlClient(shopifyStore: any) {
    if (shopifyStore.businessProfile?.installedApp === false) {
      throw new CriticalError('This business does not have the Staq App installed');
    }

    return new ShopifyGraphQLClient({
      shopifyDomain: shopifyStore.shopifyDomain,
      accessToken: shopifyStore.accessToken || '',
      businessProfileId: shopifyStore.businessProfileId || '',
      installedApp: shopifyStore.businessProfile?.installedApp ?? true,
    });
  }

  /**
   * Create Shopify session
   * Mirrors Rails: shopify_session
   */
  shopifySession(shopifyStore: any) {
    if (!shopifyStore.accessToken) {
      throw new CriticalError('Store does not have an access token, please auth first');
    }

    return ShopifySessionClient.createSession({
      shop: shopifyStore.shopifyDomain,
      accessToken: shopifyStore.accessToken,
    });
  }

  /**
   * Set/update access token and immediately sync webhooks
   */
  async updateAccessToken(shopifyStoreId: string, accessToken: string) {
    if (!accessToken) {
      throw new CriticalError('accessToken is required');
    }
    const shopifyStore = await this.getById(shopifyStoreId);
    const updated = await this.fastify.prisma.shopifyStore.update({
      where: { id: shopifyStore.id },
      data: { accessToken },
    });
    try {
      await this.syncWebhooks(updated);
    } catch (error) {
      this.fastify.log.warn({ error, shopifyStoreId }, 'Failed to sync webhooks after access token update');
    }
    return updated;
  }

  /**
   * Get finalized tag or default
   * Mirrors Rails: finalized_tag
   */
  finalizedTag(shopifyStore: any): string {
    return shopifyStore.finalizedTag || 'staqfinalized';
  }

  /**
   * Delegate: upsellCartToggleEnabled
   * Mirrors Rails: delegate :cart_toggle_enabled, to: :shopify_upsell_product, prefix: :upsell
   */
  async upsellCartToggleEnabled(shopifyStore: any): Promise<boolean | null> {
    const upsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyStoreId: shopifyStore.id },
    });
    return upsellProduct?.cartToggleEnabled ?? null;
  }

  /**
   * Delegate: clientTimeZone
   * Mirrors Rails: delegate :client_time_zone, to: :business_profile
   */
  async clientTimeZone(shopifyStore: any): Promise<string | null> {
    if (!shopifyStore.businessProfileId) return null;
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyStore.businessProfileId },
    });
    return businessProfile?.clientTimeZone ?? null;
  }

  /**
   * Before destroy callback
   * Mirrors Rails: send_store_destroy_email
   */
  async sendStoreDestroyEmail(shopifyStore: any) {
    // TODO: Queue email worker
    // const email = shopifyStore.businessProfile?.user?.email || shopifyStore.businessProfile?.email;
    // await this.fastify.queues.email.add('sendStoreDestroyEmail', { email, businessProfileId: shopifyStore.businessProfileId });
    return null;
  }

  /**
   * After create callback
   * Mirrors Rails: run_history_job
   */
  async runHistoryJob(shopifyStoreId: string) {
    // Queue worker to run in 5 minutes
    // await this.fastify.queues.shopify.add('getHistoricalOrders', { shopifyStoreId, createdAtMin: new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000), createdAtMax: null }, { delay: 5 * 60 * 1000 });
    this.fastify.log.info({ shopifyStoreId }, 'Queueing historical orders job');
  }

  /**
   * Generate discount
   * Mirrors Rails: generate_discount
   */
  async generateDiscount(shopifyStoreId: string, amountCents: number) {
    const shopifyDiscount = await this.fastify.prisma.shopifyDiscount.create({
      data: {
        shopifyStoreId,
        amountCents,
      },
    });

    if (!shopifyDiscount) {
      throw new CriticalError('Discount did not persist');
    }

    return shopifyDiscount;
  }

  /**
   * Sync products from Shopify
   * Mirrors Rails: sync_products
   */
  async syncProducts(shopifyStore: any) {
    if (!shopifyStore.accessToken) return;

    const graphqlClient = this.graphqlClient(shopifyStore);
    const shopifyProductService = new ShopifyProductService(this.fastify);
    let pageInfo: { hasNextPage?: boolean; endCursor?: string } | null = { hasNextPage: true };

    while (pageInfo?.hasNextPage) {
      const response = await graphqlClient.products.getAllProducts(pageInfo);
      const data = response.data?.products;
      pageInfo = data?.pageInfo;

      if (data?.edges) {
        for (const edge of data.edges) {
          const product = edge.node;
          const shopifyProduct =
            await shopifyProductService.createOrUpdateFromGraphqlResponse(product, shopifyStore);
          await shopifyProductService.checkOnlineSalesChannels(shopifyProduct);
        }
      }
    }
  }

  /**
   * Create or update collections from IDs
   * Mirrors Rails: create_or_update_collections_from_ids
   */
  async createOrUpdateCollectionsFromIds(shopifyStore: any, collectionIds: string[]) {
    const graphqlClient = this.graphqlClient(shopifyStore);
    const shopifyCollectionService = new ShopifyCollectionService(this.fastify);
    const validIds = collectionIds.filter((id) => id);

    for (const shopifyCollectionId of validIds) {
      const collectionResponse = await graphqlClient.collections.getCollectionByGid(
        `gid://shopify/Collection/${shopifyCollectionId}`
      );
      const collection = collectionResponse.data?.collection;
      if (!collection) continue;
      await shopifyCollectionService.createOrUpdateFromApi(collection, shopifyStore);
    }
  }

  /**
   * Sync orders from Shopify
   * Mirrors Rails: sync_orders
   */
  async syncOrders(
    shopifyStore: any,
    options: {
      syncOrdersMaximumDate?: string;
      persist?: boolean;
      crawl?: boolean;
    } = {}
  ) {
    const { syncOrdersMaximumDate, persist = true, crawl = true } = options;
    const redis = this.fastify.redis;
    const redisKey = `order-sync-list-${shopifyStore.uuid}`;
    const shopifyOrderService = new ShopifyOrderService(this.fastify);
    const shopifyUserService = new ShopifyUserService(this.fastify);
    const userService = new UserService(this.fastify);

    // Loop through the redis list and sync all orders we've already found that need sync
    if (persist) {
      let listLength = await redis.llen(redisKey);
      while (listLength > 0) {
        const orderIds = await redis.rpop(redisKey, 250);
        if (!orderIds || orderIds.length === 0) break;

        const query: any = {
          limit: 250,
          status: 'any',
          ids: Array.isArray(orderIds) ? orderIds.join(',') : orderIds,
        };

        if (shopifyStore.businessProfile?.syncOrdersMinimumDate) {
          query.created_at_min = shopifyStore.businessProfile.syncOrdersMinimumDate;
        }
        if (syncOrdersMaximumDate) {
          query.created_at_max = syncOrdersMaximumDate;
        }

        const restClient = this.shopifyClient(shopifyStore);
        const result = await restClient.get({ path: 'orders.json', query });

        if (result.body.orders) {
          for (const order of result.body.orders) {
            await this.syncOrder(shopifyStore, order, 'sync', shopifyOrderService, shopifyUserService, userService);
          }
        }

        listLength = await redis.llen(redisKey);
      }
    }

    if (!crawl) return;

    // Go through all orders in the DB and add missing ones to a redis list
    let pageInfo = await redis.get(`${redisKey}-next-page`) || '';
    while (pageInfo !== null) {
      const result = pageInfo === ''
        ? await this.getAllOrders(shopifyStore, { created_at_max: syncOrdersMaximumDate })
        : await this.getAllOrders(shopifyStore, { page_info: pageInfo, status: null, created_at_max: syncOrdersMaximumDate });

      const nextPageInfo = result.nextPageInfo?.();
      pageInfo = nextPageInfo || null;

      // Store the next page in case of restart
      if (pageInfo) {
        await redis.setex(`${redisKey}-next-page`, 3 * 24 * 60 * 60, pageInfo);
      }

      const inApi = result.body.orders?.map((o: any) => o.id) || [];
      const existingOrders = await this.fastify.prisma.shopifyOrder.findMany({
        where: {
          shopifyStoreId: shopifyStore.id,
          shopifyId: { in: inApi.map(String) },
        },
        select: { shopifyId: true },
      });
      const inDb = existingOrders.map((o) => parseInt(o.shopifyId));

      // Only attempt to sync orders that are not in the database already
      const ordersToSync = result.body.orders?.filter((order: any) => {
        const notInDb = !inDb.includes(order.id);
        const hasCustomer = order.customer?.id;
        const hasEmailOrPhone = order.customer?.email || order.customer?.phone;
        return notInDb && hasCustomer && hasEmailOrPhone;
      }) || [];

      for (const order of ordersToSync) {
        await redis.lpush(redisKey, order.id);
      }
    }

    // After we go through all orders, recursively start this method over to sync everything in redis
    const remainingLength = await redis.llen(redisKey);
    if (remainingLength > 0) {
      await this.syncOrders(shopifyStore, options);
    }
  }

  /**
   * Sync single order
   * Mirrors Rails: sync_order
   */
  async syncOrder(
    shopifyStore: any,
    order: any,
    creationSource: string,
    shopifyOrderService = new ShopifyOrderService(this.fastify),
    shopifyUserService = new ShopifyUserService(this.fastify),
    userService = new UserService(this.fastify)
  ) {
    const shopifyCustomerId = order.customer?.id;
    if (!shopifyCustomerId) return;

    // Find the ShopifyUser by shopify_customer_id
    const shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
      where: {
        shopifyStoreId: shopifyStore.id,
        shopifyId: String(shopifyCustomerId),
      },
      include: { user: true },
    });

    let orderRecord = null;
    if (shopifyUser) {
      orderRecord = await shopifyOrderService.findOrCreateFromJson(
        shopifyStore,
        order,
        shopifyUser.user,
        creationSource
      );
      await this.fastify.prisma.shopifyUser.update({
        where: { id: shopifyUser.id },
        data: {
          acceptsMarketing: order.customer?.email_marketing_consent?.state === 'subscribed',
        },
      });
    } else {
      // Create a new User and ShopifyUser if user doesn't exist
      try {
        const restClient = this.shopifyClient(shopifyStore);
        const shopifyUserResponse = await restClient.get({
          path: `customers/${shopifyCustomerId}.json`,
        });

        if (!shopifyUserResponse.body.customer) return;

        const customerJson = shopifyUserResponse.body.customer;
        if (!customerJson.email && !customerJson.phone) return;

        const user = await userService.findOrCreateFromShopifyCustomerResponse(customerJson);
        if (!user) return;

        const createdShopifyUser = await this.fastify.prisma.shopifyUser.create({
          data: {
            shopifyId: String(shopifyCustomerId),
            shopifyStoreId: shopifyStore.id,
            userId: user.id,
          },
        });
        orderRecord = await shopifyOrderService.findOrCreateFromJson(shopifyStore, order, user, creationSource);
        await this.fastify.prisma.shopifyUser.update({
          where: { id: createdShopifyUser.id },
          data: {
            acceptsMarketing: customerJson?.email_marketing_consent?.state === 'subscribed',
            firstName: customerJson?.first_name || null,
          },
        });
      } catch (error) {
        // Handle CriticalError
        this.fastify.log.error({ error, shopifyStoreId: shopifyStore.id, order }, 'Error fetching customer from Shopify');
      }
    }

    // Process order through OrdersFactory if we created/found one
    if (orderRecord) {
      const hydratedOrder = await this.fastify.prisma.shopifyOrder.findUnique({
        where: { id: orderRecord.id },
        include: {
          shopifyStore: { include: { businessProfile: true } },
          user: true,
        },
      });
      if (hydratedOrder) {
        await shopifyOrderService.processShopifyOrder(hydratedOrder);
      }
    }
  }

  /**
   * Sync users from Shopify
   * Mirrors Rails: sync_users
   */
  async syncUsers(shopifyStore: any, nextPageInfo?: string) {
    const restClient = this.shopifyClient(shopifyStore);
    const query = nextPageInfo ? { page_info: nextPageInfo } : {};
    const response = await restClient.get({ path: 'customers', query });
    const userService = new UserService(this.fastify);

    if (response.body.customers) {
      for (const customerResponse of response.body.customers) {
        await this.syncUser(shopifyStore, customerResponse, undefined, userService);
      }
    }

    const nextPage = response.nextPageInfo?.();
    if (nextPage) {
      // TODO: Queue worker
      // await this.fastify.queues.shopify.add('syncUsers', { shopifyStoreId: shopifyStore.id, nextPageInfo: nextPage });
    }
  }

  /**
   * Sync single user
   * Mirrors Rails: sync_user
   */
  async syncUser(
    shopifyStore: any,
    customerResponse: any,
    shopifyUserService = new ShopifyUserService(this.fastify),
    userService = new UserService(this.fastify)
  ) {
    const user = await userService.findOrCreateFromShopifyCustomerResponse(customerResponse);
    if (user) {
      let shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
        where: {
          shopifyStoreId: shopifyStore.id,
          shopifyId: String(customerResponse.id),
        },
      });

      if (shopifyUser) {
        if (shopifyUser.userId !== user.id) {
          await this.fastify.prisma.shopifyUser.update({
            where: { id: shopifyUser.id },
            data: { userId: user.id },
          });
        }
      } else {
        shopifyUser = await this.fastify.prisma.shopifyUser.create({
          data: {
            userId: user.id,
            shopifyStoreId: shopifyStore.id,
            shopifyId: String(customerResponse.id),
          },
        });
      }

      if (customerResponse.phone) {
        await this.fastify.prisma.user.update({
          where: { id: user.id },
          data: { mobilePhoneNumber: customerResponse.phone },
        });
      }
      if (customerResponse.email) {
        await this.fastify.prisma.user.update({
          where: { id: user.id },
          data: { email: customerResponse.email.toLowerCase() },
        });
      }

      await this.fastify.prisma.shopifyUser.update({
        where: { id: shopifyUser.id },
        data: {
          firstName: customerResponse.first_name || null,
          acceptsMarketing: customerResponse.email_marketing_consent?.state === 'subscribed',
        },
      });
    }
  }

  /**
   * Update last-seen/install flags based on agent header
   * Mirrors Rails: check_app_agent
   */
  async checkAppAgent(shopifyStore: any, staqAgentHeader: string) {
    if (!staqAgentHeader) return;

    const now = new Date();
    const update: Record<string, Date> = {};
    switch (staqAgentHeader) {
      case 'shopify-deal-block':
        update.productDealBlockLastSeenAt = now;
        break;
      case 'shopify-app-embed':
        update.walletLastSeenAt = now;
        break;
      case 'staqable':
        update.upsellLastSeenAt = now;
        break;
      case 'shopify-app-checkout':
        update.checkoutLastSeenAt = now;
        break;
      default:
        throw new CriticalError(`Invalid staq agent header: ${staqAgentHeader}`);
    }

    await this.fastify.prisma.shopifyStore.update({
      where: { id: shopifyStore.id },
      data: update,
    });

    // BusinessProfile install/activation tracking exists in Rails; not stored in Prisma currently.
  }

  /**
   * Get all products
   * Mirrors Rails: get_all_products
   */
  async getAllProducts(shopifyStore: any, pageInfo?: any, limit = 250) {
    const graphqlClient = this.graphqlClient(shopifyStore);
    return graphqlClient.products.getAllProducts(pageInfo, limit);
  }

  /**
   * Get all orders
   * Mirrors Rails: get_all_orders
   */
  async getAllOrders(
    shopifyStore: any,
    options: {
      page_info?: string;
      limit?: number;
      status?: string;
      created_at_max?: string;
    } = {}
  ) {
    const { page_info, limit = 250, status = 'any', created_at_max } = options;
    const restClient = this.shopifyClient(shopifyStore);

    const query: any = { limit };
    if (page_info) {
      query.page_info = page_info;
    } else if (status) {
      query.status = status;
    }
    if (shopifyStore.businessProfile?.syncOrdersMinimumDate) {
      query.created_at_min = shopifyStore.businessProfile.syncOrdersMinimumDate;
    }
    if (created_at_max) {
      query.created_at_max = created_at_max;
    }

    return restClient.get({ path: 'orders.json', query });
  }

  /**
   * Create recurring application charge
   * Mirrors Rails: create_recurring_application_charge
   */
  async createRecurringApplicationCharge(shopifyStore: any) {
    const restClient = this.shopifyClient(shopifyStore);
    const recurringApplicationCharge = {
      test: process.env.NODE_ENV !== 'production',
      name: 'Staq Usage Plan',
      return_url: `${process.env.FE_MERCHANT_BASE_URL}/settings`,
      price: 0.0,
      capped_amount: 1.0,
      terms: 'Pricing as discussed',
    };

    const response = await restClient.post({
      path: 'recurring_application_charges.json',
      body: { recurring_application_charge: recurringApplicationCharge },
    });

    const shopifyApplicationChargeId = response.body.recurring_application_charge?.id;
    if (shopifyApplicationChargeId) {
      await this.fastify.prisma.shopifyStore.update({
        where: { id: shopifyStore.id },
        data: { shopifyApplicationChargeId: String(shopifyApplicationChargeId) },
      });
    }

    return response.body.recurring_application_charge?.confirmation_url;
  }

  /**
   * Bill application plan
   * Mirrors Rails: bill_application_plan
   */
  async billApplicationPlan(shopifyStore: any, invoice: any) {
    if (!shopifyStore.applicationAccepted) return;
    if (invoice.businessProfileId !== shopifyStore.businessProfileId) return;
    if (!shopifyStore.shopifyApplicationChargeId) return;

    try {
      const restClient = this.shopifyClient(shopifyStore);
      const usageCharge = {
        description: invoice.description || `${invoice.year}_${invoice.month}_invoice`,
        price: invoice.amount / 100, // Convert cents to dollars
        recurring_application_charge_id: parseInt(shopifyStore.shopifyApplicationChargeId),
      };

      const response = await restClient.post({
        path: `recurring_application_charges/${shopifyStore.shopifyApplicationChargeId}/usage_charges.json`,
        body: { usage_charge: usageCharge },
      });

      const shopifyUsageChargeId = response.body.usage_charge?.id;
      // TODO: Create ShopifyUsageCharge record if needed
    } catch (error) {
      this.fastify.log.error({ error, businessProfileId: invoice.businessProfileId }, 'Error billing business');
    }
  }

  /**
   * Start segment sync
   * Mirrors Rails: start_segment_sync
   */
  async startSegmentSync(shopifyStore: any) {
    if (!shopifyStore.accessToken) return;

    const graphqlClient = this.graphqlClient(shopifyStore);
    const response = await graphqlClient.query(`
      mutation {
        bulkOperationRunQuery(
          query: """
            {
              segments {
                edges {
                  cursor
                  node {
                    id
                    name
                    query
                  }
                }
                pageInfo {
                  hasNextPage
                  hasPreviousPage
                }
              }
            }
          """
        ) {
          bulkOperation {
            id
            status
          }
          userErrors {
            field
            message
          }
        }
      }
    `);

    const bulkOperationId = response.data?.bulkOperationRunQuery?.bulkOperation?.id;
    if (bulkOperationId) {
      // Extract ID from GID
      const match = String(bulkOperationId).match(/\/([^/]+)$/);
      const shopifyId = match ? match[1] : bulkOperationId;
      // TODO: Create ShopifyBulkQueryJob record
      // await this.fastify.prisma.shopifyBulkQueryJob.create({...});
    }
  }

  /**
   * Sync segments
   * Mirrors Rails: sync_segments
   */
  async syncSegments(shopifyStore: any, segmentListUrl: string) {
    try {
      const shopifySegmentJsonObjects = await this.parseJsonlFile(segmentListUrl);

      const segmentsToUpsert = shopifySegmentJsonObjects.map((json: any) => {
        const match = String(json.id).match(/\/([^/]+)$/);
        const shopifyId = match ? match[1] : json.id;
        const { randomUUID } = require('crypto');
        return {
          shopifyId,
          name: json.name,
          shopifyStoreId: shopifyStore.id,
          uuid: `ShoSeg_${randomUUID()}`,
        };
      });

      // TODO: Implement bulk upsert for ShopifySegment
      // await this.fastify.prisma.shopifySegment.createMany({ data: segmentsToUpsert, skipDuplicates: true });
    } catch (error) {
      this.fastify.log.error({ error, shopifyStoreId: shopifyStore.id }, 'Error syncing shopify segments');
    }
  }

  /**
   * Get Shopify API order count (cached)
   * Mirrors Rails: shopify_api_order_count
   */
  async shopifyApiOrderCount(shopifyStore: any): Promise<number> {
    const cacheKey = `shopify_api_order_count_${shopifyStore.uuid}`;
    const cached = await this.fastify.redis.get(cacheKey);
    if (cached) {
      return parseInt(cached);
    }

    const restClient = this.shopifyClient(shopifyStore);
    const response = await restClient.get({
      path: `/admin/api/${process.env.SHOPIFY_API_VERSION || '2024-10'}/orders/count.json`,
    });

    const count = response.body.count || 0;
    await this.fastify.redis.setex(cacheKey, 24 * 60 * 60, count.toString());
    return count;
  }

  /**
   * Check app agent
   * Mirrors Rails: check_app_agent
   */
  async checkAppAgent(shopifyStore: any, staqAgentHeader: string) {
    if (!staqAgentHeader) return;

    const cacheKey = `${staqAgentHeader}-last-seen-at-${shopifyStore.uuid}`;
    const cached = await this.fastify.redis.get(cacheKey);
    if (cached) return; // Already updated recently

    let updateField: string | null = null;

    switch (staqAgentHeader) {
      case 'shopify-deal-block':
        updateField = 'productDealBlockLastSeenAt';
        break;
      case 'shopify-app-embed':
        updateField = 'walletLastSeenAt';
        break;
      case 'staqable':
        updateField = 'upsellLastSeenAt';
        break;
      case 'shopify-app-checkout':
        updateField = 'checkoutLastSeenAt';
        break;
      default:
        throw new CriticalError(`Invalid staq agent header: ${staqAgentHeader}`);
    }

    if (updateField) {
      await this.setInstallDate(shopifyStore);
      await this.fastify.prisma.shopifyStore.update({
        where: { id: shopifyStore.id },
        data: { [updateField]: new Date() },
      });
      await this.fastify.redis.setex(cacheKey, 5 * 60, '1');
    }
  }

  /**
   * Get online store sales channel ID
   * Mirrors Rails: online_store_sales_channel_id
   */
  async onlineStoreSalesChannelId(shopifyStore: any): Promise<string | null> {
    const graphqlClient = this.graphqlClient(shopifyStore);
    const response = await graphqlClient.publications.getPublications();
    const salesChannels = response.data?.publications?.edges?.map((e: any) => e.node) || [];

    for (const salesChannel of salesChannels) {
      if (salesChannel.name === 'Online Store') {
        return salesChannel.id;
      }
    }

    return null;
  }

  /**
   * Uninstall app from store
   * Mirrors Rails: uninstall_app_from_store
   */
  async uninstallAppFromStore(shopifyStore: any) {
    // Best-effort cleanup of webhooks
    try {
      const webhookService = new ShopifyWebhookService(this.fastify);
      const webhooks = await this.fastify.prisma.shopifyWebhook.findMany({
        where: { shopifyStoreId: shopifyStore.id },
      });
      for (const wh of webhooks) {
        await webhookService.removeFromShopify(wh);
      }
      await this.fastify.prisma.shopifyWebhook.deleteMany({
        where: { shopifyStoreId: shopifyStore.id },
      });
    } catch (error) {
      this.fastify.log.warn({ error, shopifyStoreId: shopifyStore.id }, 'Failed webhook cleanup on uninstall');
    }

    const restClient = this.shopifyClient(shopifyStore);
    return restClient.delete({
      path: '/admin/api_permissions/current.json',
    });
  }

  /**
   * Get and store currency code
   * Mirrors Rails: get_and_store_currency_code
   */
  async getAndStoreCurrencyCode(shopifyStore: any) {
    const graphqlClient = this.graphqlClient(shopifyStore);
    const response = await graphqlClient.stores.getShopifyStore();
    const currencyCode = response.data?.shop?.currencyCode;

    if (currencyCode) {
      await this.fastify.prisma.shopifyStore.update({
        where: { id: shopifyStore.id },
        data: { currencyCode },
      });
    }
  }

  /**
   * Calculate historical metrics
   * Mirrors Rails: calculate_historical_metrics
   */
  async calculateHistoricalMetrics(shopifyStore: any) {
    const historicalOrders = await this.fastify.prisma.historicalShopifyOrder.findMany({
      where: { shopifyStoreId: shopifyStore.id },
    });

    if (historicalOrders.length === 0) return;

    const totalCents = historicalOrders.reduce((sum, order) => sum + (order.totalCents || 0), 0);
    const aov = totalCents / historicalOrders.length;

    const uniqueCustomerIds = new Set(
      historicalOrders.map((o) => o.shopifyCustomerId).filter(Boolean)
    );
    const purchaseFrequency = historicalOrders.length / uniqueCustomerIds.size;
    const ltv = aov * purchaseFrequency;

    // Format using Money utility (cents to dollars)
    const metrics = {
      aov: `$${(aov / 100).toFixed(2)}`,
      purchase_frequency: purchaseFrequency.toFixed(3),
      ltv: `$${(ltv / 100).toFixed(2)}`,
    };

    await this.fastify.prisma.shopifyStore.update({
      where: { id: shopifyStore.id },
      data: { historicalOrderMetrics: metrics },
    });
  }

  /**
   * Get historical orders (queue worker)
   * Mirrors Rails: get_historical_orders
   */
  async getHistoricalOrders(
    shopifyStoreId: string,
    createdAtMin?: Date,
    createdAtMax?: Date
  ) {
    // TODO: Queue worker
    // await this.fastify.queues.shopify.add('getHistoricalOrders', {
    //   shopifyStoreId,
    //   createdAtMin: createdAtMin || new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000),
    //   createdAtMax: createdAtMax || null,
    // });
    this.fastify.log.info({ shopifyStoreId, createdAtMin, createdAtMax }, 'Queueing historical orders worker');
  }

  /**
   * Ensure webhooks are synced for this store
   * Mirrors Rails: sync_webhooks_for_store
   */
  async syncWebhooks(shopifyStore: any) {
    if (!shopifyStore.accessToken) return;
    const webhookService = new ShopifyWebhookService(this.fastify);
    await webhookService.syncForStore(shopifyStore);
  }

  /**
   * Email historical orders
   * Mirrors Rails: email_historical_orders
   */
  async emailHistoricalOrders(
    shopifyStore: any,
    emails: string[],
    createdAtMin?: Date,
    createdAtMax?: Date
  ) {
    // TODO: Implement CSV generation and email sending
    // const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
    //   where: { id: shopifyStore.businessProfileId },
    // });
    // const historicalOrders = await this.fastify.prisma.historicalShopifyOrder.findMany({
    //   where: {
    //     shopifyStoreId: shopifyStore.id,
    //     orderPlacedAt: {
    //       gte: createdAtMin || new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000),
    //       lte: createdAtMax || new Date(),
    //     },
    //   },
    //   orderBy: { orderPlacedAt: 'desc' },
    // });
    // Generate CSV and send emails
    this.fastify.log.info({ shopifyStoreId: shopifyStore.id, emails }, 'Emailing historical orders');
  }

  /**
   * Get access scopes (cached)
   * Mirrors Rails: access_scopes
   */
  async accessScopes(shopifyStore: any): Promise<string[]> {
    const cacheKey = `${shopifyStore.id}_access_scopes`;
    const cached = await this.fastify.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const restClient = this.shopifyClient(shopifyStore);
    const response = await restClient.get({ path: '/admin/oauth/access_scopes.json' });

    if (response.code !== 200) {
      return [];
    }

    const scopes = (response.body.access_scopes || []).map((s: any) => s.handle);
    await this.fastify.redis.setex(cacheKey, 10 * 60, JSON.stringify(scopes));
    return scopes;
  }

  /**
   * Check if app is enabled on theme
   * Mirrors Rails: app_enabled_on_theme
   */
  async appEnabledOnTheme(shopifyStore: any): Promise<boolean> {
    if (!process.env.SHOPIFY_APP_NAME) return false;
    if (!shopifyStore.accessToken) return false;

    const scopes = await this.accessScopes(shopifyStore);
    if (!scopes.includes('read_themes')) return false;

    // Get the theme id of the "main" theme
    const cacheKey = `${shopifyStore.id}_main_theme`;
    let mainTheme = await this.fastify.redis.get(cacheKey);
    if (!mainTheme) {
      const restClient = this.shopifyClient(shopifyStore);
      const themesResponse = await restClient.get({
        path: `/admin/api/${process.env.SHOPIFY_API_VERSION || '2024-10'}/themes.json`,
      });
      mainTheme = themesResponse.body.themes?.find((t: any) => t.role === 'main');
      if (mainTheme) {
        await this.fastify.redis.setex(cacheKey, 10 * 60, JSON.stringify(mainTheme));
      }
    } else {
      mainTheme = JSON.parse(mainTheme);
    }

    if (!mainTheme) return false;

    // Get the assets for the main theme
    const restClient = this.shopifyClient(shopifyStore);
    const assetsResponse = await restClient.get({
      path: `/admin/api/${process.env.SHOPIFY_API_VERSION || '2024-10'}/themes/${mainTheme.id}/assets.json`,
      query: { asset: { key: 'config/settings_data.json' } },
    });

    if (!assetsResponse.body.asset?.value) return false;

    // Check if our embed block is present and enabled
    try {
      const parsedJson = JSON.parse(assetsResponse.body.asset.value);
      if (!parsedJson?.current?.blocks) return false;

      for (const block of Object.values(parsedJson.current.blocks)) {
        const blockObj = block as any;
        if (blockObj.type?.includes(process.env.SHOPIFY_APP_NAME)) {
          return !blockObj.disabled;
        }
      }
    } catch (error) {
      return false;
    }

    return false;
  }

  /**
   * Get missing order Shopify IDs
   * Mirrors Rails: get_missing_order_shopify_ids
   */
  async getMissingOrderShopifyIds(
    shopifyStore: any,
    limit = 250,
    startDate?: Date
  ): Promise<string[]> {
    const graphqlClient = this.graphqlClient(shopifyStore);
    const sortKey = 'CREATED_AT';
    const reverse = true;
    const startDateIso = startDate?.toISOString() || shopifyStore.businessProfile?.installDate?.toISOString();
    const query = startDateIso ? `created_at:>${startDateIso}` : undefined;

    let hasNextPage = true;
    const apiIds: string[] = [];
    let after: string | undefined = undefined;

    while (hasNextPage) {
      const ordersResponse = await graphqlClient.orders.getOrderIds({
        limit,
        sortKey,
        reverse,
        query,
        after,
      });

      const edges = ordersResponse.data?.orders?.edges || [];
      apiIds.push(...edges.map((edge: any) => {
        const gid = edge.node.id;
        const match = String(gid).match(/\/([^/]+)$/);
        return match ? match[1] : gid;
      }));

      const pageInfo = ordersResponse.data?.orders?.pageInfo;
      hasNextPage = pageInfo?.hasNextPage || false;
      after = pageInfo?.endCursor;

      if (hasNextPage) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    // Subtract existing order ids from the api ids
    const existingOrders = await this.fastify.prisma.shopifyOrder.findMany({
      where: { shopifyStoreId: shopifyStore.id },
      select: { shopifyId: true },
    });
    const existingIds = existingOrders.map((o) => o.shopifyId);

    return apiIds.filter((id) => !existingIds.includes(id));
  }

  /**
   * Sync missing orders from Shopify IDs
   * Mirrors Rails: sync_missing_orders_from_shopify_ids
   */
  async syncMissingOrdersFromShopifyIds(shopifyStore: any, missingOrderIds: string[]) {
    const restClient = this.shopifyClient(shopifyStore);

    for (let i = 0; i < missingOrderIds.length; i += 100) {
      const slice = missingOrderIds.slice(i, i + 100);
      for (const shopifyOrderId of slice) {
        try {
          const orderResponse = await restClient.get({
            path: `orders/${shopifyOrderId}.json`,
          });

          if (orderResponse.body.order) {
            await this.syncOrder(shopifyStore, orderResponse.body.order, 'sync');
          }

          await new Promise((resolve) => setTimeout(resolve, 500));
        } catch (error) {
          this.fastify.log.error({ error, shopifyOrderId }, 'Error syncing order');
        }
      }
    }
  }

  /**
   * Get Shopify upsell product variant for subscription
   * Mirrors Rails: shopify_upsell_product_variant_for_subscription
   */
  async shopifyUpsellProductVariantForSubscription(shopifyStore: any) {
    const upsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyStoreId: shopifyStore.id },
      include: {
        shopifyUpsellProductVariants: {
          where: { isForSubscriptionVariant: true },
        },
      },
    });

    return upsellProduct?.shopifyUpsellProductVariants[0] || null;
  }

  /**
   * Check if loot discount was used
   * Mirrors Rails: loot_discount_used?
   */
  private async lootDiscountUsed(shopifyStore: any, order: any): Promise<boolean> {
    const discountCodes = (order.discount_codes || []).map((dc: any) => dc.code).filter(Boolean);
    if (discountCodes.length === 0) return false;

    const discounts = await this.fastify.prisma.discount.findMany({
      where: {
        businessProfileId: shopifyStore.businessProfileId,
        discountCode: { in: discountCodes },
      },
    });

    return discounts.length > 0;
  }

  /**
   * Log user create error
   * Mirrors Rails: log_user_create_error
   */
  private logUserCreateError(user: any, apiResponse: any, hbMessage: string, context: any) {
    this.fastify.log.error({ user, apiResponse, context }, hbMessage);
  }

  /**
   * Parse JSONL file
   * Mirrors Rails: parse_jsonl_file
   */
  private async parseJsonlFile(url: string): Promise<any[]> {
    const response = await fetch(url);
    const text = await response.text();
    return text
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line));
  }

  /**
   * Set install date
   * Mirrors Rails: set_install_date
   */
  private async setInstallDate(shopifyStore: any) {
    const upsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyStoreId: shopifyStore.id },
    });

    if (!upsellProduct?.isActive) return;

    const now = new Date();
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyStore.businessProfileId },
    });

    if (businessProfile) {
      const updates: any = {};
      if (!businessProfile.installDate) {
        updates.installDate = now;
      }
      if (!businessProfile.lastActivatedAt) {
        updates.lastActivatedAt = now;
      }
      if (Object.keys(updates).length > 0) {
        await this.fastify.prisma.businessProfile.update({
          where: { id: businessProfile.id },
          data: updates,
        });
      }
    }
  }

  /**
   * Check if order should be synced
   * Mirrors Rails: should_sync_order?
   */
  async shouldSyncOrder(shopifyStore: any, order: any): Promise<boolean> {
    if (order.source_name === 'demo') return true;

    // If one of our discount codes was used, sync the order
    if (await this.lootDiscountUsed(shopifyStore, order)) return true;

    // Don't sync orders from other sources than the shopify store
    if (order.source_name !== 'web') return false;

    // Sync orders for businesses that are doing subscription testing
    const subscriptionBusinessIds = process.env.SUBSCRIPTION_BUSINESS_IDS?.split(',') || [];
    if (subscriptionBusinessIds.includes(shopifyStore.businessProfileId)) return true;

    // Don't sync orders for first time customers only stores if the customer is not a first time customer
    if (shopifyStore.firstTimeCustomersOnly && order.customer?.id) {
      const graphqlClient = this.graphqlClient(shopifyStore);
      const customerResponse = await graphqlClient.customers.getCustomerOrderCountById(
        String(order.customer.id)
      );
      const numberOfOrders = customerResponse.data?.customer?.numberOfOrders || 0;
      if (numberOfOrders > 1) return false;
    }

    return true;
  }
}
