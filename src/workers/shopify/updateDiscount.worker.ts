import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyGraphQLClient } from '../../services/shopify/graphql.client';

const logger = buildLogger();

/**
 * Handle discounts/update webhook
 * Mirrors Rails: ShopifyWorkers::UpdateDiscountWorker
 */
export async function updateDiscountWorker(job: Job) {
  const { body, shopifyStoreId } = job.data;

  logger.info({ jobId: job.id, shopifyStoreId }, 'Processing Shopify discount update webhook');

  try {
    // Parse discount JSON if it's a string
    const discountData = typeof body === 'string' ? JSON.parse(body) : body;

    // Get shopify store
    const shopifyStore = await prisma.shopifyStore.findUnique({
      where: { id: shopifyStoreId },
    });

    if (!shopifyStore) {
      logger.warn({ shopifyStoreId }, 'Shopify store not found for discount update webhook');
      return;
    }

    // Extract shopify_id from admin_graphql_api_id
    const adminGraphqlApiId = discountData.admin_graphql_api_id;
    const match = adminGraphqlApiId?.match(/\/([^/]+)$/);
    const shopifyId = match ? match[1] : null;

    if (!shopifyId) {
      logger.warn({ shopifyStoreId, adminGraphqlApiId }, 'Could not extract shopify_id from admin_graphql_api_id');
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

    if (!shopifyDiscount?.discount) {
      logger.warn({ shopifyStoreId, shopifyId }, 'Shopify discount not found for update');
      return;
    }

    // Query discount by GID to get combines_with
    const graphqlClient = new ShopifyGraphQLClient({
      shopifyDomain: shopifyStore.shopifyDomain,
      accessToken: shopifyStore.accessToken || '',
      businessProfileId: shopifyStore.businessProfileId,
      installedApp: shopifyStore.businessProfile?.installedApp || false,
    });
    const response = await graphqlClient.queryDiscountByGid(adminGraphqlApiId);

    const discountNode = response.data?.discountNode;
    if (!discountNode) {
      return;
    }

    const combinesWith = discountNode.discount?.combinesWith;
    if (!combinesWith) {
      return;
    }

    const combinesWithProductDiscounts = combinesWith.productDiscounts || false;
    const combinesWithOrderDiscounts = combinesWith.orderDiscounts || false;
    const combinesWithShippingDiscounts = combinesWith.shippingDiscounts || false;

    // Update discount (using updateMany to prevent callbacks, matching Rails update_columns)
    await prisma.discount.updateMany({
      where: { id: shopifyDiscount.discountId },
      data: {
        expired: discountData.status === 'EXPIRED',
        combinesWith: combinesWith as any,
        combinesWithProductDiscounts,
        combinesWithOrderDiscounts,
        combinesWithShippingDiscounts,
      },
    });

    logger.info({ jobId: job.id, shopifyStoreId, shopifyId }, 'Successfully processed discount update webhook');

    return { status: 'success', shopifyId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing discount update webhook'
    );
    throw error;
  }
}

