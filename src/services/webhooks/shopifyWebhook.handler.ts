import { FastifyRequest } from 'fastify';
import { buildLogger } from '../../utils/logger';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';
import { QUEUE_NAMES } from '../../config/constants';

const logger = buildLogger();

export class ShopifyWebhookHandler {
  private body: any;
  private request: FastifyRequest;
  private shopifyStore: any;
  private topic: string | undefined;

  constructor(request: FastifyRequest, rawBody: string) {
    this.request = request;
    this.body = JSON.parse(rawBody);
    this.topic = request.headers['x-shopify-topic'] as string | undefined;
    
    const shopDomain = request.headers['x-shopify-shop-domain'] as string | undefined;
    if (shopDomain) {
      // We'll need to find the shopify store by domain
      // This will be set in processWebhook after we have access to fastify instance
    }
  }

  async processWebhook() {
    const shopDomain = this.request.headers['x-shopify-shop-domain'] as string | undefined;
    
    if (!shopDomain) {
      logger.warn({ body: this.body }, 'No shop domain in Shopify webhook');
      return;
    }

    // Get fastify instance from request
    const fastify = (this.request as any).server;
    
    // Fetch shopify store with relations needed for webhook processing
    this.shopifyStore = await fastify.prisma.shopifyStore.findUnique({
      where: { shopifyDomain: shopDomain },
      include: {
        businessProfile: true,
        shopifyUpsellProduct: {
          include: {
            shopifyProduct: true,
          },
        },
      },
    });

    if (!this.shopifyStore) {
      logger.warn(
        { shopDomain, body: this.body },
        "Couldn't find a shopify store from a webhook"
      );
      return;
    }

    if (!this.topic) {
      logger.warn({ body: this.body }, 'No topic in Shopify webhook');
      return;
    }

    logger.info(
      { topic: this.topic, shopifyStoreId: this.shopifyStore.id },
      'Processing Shopify webhook'
    );

    switch (this.topic) {
      case 'refunds/create':
        await this.handleRefund();
        break;
      case 'orders/paid':
        await this.handleOrderPaid();
        break;
      case 'orders/fulfilled':
      case 'orders/partially_fulfilled':
        await this.handleOrderFulfilled();
        break;
      case 'orders/updated':
        await this.handleOrderUpdated();
        break;
      case 'app/uninstalled':
        await this.handleAppUninstalled();
        break;
      case 'app_subscriptions/update':
        await this.handleSubscriptionUpdate();
        break;
      case 'products/create':
      case 'products/update':
        await this.handleProductUpdate();
        break;
      case 'products/delete':
        await this.handleProductDelete();
        break;
      case 'collections/create':
      case 'collections/update':
        await this.handleCollectionUpdate();
        break;
      case 'collections/delete':
        await this.handleCollectionDelete();
        break;
      case 'customers/create':
        await this.handleCustomerCreate();
        break;
      case 'customers/update':
        await this.handleCustomerUpdate();
        break;
      case 'customers/delete':
        await this.handleCustomerDelete();
        break;
      case 'customers/redact':
        await this.handleCustomerRedact();
        break;
      case 'customers/data_request':
        await this.handleCustomerDataRequest();
        break;
      case 'bulk_operations/finish':
        await this.handleBulkOperationFinish();
        break;
      case 'shop/redact':
        await this.handleShopRedact();
        break;
      case 'discounts/create':
        await this.handleDiscountCreate();
        break;
      case 'discounts/delete':
        await this.handleDiscountDelete();
        break;
      case 'discounts/update':
        await this.handleDiscountUpdate();
        break;
      default:
        logger.warn({ topic: this.topic }, `Unhandled shopify webhook topic`);
        throw new Error(`Unhandled shopify webhook ${this.topic}`);
    }
  }

  private async handleRefund() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_REFUND_ORDER].add('refund-order', {
      body: this.body,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleOrderPaid() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_ORDER_PAID].add('order-paid', {
      body: this.body,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleOrderFulfilled() {
    const fastify = (this.request as any).server;
    
    // Get upsell product shopify_id
    const shopifyUpsellProduct = this.shopifyStore.shopifyUpsellProduct;
    if (!shopifyUpsellProduct?.shopifyProduct?.shopifyId) {
      return;
    }

    const upsellProductShopifyId = shopifyUpsellProduct.shopifyProduct.shopifyId;
    const fulfillments = this.body.fulfillments || [];
    const lastFulfillment = fulfillments[fulfillments.length - 1];
    
    if (lastFulfillment?.status === 'cancelled') {
      return; // Don't try to fulfill when fulfillment is being cancelled
    }

    const lineItems = lastFulfillment?.line_items || [];
    const lineItem = lineItems.find(
      (item: any) => item.product_id === upsellProductShopifyId
    );

    // Only fulfill if line item is not already fulfilled or cancelled
    if (!lineItem || !['fulfilled', 'cancelled'].includes(lineItem.fulfillment_status)) {
      await fastify.queues[QUEUE_NAMES.SHOPIFY_FULFILL_ORDER].add('fulfill-order', {
        orderId: this.body.id,
      });
    }
  }

  private async handleOrderUpdated() {
    const fastify = (this.request as any).server;
    // Wait 5 minutes because this can sometimes come before the paid webhook
    const delay = 5 * 60 * 1000; // 5 minutes in milliseconds
    await fastify.queues[QUEUE_NAMES.SHOPIFY_ORDER_UPDATE].add(
      'order-update',
      {
        body: this.body,
        shopifyStoreId: this.shopifyStore.id,
      },
      { delay }
    );
  }

  private async handleAppUninstalled() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_APP_UNINSTALLED].add('app-uninstalled', {
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleSubscriptionUpdate() {
    // NOTE: this would be for billing through shopify, we do not currently bill through them
    return;
  }

  private async handleProductUpdate() {
    const fastify = (this.request as any).server;
    // Stagger product updates with random delay between 5-30 seconds
    const delay = Math.floor(Math.random() * (30 - 5 + 1) + 5) * 1000;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_PRODUCT_UPDATE].add(
      'product-update',
      {
        body: this.body,
        shopifyStoreId: this.shopifyStore.id,
      },
      { delay }
    );
  }

  private async handleProductDelete() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_DELETE_PRODUCT].add('delete-product', {
      body: this.body,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleCollectionUpdate() {
    const fastify = (this.request as any).server;
    // Stagger collection updates with random delay between 5-30 seconds
    const delay = Math.floor(Math.random() * (30 - 5 + 1) + 5) * 1000;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_COLLECTION_UPDATE].add(
      'collection-update',
      {
        body: this.body,
        shopifyStoreId: this.shopifyStore.id,
      },
      { delay }
    );
  }

  private async handleCollectionDelete() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_DELETE_COLLECTION].add('delete-collection', {
      body: this.body,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleCustomerCreate() {
    // Currently disabled in Rails
    // await fastify.queues['shopify:user-update'].add('user-update', {
    //   body: this.body,
    //   shopifyStoreId: this.shopifyStore.id,
    // });
  }

  private async handleCustomerUpdate() {
    const fastify = (this.request as any).server;
    // Stagger UserUpdateWorkers because shopify will send user create and user update events at the same time
    const delay = Math.floor(Math.random() * (30 - 5 + 1) + 5) * 1000;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_USER_UPDATE].add(
      'user-update',
      {
        body: this.body,
        shopifyStoreId: this.shopifyStore.id,
      },
      { delay }
    );
  }

  private async handleCustomerDelete() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_DELETE_CUSTOMER].add('delete-customer', {
      body: this.body,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleCustomerRedact() {
    const fastify = (this.request as any).server;
    const customerId = this.body.customer?.id;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_CUSTOMER_REDACT].add('customer-redact', {
      customerId,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleShopRedact() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_SHOP_REDACT].add('shop-redact', {
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleBulkOperationFinish() {
    const fastify = (this.request as any).server;
    const adminGraphqlApiId = this.body.admin_graphql_api_id;
    if (!adminGraphqlApiId) {
      return;
    }

    // Extract shopify_id from admin_graphql_api_id (last part after /)
    const match = adminGraphqlApiId.match(/\/([^/]+)$/);
    const shopifyId = match ? match[1] : null;

    if (!shopifyId) {
      return;
    }

    // Find bulk query job by shopify_id
    // Note: ShopifyBulkQueryJob model may not exist in Prisma yet
    try {
      const bulkQueryJob = await (fastify.prisma as any).shopifyBulkQueryJob?.findFirst({
        where: { shopifyId },
      });

      if (!bulkQueryJob) {
        return;
      }

      await fastify.queues[QUEUE_NAMES.SHOPIFY_BULK_QUERY_JOB_RESOLVER].add(
        'bulk-query-job-resolver',
        {
          bulkQueryJobId: bulkQueryJob.id,
        }
      );
    } catch (error) {
      // Model doesn't exist or error accessing it
      logger.warn({ error, shopifyId }, 'Error accessing ShopifyBulkQueryJob model');
      return;
    }
  }

  private async handleCustomerDataRequest() {
    const fastify = (this.request as any).server;
    logger.info({ body: this.body }, 'CustomerDataRequest');
    
    const email = this.body.customer?.email;
    if (!email) {
      return;
    }

    const shopifyOrderIds = this.body.orders_requested;

    await fastify.queues[QUEUE_NAMES.SHOPIFY_CUSTOMER_DATA_REQUEST].add(
      'customer-data-request',
      {
        email,
        shopifyStoreId: this.shopifyStore.id,
        shopifyOrderIds,
      }
    );
  }

  private async handleDiscountCreate() {
    const fastify = (this.request as any).server;
    
    // Only process if shopify_upsell_product.make_new_discounts_combinable is true
    const shopifyUpsellProduct = this.shopifyStore.shopifyUpsellProduct;
    if (!shopifyUpsellProduct?.makeNewDiscountsCombinable) {
      return;
    }

    const adminGraphqlApiId = this.body.admin_graphql_api_id;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_DISCOUNT_CREATED].add('discount-created', {
      adminGraphqlApiId,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleDiscountDelete() {
    const fastify = (this.request as any).server;
    const adminGraphqlApiId = this.body.admin_graphql_api_id;
    if (!adminGraphqlApiId) {
      return;
    }

    // Extract shopify_id from admin_graphql_api_id (last part after /)
    const match = adminGraphqlApiId.match(/\/([^/]+)$/);
    const shopifyId = match ? match[1] : null;

    if (!shopifyId) {
      return;
    }

    await fastify.queues[QUEUE_NAMES.SHOPIFY_DELETE_DISCOUNT].add('delete-discount', {
      shopifyId,
      shopifyStoreId: this.shopifyStore.id,
    });
  }

  private async handleDiscountUpdate() {
    const fastify = (this.request as any).server;
    await fastify.queues[QUEUE_NAMES.SHOPIFY_UPDATE_DISCOUNT].add('update-discount', {
      body: this.body,
      shopifyStoreId: this.shopifyStore.id,
    });
  }
}

