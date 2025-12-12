import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { Money } from '../../utils/money';
import { QUEUE_NAMES } from '../../config/constants';

export class ShopifyOrderService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const order = await this.fastify.prisma.shopifyOrder.findUnique({
      where: { id },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        user: true,
      },
    });

    if (!order) {
      throw new NotFoundError('ShopifyOrder', id);
    }

    return order;
  }

  async list() {
    return this.fastify.prisma.shopifyOrder.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyOrder.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.shopifyOrder.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByEmail(email: string) {
    return this.fastify.prisma.shopifyOrder.findMany({
      where: { email: email.toLowerCase() },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyId(shopifyId: string) {
    const order = await this.fastify.prisma.shopifyOrder.findFirst({
      where: { shopifyId },
      include: {
        shopifyStore: { include: { businessProfile: true } },
        user: true,
      },
    });

    if (!order) {
      throw new NotFoundError('ShopifyOrder', shopifyId);
    }

    return order;
  }

  /**
   * Find or create from JSON
   * Mirrors Rails: find_or_create_from_json
   */
  async findOrCreateFromJson(
    shopifyStore: any,
    json: any,
    user: any,
    creationSource: string
  ) {
    const existing = await this.fastify.prisma.shopifyOrder.findFirst({
      where: {
        shopifyId: String(json.id),
        shopifyStoreId: shopifyStore.id,
        userId: user.id,
      },
    });

    if (existing) {
      return existing;
    }

    const email = (json.email || json.contact_email || '').toLowerCase();
    const subtotalCents = json.current_subtotal_price
      ? Math.round(parseFloat(json.current_subtotal_price) * 100)
      : null;
    const totalCents = json.current_total_price
      ? Math.round(parseFloat(json.current_total_price) * 100)
      : null;

    // Map financial_status to enum
    const statusMap: Record<string, string> = {
      draft: 'draft',
      pending_payment: 'pending_payment',
      settling: 'settling',
      paid: 'paid',
      authorized: 'authorized',
      partially_paid: 'partially_paid',
      pending: 'pending',
      refunded: 'refunded',
      voided: 'voided',
      partially_refunded: 'partially_refunded',
    };
    const status = statusMap[json.financial_status] || 'pending';

    return await this.fastify.prisma.shopifyOrder.create({
      data: {
        shopifyId: String(json.id),
        shopifyStoreId: shopifyStore.id,
        userId: user.id,
        email,
        status,
        subtotalCents,
        totalCents,
        rawData: json,
        creationSource,
        fulfillmentStatus: json.fulfillment_status || null,
        ip: json.client_details?.browser_ip || null,
        userAgent: json.client_details?.user_agent || null,
        confirmationNumber: json.name || null,
        shippingZipCode: json.shipping_address?.zip || null,
      },
    });
  }

  /**
   * Get from Shopify API
   * Mirrors Rails: get_from_shopify_api
   */
  async getFromShopifyApi(shopifyOrder: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyOrder.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyOrder.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const restClient = shopifyStoreService.shopifyClient(shopifyStore);

    try {
      const response = await restClient.get({
        path: `orders/${shopifyOrder.shopifyId}.json`,
      });
      return response.body.order;
    } catch (error: any) {
      // Return null if 404, otherwise re-raise
      if (error.code === 404 || error.extensions?.shopify_error_code === 404) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Process Shopify order
   * Mirrors Rails: process_shopify_order
   */
  async processShopifyOrder(shopifyOrder: any) {
    // Use Orders::Factory to process the order
    const { OrdersFactoryService } = await import('../../services/orders/factory.service');
    
    // Build order generator object
    const orderGenerator = {
      id: shopifyOrder.id,
      shopifyId: shopifyOrder.shopifyId,
      shopifyStoreId: shopifyOrder.shopifyStoreId,
      userId: shopifyOrder.userId,
      email: shopifyOrder.email,
      subtotalCents: shopifyOrder.subtotalCents,
      totalCents: shopifyOrder.totalCents,
      fulfillmentStatus: shopifyOrder.fulfillmentStatus,
      confirmationNumber: shopifyOrder.confirmationNumber,
      shippingZipCode: shopifyOrder.shippingZipCode,
      rawData: shopifyOrder.rawData,
      creationSource: shopifyOrder.creationSource,
      businessProfileId: shopifyOrder.shopifyStore?.businessProfileId,
      shopifyStore: shopifyOrder.shopifyStore,
      user: shopifyOrder.user,
      businessProfile: shopifyOrder.shopifyStore?.businessProfile,
    };

    // Idempotency guard: skip if already processed in Orders table
    const existingOrder = await this.fastify.prisma.order.findFirst({
      where: { orderGeneratorId: shopifyOrder.id },
    });
    if (!existingOrder) {
      const factory = new OrdersFactoryService(this.fastify, orderGenerator);
      await factory.processOrder();
    } else {
      this.fastify.log.debug({ shopifyOrderId: shopifyOrder.id }, 'Order already processed, skipping factory');
    }

    // Store view only user (must run after process_order)
    await this.storeViewOnlyUser(shopifyOrder);

    // Sync order products from raw line items if present
    const lineItems = (shopifyOrder.rawData as any)?.line_items;
    if (lineItems && Array.isArray(lineItems)) {
      const orderRecord = await this.fastify.prisma.order.findFirst({
        where: { orderGeneratorId: shopifyOrder.id },
      });
      if (orderRecord) {
        const orderProductService = new (await import('../orderProduct/orderProduct.service')).OrderProductService(
          this.fastify
        );
        await orderProductService.syncFromShopifyOrder({
          orderId: orderRecord.id,
          shopifyOrderId: shopifyOrder.shopifyId,
          businessProfileId: shopifyOrder.shopifyStoreId ? shopifyOrder.shopifyStore?.businessProfileId || '' : '',
          userId: orderRecord.userId || shopifyOrder.userId,
          shopifyStoreId: shopifyOrder.shopifyStoreId,
          lineItems,
        });
      }
    }

    // Tag finalized orders
    if (shopifyOrder.finalizedAt) {
      try {
        await this.addFinalizedTagToOrder(shopifyOrder);
      } catch (e) {
        this.fastify.log.warn({ shopifyOrderId: shopifyOrder.id, error: e }, 'Failed to add finalized tag');
      }
    }

    // Update return/refund status heuristically
    if ((shopifyOrder.rawData as any)?.financial_status === 'refunded') {
      await this.fastify.prisma.shopifyOrder.update({
        where: { id: shopifyOrder.id },
        data: { returnStatus: 0 }, // enum int placeholder, aligns with existing default 2
      });
    }
  }

  /**
   * Store view only user
   * Mirrors Rails: store_view_only_user
   */
  async storeViewOnlyUser(shopifyOrder: any) {
    const rawData = shopifyOrder.rawData as any;
    const noteAttributes = rawData?.note_attributes || [];
    const uuid =
      noteAttributes.find((attr: any) => attr.name === 'loot_anonymous_id')?.value ||
      noteAttributes.find((attr: any) => attr.name === 'staq_anonymous_id')?.value;

    if (!uuid) return;

    const order = await this.fastify.prisma.order.findFirst({
      where: { orderGeneratorId: shopifyOrder.id },
      include: { user: true },
    });

    if (!order?.user) return;

    try {
      await this.fastify.prisma.viewOnlyUser.upsert({
        where: { uuid },
        create: {
          uuid,
          userId: order.user.id,
        },
        update: {
          userId: order.user.id,
        },
      });
    } catch (error) {
      // Handle unique constraint violation (development env)
      this.fastify.log.warn({ error, uuid }, 'ViewOnlyUser already exists');
    }
  }

  /**
   * Generator type
   * Mirrors Rails: generator_type
   */
  generatorType(): string {
    return 'ShopifyOrder';
  }

  /**
   * Add finalized tag to order
   * Mirrors Rails: add_finalized_tag_to_order
   */
  async addFinalizedTagToOrder(shopifyOrder: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyOrder.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyOrder.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const finalizedTag = shopifyStoreService.finalizedTag(shopifyStore);

    const tags = await this.getTagsOnOrder(shopifyOrder);
    const newTags = tags ? `${tags}, ${finalizedTag}` : finalizedTag;

    const restClient = shopifyStoreService.shopifyClient(shopifyStore);
    await restClient.put({
      path: `orders/${shopifyOrder.shopifyId}.json`,
      body: {
        order: {
          id: parseInt(shopifyOrder.shopifyId),
          tags: newTags,
        },
      },
    });
  }

  /**
   * First order IDs
   * Mirrors Rails: first_order_ids
   */
  async firstOrderIds(): Promise<string[]> {
    const orders = await this.fastify.prisma.shopifyOrder.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, email: true },
    });

    const groupedByEmail = orders.reduce((acc, order) => {
      if (!order.email) return acc;
      if (!acc[order.email]) {
        acc[order.email] = [];
      }
      acc[order.email].push(order);
      return acc;
    }, {} as Record<string, any[]>);

    return Object.values(groupedByEmail)
      .map((group) => group[0]?.id)
      .filter(Boolean);
  }

  /**
   * Second order IDs
   * Mirrors Rails: second_order_ids
   */
  async secondOrderIds(): Promise<string[]> {
    const orders = await this.fastify.prisma.shopifyOrder.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, email: true },
    });

    const groupedByEmail = orders.reduce((acc, order) => {
      if (!order.email) return acc;
      if (!acc[order.email]) {
        acc[order.email] = [];
      }
      acc[order.email].push(order);
      return acc;
    }, {} as Record<string, any[]>);

    return Object.values(groupedByEmail)
      .map((group) => group[1]?.id)
      .filter(Boolean);
  }

  /**
   * Third order IDs
   * Mirrors Rails: third_order_ids
   */
  async thirdOrderIds(): Promise<string[]> {
    const orders = await this.fastify.prisma.shopifyOrder.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, email: true },
    });

    const groupedByEmail = orders.reduce((acc, order) => {
      if (!order.email) return acc;
      if (!acc[order.email]) {
        acc[order.email] = [];
      }
      acc[order.email].push(order);
      return acc;
    }, {} as Record<string, any[]>);

    return Object.values(groupedByEmail)
      .map((group) => group[2]?.id)
      .filter(Boolean);
  }

  /**
   * First name
   * Mirrors Rails: first_name
   */
  firstName(shopifyOrder: any): string | null {
    const rawData = shopifyOrder.rawData as any;
    return rawData?.customer?.first_name || null;
  }

  /**
   * Shopify products
   * Mirrors Rails: shopify_products
   */
  async shopifyProducts(shopifyOrder: any) {
    const rawData = shopifyOrder.rawData as any;
    const productIds = (rawData?.line_items || []).map((item: any) => item.product_id);

    if (productIds.length === 0) return [];

    return this.fastify.prisma.shopifyProduct.findMany({
      where: {
        shopifyStoreId: shopifyOrder.shopifyStoreId,
        shopifyId: { in: productIds.map(String) },
      },
    });
  }

  /**
   * Find email by IP (disabled)
   * Mirrors Rails: find_email_by_ip
   */
  async findEmailByIp(context: any, businessProfile: any): Promise<string | null> {
    // Currently disabled in Rails
    return null;
  }

  /**
   * Update from API
   * Mirrors Rails: update_from_api
   */
  async updateFromApi(shopifyOrder: any) {
    const json = await this.getFromShopifyApi(shopifyOrder);
    if (!json) return;

    await this.updateWithApiResponse(shopifyOrder, json);
  }

  /**
   * Update with API response
   * Mirrors Rails: update_with_api_response
   */
  async updateWithApiResponse(shopifyOrder: any, json: any) {
    const email = (json.email || json.contact_email || '').toLowerCase();
    const subtotalCents = json.current_subtotal_price
      ? Math.round(parseFloat(json.current_subtotal_price) * 100)
      : null;
    const totalCents = json.current_total_price
      ? Math.round(parseFloat(json.current_total_price) * 100)
      : null;

    const statusMap: Record<string, string> = {
      draft: 'draft',
      pending_payment: 'pending_payment',
      settling: 'settling',
      paid: 'paid',
      authorized: 'authorized',
      partially_paid: 'partially_paid',
      pending: 'pending',
      refunded: 'refunded',
      voided: 'voided',
      partially_refunded: 'partially_refunded',
    };
    const status = statusMap[json.financial_status] || 'pending';

    await this.fastify.prisma.shopifyOrder.update({
      where: { id: shopifyOrder.id },
      data: {
        email,
        status,
        subtotalCents,
        totalCents,
        rawData: json,
        fulfillmentStatus: json.fulfillment_status || null,
        ip: json.client_details?.browser_ip || null,
        userAgent: json.client_details?.user_agent || null,
      },
    });
  }

  /**
   * Update order object
   * Mirrors Rails: update_order_object
   */
  async updateOrderObject(shopifyOrder: any) {
    const order = await this.fastify.prisma.order.findFirst({
      where: { orderGeneratorId: shopifyOrder.id },
      include: {
        user: true,
        businessProfile: true,
      },
    });

    if (!order) return;

    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        subtotalCents: shopifyOrder.subtotalCents,
        totalCents: shopifyOrder.totalCents,
        fulfilled: shopifyOrder.fulfillmentStatus === 'fulfilled',
      },
    });

    if (!order.user) return;
    if (!order.orderPlacedAt || !order.businessProfile?.createdAt) return;
    if (order.orderPlacedAt <= order.businessProfile.createdAt) return;
    if (order.initiatedDiscountId) return;

    // Check if upsell product purchase should be resolved
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyOrder.shopifyStoreId },
      include: {
        shopifyUpsellProduct: true,
      },
    });

    if (
      order.upsellRevenueCents &&
      order.upsellRevenueCents > 0 &&
      order.upsellCreditAmountCents &&
      order.upsellCreditAmountCents > 0 &&
      shopifyOrder.fulfillmentStatus === 'fulfilled' &&
      shopifyStore?.shopifyUpsellProduct?.discountIssuanceTiming === 'order_fulfilled'
    ) {
      // Queue upsell product purchased worker
      await this.fastify.queues[QUEUE_NAMES.ORDER_UPSELL_PRODUCT_PURCHASED].add(
        'upsell-product-purchased',
        {
          orderId: order.id,
        }
      );
    }
  }

  /**
   * Add Staq discount tag to order
   * Mirrors Rails: add_staq_discount_tag_to_order
   */
  async addStaqDiscountTagToOrder(shopifyOrder: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyOrder.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyOrder.shopifyStoreId);
    }

    const tags = await this.getTagsOnOrder(shopifyOrder);
    if (tags?.includes('Staq Discount Used')) {
      return; // Already tagged
    }

    const newTags = tags ? `${tags}, Staq Discount Used` : 'Staq Discount Used';

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const restClient = shopifyStoreService.shopifyClient(shopifyStore);

    await restClient.put({
      path: `orders/${shopifyOrder.shopifyId}.json`,
      body: {
        order: {
          id: parseInt(shopifyOrder.shopifyId),
          tags: newTags,
        },
      },
    });
  }

  /**
   * Fulfill upsell product order
   * Mirrors Rails: fulfill_upsell_product_order
   */
  async fulfillUpsellProductOrder(shopifyOrder: any) {
    const order = await this.fastify.prisma.order.findFirst({
      where: { orderGeneratorId: shopifyOrder.id },
      include: {
        businessProfile: {
          include: {
            shopifyStore: {
              include: {
                shopifyUpsellProduct: {
                  include: { shopifyProduct: true },
                },
              },
            },
          },
        },
      },
    });

    if (!order?.boostWasPurchased) return;

    const shopifyStore = order.businessProfile?.shopifyStore;
    if (!shopifyStore) return;

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const fulfillmentsResponse = await graphqlClient.orders.getOrderFulfillments(shopifyOrder);

    let lineItemShopifyGid: string | null = null;
    let fulfillmentOrderShopifyGid: string | null = null;

    const fulfillmentOrders =
      fulfillmentsResponse.data?.node?.fulfillmentOrders?.edges || [];

    for (const fulfillmentOrderEdge of fulfillmentOrders) {
      const node = fulfillmentOrderEdge.node;
      const status = node.status;

      if (!['OPEN', 'IN_PROGRESS'].includes(status)) continue;

      const lineItems = node.lineItems?.edges || [];
      for (const lineItemEdge of lineItems) {
        const vendor = lineItemEdge.node?.vendor;
        if (vendor?.toLowerCase() === 'loot') {
          lineItemShopifyGid = lineItemEdge.node.id;
          break;
        }
      }

      if (lineItemShopifyGid) {
        fulfillmentOrderShopifyGid = node.id;
        break;
      }
    }

    if (lineItemShopifyGid && fulfillmentOrderShopifyGid) {
      await graphqlClient.orders.partiallyFulfillOrderFulfillmentOrders({
        fulfillmentOrderShopifyGid,
        lineItemShopifyGid,
      });
    }
  }

  /**
   * Get tags on order
   * Mirrors Rails: get_tags_on_order
   */
  async getTagsOnOrder(shopifyOrder: any): Promise<string> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyOrder.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyOrder.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const restClient = shopifyStoreService.shopifyClient(shopifyStore);

    const result = await restClient.get({
      path: `orders/${shopifyOrder.shopifyId}.json`,
    });

    return result.body.order?.tags || '';
  }

  /**
   * Refunded upsell product?
   * Mirrors Rails: refunded_upsell_product?
   */
  async refundedUpsellProduct(shopifyOrder: any): Promise<boolean> {
    const rawData = shopifyOrder.rawData as any;
    const refunds = rawData?.refunds || [];

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyOrder.shopifyStore?.businessProfileId },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: {
              include: { shopifyProduct: true },
            },
          },
        },
      },
    });

    if (!businessProfile?.shopifyStore?.shopifyUpsellProduct?.shopifyProduct) {
      return false;
    }

    const upsellProductId = businessProfile.shopifyStore.shopifyUpsellProduct.shopifyProduct.shopifyId;

    for (const refund of refunds) {
      const refundLineItems = refund.refund_line_items || [];
      const productIds = refundLineItems.map(
        (rli: any) => rli.line_item?.product_id
      );
      if (productIds.includes(upsellProductId)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Order discount percent
   * Mirrors Rails: order_discount_percent
   */
  orderDiscountPercent(shopifyOrder: any): number {
    const rawData = shopifyOrder.rawData as any;
    const discountAmount = parseFloat(rawData?.current_total_discounts || '0');
    const orderAmount = parseFloat(rawData?.total_line_items_price || '0');

    if (orderAmount <= 0) return 0;

    return Math.round((discountAmount / orderAmount) * 100);
  }

  /**
   * Order over discounted?
   * Mirrors Rails: order_over_discounted?
   */
  async orderOverDiscounted(shopifyOrder: any): Promise<boolean> {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: shopifyOrder.shopifyStore?.businessProfileId },
    });

    if (!businessProfile?.overDiscountedPercent) {
      return false;
    }

    const discountPercent = this.orderDiscountPercent(shopifyOrder);
    return discountPercent >= businessProfile.overDiscountedPercent;
  }

  /**
   * Check return status
   * Mirrors Rails: check_return_status
   */
  async checkReturnStatus(shopifyOrder: any) {
    const cacheKey = `shopify_order_return_status_${shopifyOrder.shopifyId}`;
    const cached = await this.fastify.redis.get(cacheKey);
    if (cached) {
      return; // Already checked recently
    }

    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyOrder.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyOrder.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const shopifyGid = this.shopifyGid(shopifyOrder);
    const returnStatusResponse = await graphqlClient.orders.getOrderReturnStatus(shopifyGid);

    const newReturnStatus =
      returnStatusResponse.data?.node?.returnStatus?.toLowerCase() || null;

    if (!newReturnStatus || shopifyOrder.returnStatus === newReturnStatus) {
      await this.fastify.redis.setex(cacheKey, 60, 'true');
      return;
    }

    // Queue worker to process return if changing from no_return
    const order = await this.fastify.prisma.order.findFirst({
      where: { orderGeneratorId: shopifyOrder.id },
    });

    if (order && shopifyOrder.returnStatus === 'no_return') {
      // Queue worker with delay (3 minutes)
      await this.fastify.queues[QUEUE_NAMES.ORDER_RETURN]?.add(
        'order-return',
        { orderId: order.id },
        { delay: 3 * 60 * 1000 }
      );
    }

    // Update return status (using update to avoid callbacks)
    await this.fastify.prisma.shopifyOrder.update({
      where: { id: shopifyOrder.id },
      data: { returnStatus: newReturnStatus },
    });

    await this.fastify.redis.setex(cacheKey, 60, 'true');
  }

  /**
   * Shopify GID
   * Mirrors Rails: shopify_gid
   */
  shopifyGid(shopifyOrder: any): string {
    return `gid://shopify/Order/${shopifyOrder.shopifyId}`;
  }

  /**
   * Get variants from line items
   * Mirrors Rails: get_variants_from_line_items
   */
  getVariantsFromLineItems(shopifyOrder: any): any[] {
    const rawData = shopifyOrder.rawData as any;
    const lineItems = rawData?.line_items || [];

    return lineItems.map((lineItem: any) => ({
      variant_id: lineItem.variant_id,
      quantity: lineItem.quantity,
      product_name: lineItem.name,
      variant_title: lineItem.variant_title,
    }));
  }

  /**
   * Generator type
   * Mirrors Rails: generator_type
   * Returns the type of order generator
   */
  generatorType(): string {
    return 'ShopifyOrder';
  }
}
