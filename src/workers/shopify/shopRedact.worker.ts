import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle shop/redact webhook (GDPR)
 * Mirrors Rails: ShopifyWorkers::ShopRedactWorker
 * Note: Rails implementation is commented out to save data
 */
export async function shopRedactWorker(job: Job) {
  const { shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify shop redact webhook');

  try {
    // Note: Rails implementation is commented out to save data
    // Following the same pattern - do not delete data
    // If GDPR redaction is required, implement carefully with proper data deletion

    logger.info({ jobId: job.id, shopifyStoreId }, 'Shop redact webhook received (no action taken per Rails implementation)');

    return { status: 'success', shopifyStoreId, note: 'No data deleted per implementation' };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing shop redact webhook'
    );
    // Don't throw - GDPR redaction should not fail silently
    return { status: 'error', shopifyStoreId };
  }
}

