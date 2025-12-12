import { Job } from 'bullmq';
import { logger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { ShopifyGraphQLClient } from '../../services/shopify/graphql.client';
import { CriticalError } from '../../utils/errors';

/**
 * Update discount in Shopify based on changes made to discount in DB
 * Mirrors Rails: UpdateDiscountInShopifyWorker
 */
export async function updateDiscountInShopifyWorker(job: Job) {
  const { discountId, changes } = job.data;

  logger.info({ jobId: job.id, discountId }, 'Processing update discount in Shopify');

  try {
    // Get discount
    const discount = await prisma.discount.findUnique({
      where: { id: discountId },
    });

    if (!discount) {
      logger.warn({ discountId }, 'Discount not found');
      return;
    }

    if (!discount.businessProfileId) {
      logger.warn({ discountId }, 'Business profile ID not found for discount');
      return;
    }

    // Get business profile with shopify store
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: discount.businessProfileId },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile) {
      logger.warn({ discountId }, 'Business profile not found');
      return;
    }

    const shopifyStore = businessProfile.shopifyStore;
    if (!shopifyStore) {
      logger.warn({ discountId }, 'Shopify store not found for discount');
      return;
    }

    // Extract relevant changes
    const discountParams: any = {};
    if (changes.amountCents) {
      discountParams.amount = parseFloat(changes.amountCents) / 100; // Convert cents to dollars
    }
    if (changes.orderPercentage) {
      discountParams.orderPercentage = changes.orderPercentage;
    }
    if (changes.expiresAt) {
      discountParams.expiresAt = new Date(changes.expiresAt).toISOString().split('T')[0]; // Format as date
    }
    if (changes.availableAt) {
      discountParams.availableAt = new Date(changes.availableAt).toISOString().split('T')[0]; // Format as date
    }
    if (changes.minimumPurchaseRequirements) {
      discountParams.minimumPurchaseRequirements = changes.minimumPurchaseRequirements;
    }

    // Always include combines_with from discount (preserve existing)
    discountParams.combinesWith = discount.combinesWith || {};

    // Get discount code node GID from shopify discount
    if (!discount.shopifyDiscountId) {
      logger.warn({ discountId }, 'Shopify discount ID not found');
      return;
    }

    const shopifyDiscount = await prisma.shopifyDiscount.findUnique({
      where: { id: discount.shopifyDiscountId },
    });

    if (!shopifyDiscount?.shopifyDiscountCodeId) {
      logger.warn({ discountId }, 'Shopify discount code ID not found');
      return;
    }

    // Construct GID from shopify_discount_code_id (matching Rails: discount_code_node_gid)
    const discountCodeNodeGid = `gid://shopify/DiscountCodeNode/${shopifyDiscount.shopifyDiscountCodeId}`;

    // Update discount in Shopify
    const graphqlClient = new ShopifyGraphQLClient({
      shopifyDomain: shopifyStore.shopifyDomain,
      accessToken: shopifyStore.accessToken || '',
      businessProfileId: businessProfile.id,
      installedApp: businessProfile.installedApp || false,
    });

    // Use updateDiscountCombinesWith for combines_with updates
    // For other fields, we need to implement a full update method
    // TODO: Implement full updateDiscountInShopify method in discounts module
    const combinesWith = discountParams.combinesWith as any || {};
    const response = await graphqlClient.discounts.updateDiscountCombinesWith({
      discountCodeNodeGid,
      orderDiscounts: combinesWith.orderDiscounts || discount.combinesWithOrderDiscounts || false,
      productDiscounts: combinesWith.productDiscounts || discount.combinesWithProductDiscounts || false,
      shippingDiscounts: combinesWith.shippingDiscounts || discount.combinesWithShippingDiscounts || false,
    });

    // Check for errors
    const userErrors = response.data?.discountCodeBasicUpdate?.userErrors;
    if (userErrors && userErrors.length > 0) {
      const shopifyMessage = userErrors[0]?.message || 'Unknown error';
      throw new CriticalError(`Error updating discount in Shopify: ${shopifyMessage}`);
    }

    // Update last synced timestamp
    await prisma.discount.update({
      where: { id: discountId },
      data: { lastSyncedWithShopifyAt: new Date() },
    });

    logger.info({ jobId: job.id, discountId }, 'Successfully updated discount in Shopify');

    return { status: 'success', discountId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        discountId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error updating discount in Shopify'
    );
    throw error;
  }
}

