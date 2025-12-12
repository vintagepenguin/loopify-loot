/**
 * Handle Subscription Variant Purchase Worker
 * Mirrors Rails: HandleSubscriptionVariantPurchaseWorker
 * Handles subscription variant purchases and creates subscription discounts
 */

import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { SubscriptionsDiscountService } from '../../services/subscriptions/discountService.service';

const logger = buildLogger();

/**
 * Handle subscription variant purchase
 * Queue: staqback
 */
export async function handleSubscriptionVariantPurchaseWorker(job: Job) {
  const { orderId, shopifyUserId, shopifyUpsellProductVariantId } = job.data;

  logger.info(
    { jobId: job.id, orderId, shopifyUserId, shopifyUpsellProductVariantId },
    'Processing subscription variant purchase'
  );

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        businessProfile: {
          include: {
            shopifyStore: true,
          },
        },
      },
    });

    if (!order) {
      logger.warn({ orderId }, 'Order not found');
      return;
    }

    // Check if order is from a subscription store
    const businessProfile = order.businessProfile;
    if (!businessProfile?.shopifyStore?.isSubscriptionStore) {
      return;
    }

    const shopifyUser = await prisma.shopifyUser.findUnique({
      where: { id: shopifyUserId },
    });

    if (!shopifyUser) {
      logger.warn({ shopifyUserId }, 'Shopify user not found');
      return;
    }

    const shopifyUpsellProductVariant = await prisma.shopifyUpsellProductVariant.findUnique({
      where: { id: shopifyUpsellProductVariantId },
    });

    // Check if variant has subscription_variant_id or business has subscription_variant_id
    const hasSubscriptionVariant =
      shopifyUpsellProductVariant?.subscriptionVariantId ||
      businessProfile.shopifyStore?.shopifyUpsellProduct?.subscriptionVariantId;

    if (!hasSubscriptionVariant) {
      return;
    }

    // Update shopify user subscription flags
    if (shopifyUpsellProductVariant?.isSecondSubscription) {
      await prisma.shopifyUser.update({
        where: { id: shopifyUserId },
        data: { hasSecondSubscription: true },
      });
    } else {
      await prisma.shopifyUser.update({
        where: { id: shopifyUserId },
        data: { hasFirstSubscription: true },
      });
    }

    // Create subscription discounts
    const fastify = (job as any).fastify;
    const subscriptionsService = new SubscriptionsDiscountService(fastify);

    try {
      await subscriptionsService.createTwentyPercentOffDiscount(order);
    } catch (error) {
      logger.error(
        {
          error: error instanceof Error ? error.message : error,
          orderId,
        },
        'Error creating 20% off discount for subscription'
      );
    }

    try {
      await subscriptionsService.createFreeShippingDiscount(order);
    } catch (error) {
      logger.error(
        {
          error: error instanceof Error ? error.message : error,
          orderId,
        },
        'Error creating free shipping discount for subscription'
      );
    }

    logger.info(
      { jobId: job.id, orderId, shopifyUserId },
      'Successfully processed subscription variant purchase'
    );

    return { status: 'success', orderId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        orderId,
        shopifyUserId,
        shopifyUpsellProductVariantId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing subscription variant purchase'
    );
    throw error;
  }
}

