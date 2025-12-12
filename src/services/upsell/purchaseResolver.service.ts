/**
 * Upsell Purchase Resolver Service
 * Mirrors Rails: Upsell::PurchaseResolver
 * Resolves the purchase of an upsell product and issues offerings
 */

import { FastifyInstance } from 'fastify';
import { BusinessProfileService } from '../../modules/businessProfile/businessProfile.service';
import { ShopifyUpsellProductService } from '../../modules/shopifyUpsellProduct/shopifyUpsellProduct.service';
import { ShopifyUserService } from '../../modules/shopifyUser/shopifyUser.service';
import { QUEUE_NAMES } from '../../config/constants';
import { addDays } from '../../utils/dateHelpers';
import { Money } from '../../utils/money';

export interface PurchaseResolverParams {
  shopifyUpsellProduct: any;
  order: any;
}

export class PurchaseResolverService {
  private shopifyUpsellProduct: any;
  private order: any;
  private discount: any;
  private shopifyUpsellProductVariant: any;

  constructor(
    private fastify: FastifyInstance,
    params: PurchaseResolverParams
  ) {
    this.shopifyUpsellProduct = params.shopifyUpsellProduct;
    this.order = params.order;
    this.shopifyUpsellProductVariant = params.order.purchasedShopifyUpsellVariant;
  }

  /**
   * Initialize the resolver and find existing discount
   */
  async initialize() {
    // Find discount by initiator (order)
    this.discount = await this.fastify.prisma.discount.findFirst({
      where: {
        initiatorId: this.order.id,
        initiatorType: 'Order',
      },
    });
  }

  /**
   * Issues upsell offerings for the user who placed the order
   * Mirrors Rails: issue_upsell_offerings
   */
  async issueUpsellOfferings() {
    await this.initialize();

    // Get shopify user
    const shopifyUserService = new ShopifyUserService(this.fastify);
    const shopifyUser = await this.getShopifyUser();

    // Issue store credit discount if needed
    if (
      !this.discount &&
      (this.shopifyUpsellProductVariant?.creditBackPerk?.enabled ||
        (await this.shouldIssueCreditBack()))
    ) {
      await this.issueStoreCreditDiscount();
    }

    // Handle subscription variant logic
    const isSubscriptionUser = await this.checkSubscriptionUser();

    // Update shopify user
    if (shopifyUser) {
      const shopifyUserParams: any = {
        firstTimeUpsellPurchaseComplete: true,
        isSubscriptionUser,
      };

      // Set VIP expiration if configured
      if (this.shopifyUpsellProduct.vipMemberDurationDays) {
        const vipExpiresAt = addDays(
          new Date(),
          this.shopifyUpsellProduct.vipMemberDurationDays
        );
        shopifyUserParams.vipExpiresAt = vipExpiresAt;
      }

      await this.fastify.prisma.shopifyUser.update({
        where: { id: shopifyUser.id },
        data: shopifyUserParams,
      });
    }

    // Send email to user
    const upsellProductService = new ShopifyUpsellProductService(this.fastify);
    const user = await this.fastify.prisma.user.findUnique({
      where: { id: this.order.userId },
    });

    if (user?.email) {
      await upsellProductService.sendEmail(this.shopifyUpsellProduct, {
        email: user.email,
        discount: this.discount,
        shopifyUpsellProductVariant: this.shopifyUpsellProductVariant,
      });
    }

    // Queue subscription status workers
    if (shopifyUser) {
      if (this.shopifyUpsellProductVariant?.isFirstSubscription) {
        const delay = 31 * 24 * 60 * 60 * 1000; // 31 days
        await this.fastify.queues[QUEUE_NAMES.SHOPIFY_CHECK_USER_SUBSCRIPTION_STATUS]?.add(
          'check-subscription-status',
          { shopifyUserId: shopifyUser.id },
          { delay }
        );
      }

      if (this.shopifyUpsellProductVariant?.isSecondSubscription) {
        const delay = 31 * 24 * 60 * 60 * 1000; // 31 days
        await this.fastify.queues[QUEUE_NAMES.SHOPIFY_CHECK_USER_SECOND_SUBSCRIPTION_STATUS]?.add(
          'check-second-subscription-status',
          { shopifyUserId: shopifyUser.id },
          { delay }
        );
      }
    }

    // Record perks at the time of purchase
    if (this.shopifyUpsellProductVariant?.perks) {
      await this.fastify.prisma.order.update({
        where: { id: this.order.id },
        data: {
          boostPerksAtTimeOfOrder: this.shopifyUpsellProductVariant.perks,
        },
      });
    }
  }

  /**
   * Get shopify user for the order
   */
  private async getShopifyUser() {
    if (!this.order.userId || !this.order.businessProfileId) {
      return null;
    }

    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId: this.order.businessProfileId },
    });

    if (!shopifyStore) {
      return null;
    }

    return this.fastify.prisma.shopifyUser.findFirst({
      where: {
        userId: this.order.userId,
        shopifyStoreId: shopifyStore.id,
      },
    });
  }

  /**
   * Check if credit back should be issued
   * Mirrors Rails: shopify_upsell_product.issue_credit_back?(order)
   */
  private async shouldIssueCreditBack(): Promise<boolean> {
    // This logic would be in ShopifyUpsellProduct model
    // For now, check if credit_boost is set
    return !!this.shopifyUpsellProduct.creditBoostCents;
  }

  /**
   * Check if user is a subscription user
   */
  private async checkSubscriptionUser(): Promise<boolean> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId: this.order.businessProfileId },
    });

    if (!shopifyStore?.isSubscriptionStore) {
      return false;
    }

    const subscriptionVariantId =
      this.shopifyUpsellProductVariant?.subscriptionVariantId ||
      this.shopifyUpsellProduct.subscriptionVariantId;

    if (!subscriptionVariantId) {
      return false;
    }

    // Check order generator raw data for subscription variant
    // order.shopifyOrderId references ShopifyOrder.shopifyId (not id)
    // So we need to find by shopifyId
    if (!this.order.shopifyOrderId) {
      return false;
    }
    
    const orderGenerator = await this.fastify.prisma.shopifyOrder.findFirst({
      where: { shopifyId: this.order.shopifyOrderId },
    });

    if (!orderGenerator?.rawData) {
      return false;
    }

    const rawData = orderGenerator.rawData as any;
    const lineItems = rawData.line_items || [];
    const subscriptionVariantLineItem = lineItems.find(
      (li: any) => li.variant_id === parseInt(subscriptionVariantId)
    );

    return !!subscriptionVariantLineItem;
  }

  /**
   * Issue store credit discount
   * Mirrors Rails: issue_store_credit_discount (private method)
   */
  private async issueStoreCreditDiscount() {
    // Use variant if available, otherwise use base product
    const upsellProduct = this.shopifyUpsellProductVariant || this.shopifyUpsellProduct;

    // Get discount amount (variants use discount_amount, base uses credit_boost)
    const discountAmountCents =
      upsellProduct.discountAmountCents || this.shopifyUpsellProduct.creditBoostCents;

    if (!discountAmountCents) {
      return;
    }

    // Calculate available_at date
    let availableAt: Date;
    if (
      upsellProduct.fixedDiscountStartDate &&
      new Date(upsellProduct.fixedDiscountStartDate) > new Date()
    ) {
      availableAt = new Date(upsellProduct.fixedDiscountStartDate);
    } else if (upsellProduct.discountIssuanceCustomIntervalDays) {
      availableAt = addDays(
        new Date(this.order.orderPlacedAt),
        upsellProduct.discountIssuanceCustomIntervalDays
      );
    } else {
      availableAt = new Date(this.order.orderPlacedAt);
    }

    // Calculate expires_at
    const expiresAt = addDays(
      availableAt,
      upsellProduct.discountExpirationIntervalDays || 30
    );

    // Get discount advanced settings
    const discountAdvancedSettings = upsellProduct.discountAdvancedSettings || {};

    // Get user object for discount creation
    const user = this.order.user || await this.fastify.prisma.user.findUnique({
      where: { id: this.order.userId },
    });

    if (!user) {
      this.fastify.log.warn({ orderId: this.order.id }, 'User not found for discount creation');
      return;
    }

    // Build discount params
    // Rails passes: initiator: order, users: [order.user]
    const discountParams = {
      airdropped: false,
      amount: discountAmountCents ? Money.fromCents(discountAmountCents) : undefined,
      orderPercentage: upsellProduct.discountPercentage,
      initiator: this.order, // Pass order object as initiator
      users: [user], // Pass user objects array
      combinesWith: discountAdvancedSettings.combines_with || {},
      minimumPurchaseRequirements:
        discountAdvancedSettings.minimum_purchase_requirements || {},
      availableAt,
      expiresAt,
      discountType: upsellProduct.discountType || 'fixed_amount',
    };

    // Generate discount using BusinessProfile service
    const businessProfileService = new BusinessProfileService(this.fastify);
    this.discount = await businessProfileService.generateDiscount(
      this.order.businessProfileId,
      discountParams
    );
  }
}

