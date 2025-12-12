import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';

const logger = buildLogger();

/**
 * Handle customers/update webhook
 * Mirrors Rails: ShopifyWorkers::UserUpdateWorker
 */
export async function userUpdateWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify user update webhook');

  try {
    // Parse customer JSON if it's a string
    const customerData = typeof body === 'string' ? JSON.parse(body) : body;

    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for user update webhook');
      return;
    }

    // Create a minimal fastify-like object for the service
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const shopifyStoreService = new ShopifyStoreService(fastifyContext);

    // Sync the user
    await shopifyStoreService.syncUser(shopifyStore, customerData);

    logger.info({ jobId: job.id, shopifyStoreId, customerId: customerData.id }, 'Successfully processed user update webhook');

    return { status: 'success', customerId: customerData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing user update webhook'
    );
    // Retry on error (matching Rails behavior)
    throw error;
  }
}

