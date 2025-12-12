import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle app/uninstalled webhook
 * Mirrors Rails: ShopifyWorkers::AppUninstalledWorker
 */
export async function appUninstalledWorker(job: Job) {
  const { shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify app uninstalled webhook');

  try {
    // Get shopify store with business profile
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for app uninstalled webhook');
      return;
    }

    // Update business profile to mark app as uninstalled
    await prisma.businessProfile.update({
      where: { id: shopifyStore.businessProfileId },
      data: { installedApp: false },
    });

    logger.info({ jobId: job.id, shopifyStoreId }, 'Successfully processed app uninstalled webhook');

    return { status: 'success', shopifyStoreId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing app uninstalled webhook'
    );
    throw error;
  }
}

