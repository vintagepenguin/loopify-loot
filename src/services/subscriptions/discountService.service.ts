/**
 * Subscriptions Discount Service
 * Mirrors Rails: Subscriptions::DiscountService
 * Creates subscription-related discounts for subscription variant purchases
 */

import { FastifyInstance } from 'fastify';
import { DiscountService } from '../../modules/discount/discount.service';

// Subscription business IDs: stancedco(105), revvedsupply(123), & justmenacing(104)
export const SUBSCRIPTION_BUSINESS_IDS = [105, 123, 104];

export class SubscriptionsDiscountService {
  constructor(private fastify: FastifyInstance) {}

  /**
   * Create a 20% off discount for subscription variant purchase
   * Mirrors Rails: create_twenty_percent_off_discount
   * @param order Order object
   * @returns Created discount
   */
  async createTwentyPercentOffDiscount(order: any) {
    const discountService = new DiscountService(this.fastify);

    // Get user and business profile objects (Rails passes objects, not IDs)
    const user = order.user || await this.fastify.prisma.user.findUnique({
      where: { id: order.userId },
    });
    const businessProfile = order.businessProfile || await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
    });

    if (!user || !businessProfile) {
      throw new Error('User or BusinessProfile not found for discount creation');
    }

    // Calculate expires_at (1 month from order placed date)
    // Rails uses: order.order_placed_at + 1.month
    const orderPlacedAt = order.orderPlacedAt || new Date();
    const expiresAt = new Date(orderPlacedAt);
    expiresAt.setMonth(expiresAt.getMonth() + 1);

    const discountParams = {
      order_id_for_boost_purchased: order.id,
      users: [user], // Pass user objects, not IDs (Rails: [order.user])
      user_id: order.userId,
      discount_type: 'percentage',
      order_percentage: 20,
      available_at: new Date(),
      expires_at: expiresAt,
      business_profile: businessProfile, // Pass business profile object, not ID (Rails: order.business_profile)
      combines_with: {
        product_discounts: true,
        order_discounts: true,
        shipping_discounts: true,
      },
      is_from_subscription_variant_purchase: true,
      unlimited_use: true, // Note: This is used in discount create flow but not stored
    };

    return discountService.create(discountParams);
  }

  /**
   * Create a free shipping discount for subscription variant purchase
   * Mirrors Rails: create_free_shipping_discount
   * @param order Order object
   * @returns Created discount
   */
  async createFreeShippingDiscount(order: any) {
    const discountService = new DiscountService(this.fastify);

    // Get user and business profile objects (Rails passes objects, not IDs)
    const user = order.user || await this.fastify.prisma.user.findUnique({
      where: { id: order.userId },
    });
    const businessProfile = order.businessProfile || await this.fastify.prisma.businessProfile.findUnique({
      where: { id: order.businessProfileId },
    });

    if (!user || !businessProfile) {
      throw new Error('User or BusinessProfile not found for discount creation');
    }

    // Calculate expires_at (1 month from order placed date)
    // Rails uses: order.order_placed_at + 1.month
    const orderPlacedAt = order.orderPlacedAt || new Date();
    const expiresAt = new Date(orderPlacedAt);
    expiresAt.setMonth(expiresAt.getMonth() + 1);

    const discountParams = {
      order_id_for_boost_purchased: order.id,
      users: [user], // Pass user objects, not IDs (Rails: [order.user])
      user_id: order.userId,
      discount_type: 'free_shipping',
      order_percentage: 100,
      available_at: new Date(),
      expires_at: expiresAt,
      business_profile: businessProfile, // Pass business profile object, not ID (Rails: order.business_profile)
      combines_with: {
        product_discounts: true,
        order_discounts: true,
        shipping_discounts: true,
      },
      is_from_subscription_variant_purchase: true,
      unlimited_use: true, // Note: This is used in discount create flow but not stored
    };

    return discountService.create(discountParams);
  }
}

