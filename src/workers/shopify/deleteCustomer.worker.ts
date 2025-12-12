import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle customers/delete webhook
 * Mirrors Rails: ShopifyWorkers::DeleteCustomerWorker
 */
export async function deleteCustomerWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify customer delete webhook');

  try {
    // Parse customer JSON if it's a string
    const customerData = typeof body === 'string' ? JSON.parse(body) : body;

    // Find shopify user by shopify_id and shopify_store_id
    const shopifyUser = await prisma.shopifyUser.findFirst({
      where: {
        shopifyId: String(customerData.id),
        shopifyStoreId,
      },
    });

    if (!shopifyUser) {
      logger.warn({ shopifyStoreId, customerId: customerData.id }, 'Shopify user not found for deletion');
      return;
    }

    // Delete the shopify user
    await prisma.shopifyUser.delete({
      where: { id: shopifyUser.id },
    });

    logger.info({ jobId: job.id, shopifyStoreId, customerId: customerData.id }, 'Successfully deleted Shopify user');

    return { status: 'success', customerId: customerData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing customer delete webhook'
    );
    throw error;
  }
}

