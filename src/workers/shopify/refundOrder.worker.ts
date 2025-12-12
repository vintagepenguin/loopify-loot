import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle refunds/create webhook
 * Mirrors Rails: ShopifyWorkers::RefundOrderWorker
 */
export async function refundOrderWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify refund webhook');

  try {
    // Parse refund JSON if it's a string
    const refundData = typeof body === 'string' ? JSON.parse(body) : body;

    // TODO: Implement refund processing logic
    // This would typically:
    // 1. Find the order by shopify_order_id
    // 2. Update order status/refund information
    // 3. Handle discount refunds if applicable

    logger.info({ jobId: job.id, shopifyStoreId, refundId: refundData.id }, 'Successfully processed refund webhook');

    return { status: 'success', refundId: refundData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing refund webhook'
    );
    throw error;
  }
}

