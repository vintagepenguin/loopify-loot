import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle customers/redact webhook (GDPR)
 * Mirrors Rails: ShopifyWorkers::CustomerRedactWorker
 */
export async function customerRedactWorker(job: Job) {
  const { customerId, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, customerId, shopifyStoreId }, 'Processing Shopify customer redact webhook');

  try {
    // Find shopify user
    const shopifyUser = await prisma.shopifyUser.findFirst({
      where: {
        shopifyId: String(customerId),
        shopifyStoreId,
      },
      include: {
        user: true,
      },
    });

    if (shopifyUser) {
      // Redact first name
      await prisma.shopifyUser.update({
        where: { id: shopifyUser.id },
        data: { firstName: null },
      });

      // Redact email from orders if user exists
      if (shopifyUser.userId) {
        await prisma.order.updateMany({
          where: { userId: shopifyUser.userId },
          data: { email: null },
        });
      }
    }

    logger.info({ jobId: job.id, customerId, shopifyStoreId }, 'Successfully processed customer redact webhook');

    return { status: 'success', customerId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        customerId,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing customer redact webhook'
    );
    // Don't throw - GDPR redaction should not fail silently but also shouldn't crash
    return { status: 'error', customerId };
  }
}

