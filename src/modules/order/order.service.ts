import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import { Money } from '../../utils/money';
import { BusinessProfileService } from '../businessProfile/businessProfile.service';
import { ShopifyOrderService } from '../shopifyOrder/shopifyOrder.service';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';

export class OrderService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const order = await this.fastify.prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      throw new NotFoundError('Order', id);
    }

    return order;
  }

  async list() {
    return this.fastify.prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.order.findMany({
      where: { businessProfileId },
      orderBy: { orderPlacedAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.order.findMany({
      where: { userId },
      orderBy: { orderPlacedAt: 'desc' },
    });
  }

  async getByEmail(email: string) {
    return this.fastify.prisma.order.findMany({
      where: { email },
      orderBy: { orderPlacedAt: 'desc' },
    });
  }

  async getByShopifyOrderId(shopifyOrderId: string) {
    return this.fastify.prisma.order.findMany({
      where: { shopifyOrderId },
      orderBy: { orderPlacedAt: 'desc' },
    });
  }

  // ============================================================================
  // Callback Conversion Methods
  // ============================================================================

  /**
   * Validates and normalizes order attributes
   * Converts Rails before_validation :downcase_attrs
   */
  async validateAndNormalize(order: any) {
    const updates: any = {};

    if (order.email) {
      updates.email = order.email.toLowerCase().trim();
    }

    return updates;
  }

  /**
   * Queue order products processing worker
   * Converts Rails after_create :queue_order_products_processing_worker
   */
  async queueOrderProductsProcessing(orderId: string) {
    const order = await this.getById(orderId);
    if (!order.shopifyOrderId) {
      return;
    }

    // Get shopify order to process
    const shopifyOrder = await this.fastify.prisma.shopifyOrder.findFirst({
      where: { shopifyId: order.shopifyOrderId },
    });

    if (shopifyOrder) {
      // Queue ShopifyWorkers::OrderProductProcessorWorker
      await this.fastify.queues[QUEUE_NAMES.SHOPIFY_ORDER_PRODUCT_PROCESSOR].add(
        'order-product-processor',
        {
          shopifyOrderId: shopifyOrder.id,
        }
      );
    }
  }

  // ============================================================================
  // Scope/Class Methods
  // ============================================================================

  /**
   * Get first order IDs for users
   */
  async firstOrderIds(businessProfileId?: string): Promise<string[]> {
    return this.orderIdsByNumber(1, businessProfileId);
  }

  /**
   * Get second order IDs for users
   */
  async secondOrderIds(businessProfileId?: string): Promise<string[]> {
    return this.orderIdsByNumber(2, businessProfileId);
  }

  /**
   * Get third order IDs for users
   */
  async thirdOrderIds(businessProfileId?: string): Promise<string[]> {
    return this.orderIdsByNumber(3, businessProfileId);
  }

  /**
   * Get first orders
   */
  async firstOrders(businessProfileId?: string) {
    const ids = await this.firstOrderIds(businessProfileId);
    if (ids.length === 0) {
      return [];
    }
    return this.fastify.prisma.order.findMany({
      where: { id: { in: ids } },
    });
  }

  /**
   * Get second orders
   */
  async secondOrders(businessProfileId?: string) {
    const ids = await this.secondOrderIds(businessProfileId);
    if (ids.length === 0) {
      return [];
    }
    return this.fastify.prisma.order.findMany({
      where: { id: { in: ids } },
    });
  }

  /**
   * Get third orders
   */
  async thirdOrders(businessProfileId?: string) {
    const ids = await this.thirdOrderIds(businessProfileId);
    if (ids.length === 0) {
      return [];
    }
    return this.fastify.prisma.order.findMany({
      where: { id: { in: ids } },
    });
  }

  /**
   * Generate SQL for order numbers query
   * Uses ROW_NUMBER() window function to rank orders per user
   */
  private sqlForOrderNumbers(orderNumber: number, businessProfileId?: string): string {
    const businessProfileFilter = businessProfileId
      ? `AND business_profile_id = '${businessProfileId}'`
      : '';
    return `
      WITH ranked_orders AS (
        SELECT id, user_id, business_profile_id, order_placed_at,
               ROW_NUMBER() OVER (PARTITION BY user_id, business_profile_id ORDER BY order_placed_at) AS order_rank
        FROM orders
      )
      SELECT id
      FROM ranked_orders
      WHERE order_rank = ${orderNumber} ${businessProfileFilter};
    `;
  }

  /**
   * Get order IDs by order number (1st, 2nd, 3rd, etc.)
   */
  private async orderIdsByNumber(orderNumber: number, businessProfileId?: string): Promise<string[]> {
    const sql = this.sqlForOrderNumbers(orderNumber, businessProfileId);
    const result = await this.fastify.prisma.$queryRawUnsafe<Array<{ id: string }>>(sql);
    return result.map((row) => row.id);
  }

  // ============================================================================
  // Instance Methods
  // ============================================================================

  /**
   * Get discounts associated with order
   * Uses left_joins to get discounts via discount_users and order_discount_users
   * Mirrors Rails: Order#discounts
   */
  async discounts(orderId: string) {
    const order = await this.getById(orderId);

    // Get discounts where order_id matches directly
    const directDiscounts = await this.fastify.prisma.discount.findMany({
      where: { orderId: order.id },
    });

    // Get discounts through order_discount_users -> discount_users -> discounts
    const orderDiscountUsers = await this.fastify.prisma.orderDiscountUser.findMany({
      where: { orderId: order.id },
      include: {
        discountUser: {
          include: {
            discount: true,
          },
        },
      },
    });

    const linkedDiscounts = orderDiscountUsers
      .map((odu) => odu.discountUser?.discount)
      .filter((d) => d !== null);

    // Combine and deduplicate discounts
    const allDiscounts = [...directDiscounts, ...linkedDiscounts];
    const uniqueDiscounts = Array.from(
      new Map(allDiscounts.map((d) => [d.id, d])).values()
    );

    return uniqueDiscounts;
  }

  /**
   * Process order - check if business profile finished syncing orders
   * Uses caching (30 minutes)
   * Mirrors Rails: Order#process_order
   */
  async processOrder(orderId: string): Promise<boolean> {
    const order = await this.getById(orderId);
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
    });

    if (!businessProfile) {
      return false;
    }

    // Implement caching with Redis (30 minutes)
    const cacheKey = `is_finished_syncing_orders_check_${businessProfile.uuid}`;
    const cached = await this.fastify.redis.get(cacheKey);
    if (cached !== null) {
      return cached === 'true';
    }

    // Call BusinessProfileService.isFinishedSyncingOrders
    const businessProfileService = new BusinessProfileService(this.fastify);
    const result = await businessProfileService.isFinishedSyncingOrders(businessProfile.id);

    // Cache the result for 30 minutes
    await this.fastify.redis.setex(cacheKey, 30 * 60, result ? 'true' : 'false');

    return result;
  }

  /**
   * Finalize order if credit_issuance_type is 'order_finalized'
   * Rails: order_generator.update(finalized_at: Time.zone.now)
   *       order_generator.add_finalized_tag_to_order
   * Since we removed polymorphic order_generator, we use shopifyOrder directly
   * Mirrors Rails: Order#finalize
   */
  async finalize(orderId: string) {
    const order = await this.getById(orderId);
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
    });

    if (!businessProfile) {
      return;
    }

    // Check credit_issuance_type
    const businessProfileService = new BusinessProfileService(this.fastify);
    const creditIssuanceType = await businessProfileService.creditIssuanceType(businessProfile.id);

    if (creditIssuanceType !== 'order_finalized') {
      return;
    }

    // Rails: order_generator.update(finalized_at: Time.zone.now)
    // Since order_generator is ShopifyOrder, we update shopifyOrder directly
    if (order.shopifyOrderId) {
      const shopifyOrder = await this.fastify.prisma.shopifyOrder.findUnique({
        where: { shopifyId: order.shopifyOrderId },
      });

      if (shopifyOrder) {
        await this.fastify.prisma.shopifyOrder.update({
          where: { id: shopifyOrder.id },
          data: { finalizedAt: new Date() },
        });

        // Rails: order_generator.add_finalized_tag_to_order
        const shopifyOrderService = new ShopifyOrderService(this.fastify);
        await shopifyOrderService.addFinalizedTagToOrder(shopifyOrder);
      }
    }
  }

  /**
   * Get user details - return user or email if user not found
   */
  async userDetails(orderId: string) {
    const order = await this.getById(orderId);
    if (order.userId) {
      try {
        return await this.fastify.prisma.user.findUnique({
          where: { id: order.userId },
        });
      } catch (error) {
        // User not found, return email
        return order.email;
      }
    }
    return order.email;
  }

  /**
   * Generate hash for data request export
   */
  async hashForDataRequest(orderId: string) {
    const order = await this.getById(orderId);
    const shopifyOrder = await this.fastify.prisma.shopifyOrder.findUnique({
      where: { shopifyId: order.shopifyOrderId || '' },
    });

    return {
      orderId: shopifyOrder?.shopifyId || order.shopifyOrderId,
      totalCents: order.totalCents,
      subtotalCents: order.subtotalCents,
      orderPlacedAt: order.orderPlacedAt,
      fulfilled: order.fulfilled,
    };
  }

  /**
   * Get order products excluding upsell product
   */
  async products(orderId: string) {
    const order = await this.getById(orderId);
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: true,
          },
        },
      },
    });

    const orderProducts = await this.fastify.prisma.orderProduct.findMany({
      where: { orderId: order.id },
    });

    if (!businessProfile?.shopifyStore?.shopifyUpsellProduct?.shopifyProductId) {
      // If no upsell product, return all order products
      // Rails uses: Money.from_amount(order_product.price.to_f)
      return orderProducts.map((op) => ({
        title: op.title,
        variantTitle: op.variantTitle,
        price: Money.fromCents((op.price ? Number(op.price) * 100 : 0) || 0),
        quantity: op.quantity,
        shopifyProductId: op.shopifyProductId,
        productImageUrl: op.imageUrl || null,
      }));
    }

    // Get the shopifyProduct to get its shopifyId
    const shopifyProduct = await this.fastify.prisma.shopifyProduct.findUnique({
      where: { id: businessProfile.shopifyStore.shopifyUpsellProduct.shopifyProductId },
    });

    if (!shopifyProduct) {
      // If shopifyProduct not found, return all order products
      // Rails uses: Money.from_amount(order_product.price.to_f)
      return orderProducts.map((op) => ({
        title: op.title,
        variantTitle: op.variantTitle,
        price: Money.fromCents((op.price ? Number(op.price) * 100 : 0) || 0),
        quantity: op.quantity,
        shopifyProductId: op.shopifyProductId,
        productImageUrl: op.imageUrl || null,
      }));
    }

    const upsellProductShopifyId = shopifyProduct.shopifyId.toString();

    // Rails compares: order_product.shopify_product_id == business_profile.shopify_upsell_product.shopify_product.shopify_id.to_s
    // So we need to compare as strings
    return orderProducts
      .filter((op) => op.shopifyProductId !== upsellProductShopifyId)
      .map((op) => ({
        title: op.title,
        variantTitle: op.variantTitle,
        price: Money.fromCents((op.preTaxPrice ? Number(op.preTaxPrice) * 100 : 0) || 0),
        quantity: op.quantity,
        shopifyProductId: op.shopifyProductId,
        productImageUrl: op.imageUrl || null,
      }));
  }

  /**
   * Get products with their collections from Shopify
   * Mirrors Rails: Order#products_and_collections
   */
  async productsAndCollections(orderId: string) {
    const order = await this.getById(orderId);
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile?.shopifyStore) {
      return [];
    }

    const orderProducts = await this.fastify.prisma.orderProduct.findMany({
      where: { orderId: order.id },
    });

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(businessProfile.shopifyStore);

    // Fetch collections for each product
    const productsWithCollections = await Promise.all(
      orderProducts.map(async (op) => {
        const shopifyProductGid = `gid://shopify/Product/${op.shopifyProductId}`;
        
        try {
          const response = await graphqlClient.products.getProductCollections(shopifyProductGid);
          const collections = response.data?.product?.collections?.edges?.map((edge: any) => edge.node) || [];
          
          return {
            title: op.title,
            variantTitle: op.variantTitle,
            price: Money.fromCents((op.price ? Number(op.price) * 100 : 0) || 0),
            quantity: op.quantity,
            shopifyProductId: op.shopifyProductId,
            collections,
          };
        } catch (error) {
          // If fetching collections fails, return product without collections
          this.fastify.log.warn(
            { error, shopifyProductId: op.shopifyProductId },
            'Error fetching product collections'
          );
          return {
      title: op.title,
      variantTitle: op.variantTitle,
      price: Money.fromCents((op.price ? Number(op.price) * 100 : 0) || 0),
      quantity: op.quantity,
      shopifyProductId: op.shopifyProductId,
            collections: [],
          };
        }
      })
    );

    return productsWithCollections;
  }

  /**
   * Calculate last day for return based on return_window
   */
  async lastDayForReturn(orderId: string): Promise<Date | null> {
    const order = await this.getById(orderId);
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: true,
          },
        },
      },
    });

    if (!businessProfile?.shopifyStore?.shopifyUpsellProduct?.returnWindow) {
      return null;
    }

    const returnWindowDays = businessProfile.shopifyStore.shopifyUpsellProduct.returnWindow;
    const lastDay = new Date(order.orderPlacedAt);
    lastDay.setDate(lastDay.getDate() + returnWindowDays);
    return lastDay;
  }

  /**
   * Get Shopify user for this order
   */
  async shopifyUser(orderId: string) {
    const order = await this.getById(orderId);
    if (!order.userId) {
      return null;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile?.shopifyStore) {
      return null;
    }

    return this.fastify.prisma.shopifyUser.findFirst({
      where: {
        shopifyStoreId: businessProfile.shopifyStore.id,
        userId: order.userId,
      },
    });
  }

  /**
   * Check if boost was purchased (non-subscription)
   */
  async boostPurchasedNonSubscription(orderId: string): Promise<boolean> {
    const order = await this.getById(orderId);
    return !!order.purchasedShopifyUpsellVariantId;
  }

  /**
   * Update boost_was_purchased status (non-subscription)
   */
  async updateBoostWasPurchasedStatusNonSubscription(orderId: string) {
    const order = await this.getById(orderId);
    if (order.boostWasPurchased === true) {
      return;
    }

    const newStatus = await this.boostPurchasedNonSubscription(orderId);
    if (order.boostWasPurchased !== newStatus) {
      await this.fastify.prisma.order.update({
        where: { id: orderId },
        data: { boostWasPurchased: newStatus },
      });
    }
  }

  // ============================================================================
  // Monetize Helpers
  // ============================================================================

  /**
   * Get subtotal as Money object
   */
  async subtotal(orderId: string): Promise<Money | null> {
    const order = await this.getById(orderId);
    if (order.subtotalCents === null) {
      return null;
    }
    return Money.fromCents(order.subtotalCents);
  }

  /**
   * Get total as Money object
   */
  async total(orderId: string): Promise<Money | null> {
    const order = await this.getById(orderId);
    if (order.totalCents === null) {
      return null;
    }
    return Money.fromCents(order.totalCents);
  }

  /**
   * Get upsell revenue as Money object
   */
  async upsellRevenue(orderId: string): Promise<Money> {
    const order = await this.getById(orderId);
    return Money.fromCents(Number(order.upsellRevenueCents) || 0);
  }

  /**
   * Get upsell credit amount as Money object
   */
  async upsellCreditAmount(orderId: string): Promise<Money> {
    const order = await this.getById(orderId);
    return Money.fromCents(order.upsellCreditAmountCents || 0);
  }
}

