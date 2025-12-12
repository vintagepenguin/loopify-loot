import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle collections/delete webhook
 * Mirrors Rails: ShopifyWorkers::DeleteCollectionWorker
 */
export async function deleteCollectionWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify collection delete webhook');

  try {
    // Parse collection JSON if it's a string
    const collectionData = typeof body === 'string' ? JSON.parse(body) : body;

    // Find shopify collection by shopify_id and shopify_store_id
    const shopifyCollection = await prisma.shopifyCollection.findFirst({
      where: {
        shopifyId: String(collectionData.id),
        shopifyStoreId,
      },
    });

    if (!shopifyCollection) {
      logger.warn({ shopifyStoreId, collectionId: collectionData.id }, 'Shopify collection not found for deletion');
      return;
    }

    // Delete the collection
    await prisma.shopifyCollection.delete({
      where: { id: shopifyCollection.id },
    });

    logger.info({ jobId: job.id, shopifyStoreId, collectionId: collectionData.id }, 'Successfully deleted Shopify collection');

    return { status: 'success', collectionId: collectionData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing collection delete webhook'
    );
    throw error;
  }
}

