/**
 * Orders Factory Service
 * Mirrors Rails: Orders::Factory
 * Processes Shopify orders by updating attributes and handling discounts, campaigns, and upsell products
 */

import { FastifyInstance } from 'fastify';
import { buildLogger } from '../../utils/logger';
import { OrderService } from '../../modules/order/order.service';
import { DiscountService } from '../../modules/discount/discount.service';
import { ShopifyOrderService } from '../../modules/shopifyOrder/shopifyOrder.service';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';
import { Money } from '../../utils/money';
import { QUEUE_NAMES } from '../../config/constants';
import { SUBSCRIPTION_BUSINESS_IDS } from '../subscriptions/discountService.service';

const logger = buildLogger();

export interface OrderGenerator {
  id: string;
  shopifyId: string;
  shopifyStoreId: string;
  userId?: string;
  email?: string;
  subtotalCents?: number;
  totalCents?: number;
  fulfillmentStatus?: string;
  confirmationNumber?: string;
  shippingZipCode?: string;
  rawData: any;
  creationSource?: string;
  businessProfileId?: string;
  shopifyStore?: any;
  user?: any;
  businessProfile?: any;
}

export class OrdersFactoryService {
  private orderGenerator: OrderGenerator;

  constructor(
    private fastify: FastifyInstance,
    orderGenerator: OrderGenerator
  ) {
    if (!orderGenerator) {
      throw new Error('Missing order generator');
    }
    this.orderGenerator = orderGenerator;
  }

  /**
   * Processes the order by updating its attributes and handling discounts and campaigns
   * Mirrors Rails: process_order
   */
  async processOrder() {
    const order = await this.generateOrder();
    const [discountCodes, usedDiscounts] = await this.processDiscountRedemptions(order);
    
    if (usedDiscounts.length > 0) {
      await this.handleOrderDiscounts(order, usedDiscounts, discountCodes);
    }

    await this.handleSubscriptionOrder(order);
    const hasUpsellProduct = await this.checkForUpsellProduct(order);
    const hasSubscriptionProduct = await this.checkForSubscriptionProduct(order);

    if (hasUpsellProduct || hasSubscriptionProduct) {
      await this.queueUpsellProductOfferingHandler(order);
    }

    await this.checkLandingSite(order);

    // Check if order is over discounted
    const shopifyOrderService = new ShopifyOrderService(this.fastify);
    const shopifyOrder = await this.fastify.prisma.shopifyOrder.findFirst({
      where: { id: this.orderGenerator.id },
      include: { shopifyStore: true }, // Include shopifyStore to access businessProfileId
    });
    if (shopifyOrder && (await shopifyOrderService.orderOverDiscounted(shopifyOrder))) {
      await this.fastify.queues[QUEUE_NAMES.ORDER_OVER_DISCOUNTED]?.add(
        'over-discounted-order',
        { shopifyOrderId: shopifyOrder.id }
      );
    }

    await this.checkIgnoreForUpsellTakeRate(order);
  }

  /**
   * Generates a new order or initializes an existing one based on the order generator
   * Mirrors Rails: generate_order
   */
  private async generateOrder() {
    const orderPlacedAt = new Date(this.orderGenerator.rawData.created_at);

    // Find or initialize order by order generator
    let order = await this.fastify.prisma.order.findFirst({
      where: {
        shopifyOrderId: this.orderGenerator.shopifyId,
      },
    });

    if (!order) {
      // Create new order
      order = await this.createOrder(orderPlacedAt);
    } else {
      // Update existing order
      await this.updateOrderAttributes(order, orderPlacedAt);
    }

    // Create customer profile if user exists
    if (order.userId && order.businessProfileId) {
      // Note: CustomerProfile model may not exist in Prisma yet
      try {
        await (this.fastify.prisma as any).customerProfile.upsert({
          where: {
            userId_businessProfileId: {
              userId: order.userId,
              businessProfileId: order.businessProfileId,
            },
          },
          create: {
            userId: order.userId,
            businessProfileId: order.businessProfileId,
          },
          update: {},
        });
      } catch (error) {
        // CustomerProfile model doesn't exist yet, skip
        logger.debug({ error }, 'CustomerProfile model not available');
      }
    }

    return order;
  }

  /**
   * Create a new order
   */
  private async createOrder(orderPlacedAt: Date) {
    const orderService = new OrderService(this.fastify);
    
    // Get business profile
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: this.orderGenerator.businessProfileId! },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: true,
          },
        },
      },
    });

    if (!businessProfile) {
      throw new Error('Business profile not found');
    }

    // Calculate free return included
    const freeReturnIncluded =
      businessProfile.settings?.freeReturnsOnOrders &&
      this.orderGenerator.rawData.line_items?.some(
        (li: any) => li.vendor?.toLowerCase() === 'loot'
      );

    const orderData: any = {
      userId: this.orderGenerator.userId,
      subtotalCents: this.orderGenerator.subtotalCents,
      totalCents: this.orderGenerator.totalCents,
      businessProfileId: this.orderGenerator.businessProfileId,
      email: this.orderGenerator.email?.toLowerCase(),
      orderPlacedAt,
      creditEligible: false,
      fulfilled: this.orderGenerator.fulfillmentStatus === 'fulfilled',
      creditBackPercent: businessProfile.settings?.creditBackPercent
        ? parseFloat(businessProfile.settings.creditBackPercent)
        : null,
      upsellCreditAmountCents: businessProfile.shopifyStore?.shopifyUpsellProduct?.creditBoostCents,
      ignoreForUpsellTakeRate: !businessProfile.lastActivatedAt,
      confirmationNumber: this.orderGenerator.confirmationNumber,
      shippingZipCode: this.orderGenerator.shippingZipCode,
      freeReturnIncluded,
      shopifyOrderId: this.orderGenerator.shopifyId,
    };

    return this.fastify.prisma.order.create({
      data: orderData,
    });
  }

  /**
   * Updates the order attributes with information from the order generator
   * Mirrors Rails: update_order_attributes
   */
  private async updateOrderAttributes(order: any, orderPlacedAt: Date) {
    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: this.orderGenerator.businessProfileId! },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: true,
          },
        },
      },
    });

    if (!businessProfile) {
      return;
    }

    const freeReturnIncluded =
      businessProfile.settings?.freeReturnsOnOrders &&
      this.orderGenerator.rawData.line_items?.some(
        (li: any) => li.vendor?.toLowerCase() === 'loot'
      );

    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        userId: this.orderGenerator.userId,
        subtotalCents: this.orderGenerator.subtotalCents,
        totalCents: this.orderGenerator.totalCents,
        email: this.orderGenerator.email?.toLowerCase(),
        orderPlacedAt,
        creditEligible: false,
        fulfilled: this.orderGenerator.fulfillmentStatus === 'fulfilled',
        creditBackPercent: businessProfile.settings?.creditBackPercent
          ? parseFloat(businessProfile.settings.creditBackPercent)
          : null,
        upsellCreditAmountCents: businessProfile.shopifyStore?.shopifyUpsellProduct?.creditBoostCents,
        ignoreForUpsellTakeRate: !businessProfile.lastActivatedAt,
        confirmationNumber: this.orderGenerator.confirmationNumber,
        shippingZipCode: this.orderGenerator.shippingZipCode,
        freeReturnIncluded,
      },
    });
  }

  /**
   * Processes any discount redemptions associated with the order
   * Mirrors Rails: process_discount_redemptions
   */
  private async processDiscountRedemptions(order: any): Promise<[string[], any[]]> {
    const discountCodes =
      this.orderGenerator.rawData.discount_codes?.map((dc: any) => dc.code) || [];

    if (discountCodes.length === 0) {
      return [[], []];
    }

    // Find discounts by codes
    const discounts = await this.fastify.prisma.discount.findMany({
      where: {
        businessProfileId: this.orderGenerator.businessProfileId!,
        discountCode: { in: discountCodes },
      },
      include: {
        discountUsers: true,
      },
    });

    const usedDiscounts: any[] = [];

    for (const discount of discounts) {
      await this.processDiscount(discount, order);

      // Check if all discount users have redeemed
      const unredeemedUsers = discount.discountUsers.filter(
        (du: any) => !du.discountRedeemedAt
      );

      if (unredeemedUsers.length === 0) {
        // All users redeemed, delete in Shopify
        const shopifyDiscount = await this.fastify.prisma.shopifyDiscount.findFirst({
          where: { discountId: discount.id },
        });

        if (shopifyDiscount) {
          const shopifyDiscountService = await import(
            '../../modules/shopifyDiscount/shopifyDiscount.service'
          );
          const service = new shopifyDiscountService.ShopifyDiscountService(this.fastify);
          await service.deleteInShopify(shopifyDiscount);
        }
      }

      usedDiscounts.push(discount);
    }

    return [discountCodes, usedDiscounts];
  }

  /**
   * Processes a single discount, updating related records
   * Mirrors Rails: process_discount
   */
  private async processDiscount(discount: any, order: any) {
    if (!this.orderGenerator.userId) {
      return;
    }

    // Find or create discount user
    const discountUser = await this.fastify.prisma.discountUser.findFirst({
      where: {
        discountId: discount.id,
        userId: this.orderGenerator.userId,
      },
    });

    if (discountUser) {
      // Update redemption time
      await this.fastify.prisma.discountUser.update({
        where: { id: discountUser.id },
        data: {
          discountRedeemedAt: new Date(this.orderGenerator.rawData.created_at),
        },
      });
    }

    // Sync user to marketing platforms
    if (this.orderGenerator.businessProfileId && this.orderGenerator.userId) {
      await this.fastify.queues[QUEUE_NAMES.MARKETING_SYNC_USER_TO_PLATFORMS].add(
        'sync-user-to-platforms',
        {
          userId: this.orderGenerator.userId,
          businessProfileId: this.orderGenerator.businessProfileId,
        }
      );
    }

    // Create order discount user association
    if (discountUser) {
      await this.fastify.prisma.orderDiscountUser.upsert({
        where: {
          orderId_discountUserId: {
            orderId: order.id,
            discountUserId: discountUser.id,
          },
        },
        create: {
          orderId: order.id,
          discountUserId: discountUser.id,
        },
        update: {},
      });
    }
  }

  /**
   * Marks the order as billable if any discount codes were used
   * Mirrors Rails: handle_order_discounts
   */
  private async handleOrderDiscounts(order: any, usedDiscounts: any[], discountCodes: string[]) {
    // Update order generator discount_code_used
    await this.fastify.prisma.shopifyOrder.update({
      where: { id: this.orderGenerator.id },
      data: {
        discountCodeUsed: discountCodes.length > 0,
      },
    });

    const orderDiscount = usedDiscounts.find((d) => d.initiatorType === 'Order');
    const walletDiscount = usedDiscounts.find((d) => d.initiatorType === 'WalletCard');

    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        staqDiscountUsed: true,
        usedDiscountIds: usedDiscounts.map((d) => d.id),
        walletDropWasRedeemed: !!walletDiscount,
        boostWasRedeemed: !!orderDiscount,
      },
    });

    // Mark discounts as expired if they have a user_id
    for (const discount of usedDiscounts) {
      if (discount.userId) {
        const discountService = new DiscountService(this.fastify);
        await discountService.markExpired(discount.id);
      }
    }
  }

  /**
   * Handle subscription orders with hard coded businesses
   * Mirrors Rails: handle_subscription_order
   */
  private async handleSubscriptionOrder(order: any) {
    const subscriptionBusinessIds = process.env.SUBSCRIPTION_BUSINESS_IDS?.split(',') || [];
    if (!subscriptionBusinessIds.includes(order.businessProfileId)) {
      return;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
    });

    const subscriptionVariantId = businessProfile?.settings?.subscriptionVariantId;
    if (!subscriptionVariantId) {
      return;
    }

    // Check if order contains subscription product
    const lineItems = this.orderGenerator.rawData.line_items || [];
    const variantLineItem = lineItems.find(
      (li: any) => li.variant_id === parseInt(subscriptionVariantId)
    );

    if (!variantLineItem) {
      return;
    }

    const boostRevenueCents = Money.fromAmount(parseFloat(variantLineItem.price)).cents;

    // Update order
    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        upsellRevenueCents: boostRevenueCents,
        boostWasPurchased: boostRevenueCents > 0,
        subscriptionProductWasPurchased: true,
      },
    });

    // Update shopify user is_subscription_user
    if (this.orderGenerator.userId && this.orderGenerator.businessProfileId) {
      const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
        where: { businessProfileId: this.orderGenerator.businessProfileId },
      });

      if (shopifyStore) {
        const shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
          where: {
            userId: this.orderGenerator.userId,
            shopifyStoreId: shopifyStore.id,
          },
        });

        if (shopifyUser) {
          await this.fastify.prisma.shopifyUser.update({
            where: { id: shopifyUser.id },
            data: { isSubscriptionUser: true },
          });
        }
      }
    }
  }

  /**
   * Checks if there is an upsell product associated with the order
   * Mirrors Rails: check_for_upsell_product
   */
  private async checkForUpsellProduct(order: any): Promise<boolean> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: this.orderGenerator.shopifyStoreId },
      include: {
        shopifyUpsellProduct: {
          include: {
            shopifyProduct: true,
          },
        },
      },
    });

    if (shopifyStore?.isSubscriptionStore) {
      return false;
    }

    const upsellProduct = shopifyStore?.shopifyUpsellProduct;
    if (!upsellProduct || !upsellProduct.isActive) {
      return false;
    }

    const itemsPurchased =
      this.orderGenerator.rawData.line_items?.map((li: any) => li.product_id) || [];

    if (!itemsPurchased.includes(upsellProduct.shopifyProduct.shopifyId)) {
      return false;
    }

    // Cancel and refund if they ONLY bought the upsell product
    if (
      itemsPurchased.length === 1 &&
      itemsPurchased[0] === upsellProduct.shopifyProduct.shopifyId
    ) {
      // Cancel order in Shopify
      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

      const orderGid = `gid://shopify/Order/${this.orderGenerator.shopifyId}`;
      await graphqlClient.orders.cancelOrder(orderGid, {
        reason: 'OTHER',
        refund: true,
        restock: true,
        notifyCustomer: true,
      });

      return false;
    }

    // Find purchased variant
    const variantIds =
      this.orderGenerator.rawData.line_items?.map((li: any) => li.variant_id) || [];
    const purchasedUpsellVariant = await this.fastify.prisma.shopifyUpsellProductVariant.findFirst(
      {
        where: {
          shopifyUpsellProductId: upsellProduct.id,
          shopifyVariantId: {
            in: variantIds.map((vid: number) => `gid://shopify/ProductVariant/${vid}`),
          },
        },
      }
    );

    // Calculate upsell revenue from Loot vendor products
    const lootLineItem = this.orderGenerator.rawData.line_items?.find(
      (li: any) => li.vendor === 'Loot'
    );
    const boostRevenueCents = lootLineItem
      ? Money.fromAmount(parseFloat(lootLineItem.price)).cents
      : 0;

    const boostWasPurchased = !!purchasedUpsellVariant;

    // Update order
    // Note: purchasedShopifyUpsellVariantId is Int in schema, but ShopifyUpsellProductVariant.id is String (UUID)
    // In Rails, this uses a custom relation. For now, we'll store null and handle lookup differently
    // TODO: Fix schema mismatch - either change Order.purchasedShopifyUpsellVariantId to String, or add a numeric ID field to ShopifyUpsellProductVariant
    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        upsellRevenueCents: boostRevenueCents,
        // purchasedShopifyUpsellVariantId: purchasedUpsellVariant?.id, // Type mismatch - Int vs String
        boostWasPurchased,
      },
    });

    return true;
  }

  /**
   * Checks if there is a subscription product associated with the order
   * Mirrors Rails: check_for_subscription_product
   */
  private async checkForSubscriptionProduct(order: any): Promise<boolean> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: this.orderGenerator.shopifyStoreId },
      include: {
        shopifyUpsellProduct: {
          include: {
            shopifyUpsellProductVariants: true,
          },
        },
      },
    });

    if (!shopifyStore?.isSubscriptionStore) {
      return false;
    }

    const lineItems = this.orderGenerator.rawData.line_items || [];

    // Check if user is already a subscription user
    let userIsSubscriptionUser = false;
    if (this.orderGenerator.userId) {
      const shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
        where: {
          userId: this.orderGenerator.userId,
          shopifyStoreId: shopifyStore.id,
        },
      });
      userIsSubscriptionUser = shopifyUser?.isSubscriptionUser || false;
    }

    const businessHasMultipleVariants =
      shopifyStore.shopifyUpsellProduct.shopifyUpsellProductVariants.length > 1;

    // Check for second subscription variant
    let secondarySubscriptionVariantId: string | null = null;
    let purchasedShopifyUpsellVariantId: string | null = null;

    if (userIsSubscriptionUser && businessHasMultipleVariants) {
      const secondVariant = shopifyStore.shopifyUpsellProduct.shopifyUpsellProductVariants.find(
        (v: any) => v.isSecondSubscription
      );
      if (secondVariant) {
        secondarySubscriptionVariantId = secondVariant.subscriptionVariantId;
        purchasedShopifyUpsellVariantId = secondVariant.id;
      }
    }

    let secondSubscriptionVariantLineItem = null;
    if (secondarySubscriptionVariantId) {
      secondSubscriptionVariantLineItem = lineItems.find(
        (li: any) => li.variant_id === parseInt(secondarySubscriptionVariantId!)
      );
    }

    // Check for first subscription variant if second not found
    let firstSubscriptionVariantLineItem = null;
    let primarySubscriptionVariantId: string | null = null;

    if (!secondSubscriptionVariantLineItem) {
      const firstVariant = shopifyStore.shopifyUpsellProduct.shopifyUpsellProductVariants.find(
        (v: any) => v.isFirstSubscription
      );
      primarySubscriptionVariantId =
        firstVariant?.subscriptionVariantId ||
        shopifyStore.shopifyUpsellProduct.subscriptionVariantId;

      if (primarySubscriptionVariantId) {
        firstSubscriptionVariantLineItem = lineItems.find(
          (li: any) => li.variant_id === parseInt(primarySubscriptionVariantId)
        );
        if (firstSubscriptionVariantLineItem && firstVariant) {
          purchasedShopifyUpsellVariantId = firstVariant.id;
        }
      }
    }

    if (!secondSubscriptionVariantLineItem && !firstSubscriptionVariantLineItem) {
      return false;
    }

    const variantLineItem = secondSubscriptionVariantLineItem || firstSubscriptionVariantLineItem;
    const boostRevenueCents = Money.fromAmount(parseFloat(variantLineItem.price)).cents;

    // Update order
    // Note: purchasedShopifyUpsellVariantId is Int in schema, but ShopifyUpsellProductVariant.id is String (UUID)
    // TODO: Fix schema mismatch
    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        upsellRevenueCents: boostRevenueCents,
        boostWasPurchased: boostRevenueCents > 0,
        subscriptionProductWasPurchased: true,
        // purchasedShopifyUpsellVariantId, // Type mismatch - Int vs String
        firstSubscriptionWasPurchased: !!firstSubscriptionVariantLineItem,
        secondSubscriptionWasPurchased: !!secondSubscriptionVariantLineItem,
      },
    });

    // Queue HandleSubscriptionVariantPurchaseWorker (delayed 2 minutes)
    if (this.orderGenerator.userId) {
      const shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
        where: {
          userId: this.orderGenerator.userId,
          shopifyStoreId: shopifyStore.id,
        },
      });

      if (shopifyUser && purchasedShopifyUpsellVariantId) {
        const delay = 2 * 60 * 1000; // 2 minutes
        await this.fastify.queues[QUEUE_NAMES.SHOPIFY_HANDLE_SUBSCRIPTION_VARIANT_PURCHASE]?.add(
          'handle-subscription-variant-purchase',
          {
            orderId: order.id,
            shopifyUserId: shopifyUser.id,
            shopifyUpsellProductVariantId: purchasedShopifyUpsellVariantId,
          },
          { delay }
        );
      }
    }

    return true;
  }

  /**
   * Queue a job to handle whatever is offered when the upsell product is purchased
   * Mirrors Rails: queue_upsell_product_offering_handler
   */
  private async queueUpsellProductOfferingHandler(order: any) {
    if (!order.userId) {
      return;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
    });

    if (!businessProfile) {
      return;
    }

    // Only queue if order was placed after business profile was created
    if (order.orderPlacedAt <= businessProfile.createdAt) {
      return;
    }

    await this.fastify.queues[QUEUE_NAMES.ORDER_UPSELL_PRODUCT_PURCHASED].add(
      'upsell-product-purchased',
      { orderId: order.id }
    );
  }

  /**
   * Check landing site for loot link
   * Mirrors Rails: check_landing_site
   */
  private async checkLandingSite(order: any) {
    const landingSite = this.orderGenerator.rawData.landing_site;
    if (!landingSite) {
      return;
    }

    const isLootLink = landingSite.includes('banneropen=true');

    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        userPurchasedFromLootLink: isLootLink,
      },
    });
  }

  /**
   * Check ignore for upsell take rate
   * Mirrors Rails: check_ignore_for_upsell_take_rate
   */
  private async checkIgnoreForUpsellTakeRate(order: any) {
    const shouldIgnore = await this.shouldIgnoreForUpsellTakeRate();
    await this.fastify.prisma.order.update({
      where: { id: order.id },
      data: {
        ignoreForUpsellTakeRate: shouldIgnore,
      },
    });
  }

  /**
   * Determine if order should be ignored for upsell take rate
   * Mirrors Rails: ignore_for_upsell_take_rate?
   */
  private async shouldIgnoreForUpsellTakeRate(): Promise<boolean> {
    const sourceName = this.orderGenerator.rawData.source_name;
    if (sourceName === 'demo') {
      return false;
    }

    // If one of our discount codes was used, consider for take rate
    if (await this.lootDiscountUsed()) {
      return false;
    }

    const businessProfileId = this.orderGenerator.businessProfileId;

    // Special case for Cuts Clothing (ID: 156)
    if (businessProfileId === '156') {
      const specialSources = ['158139842561', '426072'];
      if (specialSources.includes(sourceName)) {
        return false;
      }
    }

    // Special case for Business Profile 201 - Include Hydrogen source
    if (businessProfileId === '201') {
      if (sourceName === '589926') {
        return false;
      }
    }

    // Don't consider for take rate from other sources than the shopify store
    if (sourceName !== 'web') {
      return true;
    }

    // Consider for take rate for businesses that are doing subscription testing
    const subscriptionBusinessIds = process.env.SUBSCRIPTION_BUSINESS_IDS?.split(',') || [];
    if (subscriptionBusinessIds.includes(businessProfileId || '')) {
      return false;
    }

    // Don't consider for take rate for first time customers only stores if the customer is not a first time customer
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: this.orderGenerator.shopifyStoreId },
    });

    if (shopifyStore?.firstTimeCustomersOnly) {
      const customerId = this.orderGenerator.rawData.customer?.id;
      if (customerId) {
        const shopifyStoreService = new ShopifyStoreService(this.fastify);
        const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);
        const customerData = await graphqlClient.customers.getCustomerOrderCountById(customerId);
        const numberOfOrders =
          customerData.data?.customer?.numberOfOrders || 0;
        if (numberOfOrders > 1) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Check if loot discount was used
   * Mirrors Rails: loot_discount_used?
   */
  private async lootDiscountUsed(): Promise<boolean> {
    const discountCodes =
      this.orderGenerator.rawData.discount_codes?.map((dc: any) => dc.code) || [];
    if (discountCodes.length === 0) {
      return false;
    }

    const discount = await this.fastify.prisma.discount.findFirst({
      where: {
        businessProfileId: this.orderGenerator.businessProfileId!,
        discountCode: { in: discountCodes },
      },
    });

    return !!discount;
  }
}

