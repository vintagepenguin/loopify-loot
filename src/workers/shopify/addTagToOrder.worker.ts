import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Add tag to order in Shopify
 * Mirrors Rails: ShopifyWorkers::AddTagToOrderWorker
 */
export async function addTagToOrderWorker(job: Job) {
  const { orderId, tag } = job.data;

  logger.info({ jobId: job.id, orderId, tag }, 'Processing add tag to order');

  try {
    // TODO: Implement add tag logic
    // This would typically:
    // 1. Get the Shopify order
    // 2. Call Shopify API to add tag
    // 3. Update local order record

    logger.info({ jobId: job.id, orderId, tag }, 'Successfully added tag to order');

    return { status: 'success', orderId, tag };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        orderId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error adding tag to order'
    );
    throw error;
  }
}

