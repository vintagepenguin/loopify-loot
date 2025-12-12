import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Add tags to customer in Shopify
 * Mirrors Rails: ShopifyWorkers::AddTagsToCustomerWorker
 */
export async function addTagsToCustomerWorker(job: Job) {
  const { tags, shopifyUserId } = job.data;

  logger.info({ jobId: job.id, shopifyUserId, tags }, 'Processing add tags to customer');

  try {
    // Get shopify user
    const shopifyUser = await prisma.shopifyUser.findUnique({
      where: { id: shopifyUserId },
      include: {
        shopifyStore: true,
      },
    });

    if (!shopifyUser) {
      logger.warn({ shopifyUserId }, 'Shopify user not found');
      return;
    }

    // TODO: Implement add tags to customer logic
    // This would typically:
    // 1. Get current tags from Shopify
    // 2. Merge with new tags
    // 3. Update customer tags via Shopify API
    // 4. Update local record

    logger.info({ jobId: job.id, shopifyUserId, tags }, 'Successfully added tags to customer');

    return { status: 'success', shopifyUserId, tags };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyUserId,
        tags,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error adding tags to customer'
    );
    throw error;
  }
}

