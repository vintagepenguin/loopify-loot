import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle products/delete webhook
 * Mirrors Rails: ShopifyWorkers::DeleteProductWorker
 */
export async function deleteProductWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify product delete webhook');

  try {
    // Parse product JSON if it's a string
    const productData = typeof body === 'string' ? JSON.parse(body) : body;

    // Find shopify product by shopify_id and shopify_store_id
    const shopifyProduct = await prisma.shopifyProduct.findFirst({
      where: {
        shopifyId: String(productData.id),
        shopifyStoreId,
      },
    });

    if (!shopifyProduct) {
      logger.warn({ shopifyStoreId, productId: productData.id }, 'Shopify product not found for deletion');
      return;
    }

    // Delete the product
    await prisma.shopifyProduct.delete({
      where: { id: shopifyProduct.id },
    });

    logger.info({ jobId: job.id, shopifyStoreId, productId: productData.id }, 'Successfully deleted Shopify product');

    return { status: 'success', productId: productData.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing product delete webhook'
    );
    throw error;
  }
}

