import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyGraphQLClient } from '../../services/shopify/graphql.client';

const logger = buildLogger();

/**
 * Update discount combines_with settings
 * Mirrors Rails: ShopifyWorkers::UpdateDiscountCombinesWithWorker
 */
export async function updateDiscountCombinesWithWorker(job: Job) {
  const { shopifyStoreId, discountNodeId, combinesWith, discountType } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId, discountNodeId }, 'Processing update discount combines with');

  try {
    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
      include: {
        businessProfile: true,
      },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found');
      return;
    }

    // Update discount combines_with in Shopify
    const graphqlClient = new ShopifyGraphQLClient({
      shopifyDomain: shopifyStore.shopifyDomain,
      accessToken: shopifyStore.accessToken || '',
      businessProfileId: shopifyStore.businessProfileId,
      installedApp: shopifyStore.businessProfile?.installedApp || false,
    });

    const response = await graphqlClient.discounts.updateDiscountCombinesWith({
      discountCodeNodeGid: discountNodeId,
      orderDiscounts: combinesWith.orderDiscounts || false,
      productDiscounts: combinesWith.productDiscounts || false,
      shippingDiscounts: combinesWith.shippingDiscounts || false,
    });

    // Check for errors
    const userErrors = response.data?.discountCodeBasicUpdate?.userErrors;
    if (userErrors && userErrors.length > 0) {
      const shopifyMessage = userErrors[0]?.message || 'Unknown error';
      logger.error({ shopifyStoreId, discountNodeId, shopifyMessage }, 'Error updating discount combines with');
      throw new Error(`Error updating discount combines with: ${shopifyMessage}`);
    }

    logger.info({ jobId: job.id, shopifyStoreId, discountNodeId }, 'Successfully updated discount combines with');

    return { status: 'success', shopifyStoreId, discountNodeId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        discountNodeId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error updating discount combines with'
    );
    throw error;
  }
}

