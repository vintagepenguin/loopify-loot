import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';

const logger = buildLogger();

/**
 * Sync webhooks for a specific store
 * Mirrors Rails: ShopifyWorkers::SyncWebhooksForStoreWorker
 */
export async function syncWebhooksForStoreWorker(job: Job) {
  const { shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing sync webhooks for store');

  try {
    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found');
      return;
    }

    // Create a minimal fastify-like object for the service
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const shopifyStoreService = new ShopifyStoreService(fastifyContext);

    // Perform webhook sync
    await shopifyStoreService.syncWebhooks(shopifyStore);

    logger.info({ jobId: job.id, shopifyStoreId }, 'Successfully synced webhooks for store');

    return { status: 'success', shopifyStoreId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error syncing webhooks for store'
    );
    throw error;
  }
}

