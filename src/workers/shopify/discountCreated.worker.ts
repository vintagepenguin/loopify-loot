import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyGraphQLClient } from '../../services/shopify/graphql.client';
import { QUEUE_NAMES } from '../../config/constants';

const logger = buildLogger();

/**
 * Handle discounts/create webhook
 * Mirrors Rails: ShopifyWorkers::DiscountCreatedWorker
 */
export async function discountCreatedWorker(job: Job) {
  const { adminGraphqlApiId, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId, adminGraphqlApiId }, 'Processing Shopify discount created webhook');

  try {
    // Get shopify store with upsell product
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
      include: {
        shopifyUpsellProduct: true,
      },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for discount created webhook');
      return;
    }

    // Only process if make_new_discounts_combinable is true
    if (!shopifyStore.shopifyUpsellProduct?.makeNewDiscountsCombinable) {
      return;
    }

    // Query discount by GID
    const graphqlClient = new ShopifyGraphQLClient({
      shopifyDomain: shopifyStore.shopifyDomain,
      accessToken: shopifyStore.accessToken || '',
      businessProfileId: shopifyStore.businessProfileId,
      installedApp: shopifyStore.businessProfile?.installedApp || false,
    });
    const response = await graphqlClient.queryDiscountByGid(adminGraphqlApiId);

    const discountNode = response.data?.discountNode;
    if (!discountNode?.discount?.combinesWith) {
      // Discount type is not one we handle
      return;
    }

    // If already combines with shipping, skip
    if (discountNode.discount.combinesWith.shippingDiscounts) {
      return;
    }

    // Preserve existing combinesWith settings
    const orderDiscounts = discountNode.discount.combinesWith.orderDiscounts || false;
    const productDiscounts = discountNode.discount.combinesWith.productDiscounts || false;
    const discountType = discountNode.discount.__typename;

    // Queue update discount combines with worker
    const fastify = (job as any).fastify;
    if (fastify) {
      await fastify.queues[QUEUE_NAMES.SHOPIFY_UPDATE_DISCOUNT_COMBINES_WITH].add(
        'update-discount-combines-with',
        {
          shopifyStoreId,
          discountNodeId: discountNode.id,
          combinesWith: {
            orderDiscounts,
            productDiscounts,
            shippingDiscounts: true,
          },
          discountType,
        }
      );
    }

    logger.info({ jobId: job.id, shopifyStoreId, adminGraphqlApiId }, 'Successfully processed discount created webhook');

    return { status: 'success', adminGraphqlApiId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing discount created webhook'
    );
    throw error;
  }
}

