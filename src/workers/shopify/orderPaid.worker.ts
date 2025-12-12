import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';

const logger = buildLogger();

/**
 * Handle orders/paid webhook
 * Mirrors Rails: ShopifyWorkers::OrderPaidWorker
 * Rails: shopify_store.sync_order(JSON.parse(order_json_string), creation_source: 'webhook')
 */
export async function orderPaidWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify order paid webhook');

  try {
    // Parse order JSON if it's a string
    const orderData = typeof body === 'string' ? JSON.parse(body) : body;

    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for order paid webhook');
      return;
    }

    // Create a minimal fastify-like object for the service
    // Workers run in separate process, so we create a minimal context
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const shopifyStoreService = new ShopifyStoreService(fastifyContext);

    // Sync the order with creation_source: 'webhook'
    await shopifyStoreService.syncOrder(shopifyStore, orderData, 'webhook');

    logger.info({ jobId: job.id, shopifyStoreId, orderId: orderData.id }, 'Successfully processed order paid webhook');

    return { status: 'success', orderId: orderData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing order paid webhook'
    );
    throw error;
  }
}

