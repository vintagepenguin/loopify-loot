import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyCollectionService } from '../../modules/shopifyCollection/shopifyCollection.service';

const logger = buildLogger();

/**
 * Handle collections/create and collections/update webhooks
 * Mirrors Rails: ShopifyWorkers::CollectionUpdateWorker
 */
export async function collectionUpdateWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify collection update webhook');

  try {
    // Parse collection JSON if it's a string
    const collectionData = typeof body === 'string' ? JSON.parse(body) : body;

    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for collection update webhook');
      return;
    }

    // Create a minimal fastify-like object for the service
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const shopifyCollectionService = new ShopifyCollectionService(fastifyContext);

    // Create or update collection from API response
    await shopifyCollectionService.createOrUpdateFromApi(collectionData, shopifyStore);

    logger.info({ jobId: job.id, shopifyStoreId, collectionId: collectionData.id }, 'Successfully processed collection update webhook');

    return { status: 'success', collectionId: collectionData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing collection update webhook'
    );
    throw error;
  }
}

