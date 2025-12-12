import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';
import { ShopifyOrderService } from '../../modules/shopifyOrder/shopifyOrder.service';

const logger = buildLogger();

/**
 * Handle orders/updated webhook
 * Mirrors Rails: ShopifyWorkers::OrderUpdateWorker
 */
export async function orderUpdateWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify order update webhook');

  try {
    // Parse order JSON if it's a string
    const orderData = typeof body === 'string' ? JSON.parse(body) : body;

    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for order update webhook');
      return;
    }

    // Create a minimal fastify-like object for the service
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const shopifyOrderService = new ShopifyOrderService(fastifyContext);

    // Find existing shopify order
    const shopifyOrder = await prisma.shopifyOrder.findFirst({
      where: {
        shopifyId: String(orderData.id),
        shopifyStoreId,
      },
    });

    if (shopifyOrder) {
      // Update existing order
      await shopifyOrderService.updateWithApiResponse(shopifyOrder.id, orderData);
    } else {
      // Missed or didn't get the paid webhook, so make the order now
      const shopifyStoreService = new ShopifyStoreService(fastifyContext);
      await shopifyStoreService.syncOrder(shopifyStore, orderData, 'webhook');
    }

    logger.info({ jobId: job.id, shopifyStoreId, orderId: orderData.id }, 'Successfully processed order update webhook');

    return { status: 'success', orderId: orderData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing order update webhook'
    );
    throw error;
  }
}

