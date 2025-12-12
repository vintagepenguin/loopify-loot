import { Job } from 'bullmq';
import { logger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';

/**
 * Handle orders/fulfilled webhook
 * Note: This is handled in the webhook handler, but we may need a worker for additional processing
 * Mirrors Rails: ShopifyWorkers::FulfillOrderWorker (called from webhook handler)
 */
export async function orderFulfilledWorker(job: Job) {
  const { orderId, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, orderId, shopifyStoreId }, 'Processing Shopify order fulfilled webhook');

  try {
    // Find shopify order
    const shopifyOrder = await prisma.shopifyOrder.findFirst({
      where: {
        shopifyId: String(orderId),
        shopifyStoreId,
      },
      include: {
        order: true,
      },
    });

    if (!shopifyOrder) {
      logger.warn({ orderId, shopifyStoreId }, 'Shopify order not found for fulfilled webhook');
      return;
    }

    // Update order fulfilled flag if not already set
    if (shopifyOrder.order && !shopifyOrder.order.fulfilled) {
      await prisma.order.update({
        where: { id: shopifyOrder.orderId },
        data: { fulfilled: true },
      });
    }

    // Queue fulfill upsell product worker
    const fastify = (job as any).fastify;
    if (fastify) {
      await fastify.queues[QUEUE_NAMES.SHOPIFY_FULFILL_UPSELL_PRODUCT].add('fulfill-upsell-product', {
        shopifyOrderId: shopifyOrder.id,
      });
    }

    logger.info({ jobId: job.id, orderId, shopifyStoreId }, 'Successfully processed order fulfilled webhook');

    return { status: 'success', orderId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        orderId,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing order fulfilled webhook'
    );
    throw error;
  }
}

