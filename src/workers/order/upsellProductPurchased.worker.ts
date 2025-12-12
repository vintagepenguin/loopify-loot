import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';

const logger = buildLogger();

/**
 * Handle upsell product purchase
 * Mirrors Rails: UpsellProductPurchasedWorker
 * Queue: Critical
 */
export async function upsellProductPurchasedWorker(job: Job) {
  const { orderId } = job.data;

  logger.info({ jobId: job.id, orderId }, 'Processing upsell product purchased');

  try {
    // Get order with relations
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        orderGenerator: true,
        businessProfile: {
          include: {
            shopifyStore: {
              include: {
                shopifyUpsellProduct: true,
              },
            },
          },
        },
        user: true,
      },
    });

    // Load purchased variant if it exists
    let purchasedShopifyUpsellVariant = null;
    if (order?.purchasedShopifyUpsellVariantId) {
      try {
        // Note: purchasedShopifyUpsellVariantId is Int, but ShopifyUpsellProductVariant.id is String (UUID)
        // Try to find by converting to string, or use a different lookup method
        purchasedShopifyUpsellVariant = await prisma.shopifyUpsellProductVariant.findFirst({
          where: {
            id: String(order.purchasedShopifyUpsellVariantId),
          },
        });
      } catch (error) {
        // If lookup fails, continue without variant
        logger.debug({ error, purchasedShopifyUpsellVariantId: order.purchasedShopifyUpsellVariantId }, 'Could not load purchased variant');
      }
    }

    if (!order) {
      logger.warn({ orderId }, 'Order not found');
      return;
    }

    // Skip if creation source is 'demo'
    if (order.orderGenerator?.creationSource === 'demo') {
      return;
    }

    const upsellProduct = order.businessProfile?.shopifyStore?.shopifyUpsellProduct;
    if (!upsellProduct) {
      logger.warn({ orderId }, 'Upsell product not found');
      return;
    }

    // Use PurchaseResolver to handle upsell offerings
    const fastify = (job as any).fastify;
    const { PurchaseResolverService } = await import('../../services/upsell/purchaseResolver.service');
    const purchaseResolver = new PurchaseResolverService(fastify, {
      shopifyUpsellProduct: upsellProduct,
      order: {
        ...order,
        purchasedShopifyUpsellVariant: purchasedShopifyUpsellVariant,
      },
    });
    await purchaseResolver.issueUpsellOfferings();

    // Sync user to marketing platforms
    if (fastify && order.businessProfileId && order.userId) {
      await fastify.queues[QUEUE_NAMES.MARKETING_SYNC_USER_TO_PLATFORMS].add(
        'sync-user-to-platforms',
        {
          userId: order.userId,
          businessProfileId: order.businessProfileId,
        }
      );
    }

    // TODO: Handle upsell purchase custom event creation
    // order.business_profile.handle_upsell_purchase_custom_event_creation(order:)

    // Add tag to order (delayed by 5 minutes)
    if (order.shopifyOrderId && fastify) {
      const delay = 5 * 60 * 1000; // 5 minutes
      await fastify.queues[QUEUE_NAMES.SHOPIFY_ADD_TAG_TO_ORDER].add(
        'add-tag-to-order',
        {
          tag: 'loot_product_purchased',
          shopifyOrderId: order.shopifyOrderId,
        },
        { delay }
      );
    }

    // Add tags to customer (delayed by 5 minutes)
    if (order.userId && order.businessProfileId && fastify) {
      const shopifyUser = await prisma.shopifyUser.findFirst({
        where: {
          userId: order.userId,
          businessProfileId: order.businessProfileId,
        },
      });

      if (shopifyUser) {
        const delay = 5 * 60 * 1000; // 5 minutes
        const today = new Date().toISOString().split('T')[0];
        await fastify.queues[QUEUE_NAMES.SHOPIFY_ADD_TAGS_TO_CUSTOMER].add(
          'add-tags-to-customer',
          {
            tags: ['loot_product_purchased', `loot_product_purchased_at_${today}`],
            shopifyUserId: shopifyUser.id,
          },
          { delay }
        );
      }
    }

    logger.info({ jobId: job.id, orderId }, 'Successfully processed upsell product purchased');

    return { status: 'success', orderId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        orderId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing upsell product purchased'
    );
    throw error;
  }
}

