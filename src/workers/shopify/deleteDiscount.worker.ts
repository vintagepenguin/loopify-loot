import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle discounts/delete webhook
 * Mirrors Rails: ShopifyWorkers::DeleteDiscountWorker
 */
export async function deleteDiscountWorker(job: Job) {
  const { shopifyId, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId, shopifyId }, 'Processing Shopify discount delete webhook');

  try {
    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for discount delete webhook');
      return;
    }

    // Check if this is a shipping discount
    const shippingDiscount = await prisma.shopifyUpsellProduct.findFirst({
      where: {
        shippingDiscountShopifyId: shopifyId,
      },
    });

    if (shippingDiscount) {
      logger.warn(
        { shopifyStoreId, shopifyId },
        'Free shipping automatic discount was deleted in shopify'
      );
      // TODO: Send notification (Honeybadger equivalent)
      return;
    }

    // Find shopify discount
    const shopifyDiscount = await prisma.shopifyDiscount.findFirst({
      where: {
        shopifyDiscountCodeId: shopifyId,
        shopifyStoreId,
      },
      include: {
        discount: true,
      },
    });

    if (!shopifyDiscount) {
      logger.warn({ shopifyStoreId, shopifyId }, 'Shopify discount not found for deletion');
      return;
    }

    // Mark as deleted
    await prisma.shopifyDiscount.update({
      where: { id: shopifyDiscount.id },
      data: {
        shopifyDiscountCodeId: 'deleted',
        deletedInShopify: true,
      },
    });

    if (shopifyDiscount.discount) {
      await prisma.discount.update({
        where: { id: shopifyDiscount.discountId },
        data: { deletedInExternalPlatform: true },
      });
    }

    logger.info({ jobId: job.id, shopifyStoreId, shopifyId }, 'Successfully processed discount delete webhook');

    return { status: 'success', shopifyId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing discount delete webhook'
    );
    throw error;
  }
}

