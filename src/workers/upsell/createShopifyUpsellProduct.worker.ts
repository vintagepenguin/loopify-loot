import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';
import { ShopifyUpsellProductService } from '../../modules/shopifyUpsellProduct/shopifyUpsellProduct.service';

const logger = buildLogger();

/**
 * Create Shopify upsell product
 * Mirrors Rails: CreateShopifyUpsellProductWorker
 */
export async function createShopifyUpsellProductWorker(job: Job) {
  const { businessProfileId, createParams } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing create Shopify upsell product');

  try {
    // Get business profile with shopify store
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    const shopifyStore = businessProfile.shopifyStore;
    if (!shopifyStore) {
      logger.warn({ businessProfileId }, 'Shopify store not found');
      return;
    }

    // Create a minimal fastify-like object for the service
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const shopifyUpsellProductService = new ShopifyUpsellProductService(fastifyContext);

    // Create product from input
    const shopifyUpsellProduct = await shopifyUpsellProductService.createProductFromInput(
      shopifyStore,
      createParams
    );

    // Create automatic shipping discount
    // TODO: Implement create_automatic_shipping_discount
    // const shippingDiscountId = await shopifyUpsellProductService.createAutomaticShippingDiscount(shopifyUpsellProduct.id);
    // if (shippingDiscountId) {
    //   await prisma.shopifyUpsellProduct.update({
    //     where: { id: shopifyUpsellProduct.id },
    //     data: { shippingDiscountShopifyId: shippingDiscountId },
    //   });
    // }

    // Queue onboarding complete worker (delayed by 10 minutes)
    const fastify = (job as any).fastify;
    if (fastify) {
      const delay = 10 * 60 * 1000; // 10 minutes
      await fastify.queues[QUEUE_NAMES.BUSINESS_ONBOARDING_COMPLETE].add(
        'onboarding-complete',
        { businessProfileId },
        { delay }
      );
    }

    // Retry if product was not created (delayed by 30 seconds)
    const existingProduct = await prisma.shopifyUpsellProduct.findFirst({
      where: { shopifyStoreId: shopifyStore.id },
    });

    if (!existingProduct && fastify) {
      const delay = 30 * 1000; // 30 seconds
      await fastify.queues[QUEUE_NAMES.UPSELL_CREATE_SHOPIFY_UPSELL_PRODUCT].add(
        'create-shopify-upsell-product',
        { businessProfileId, createParams },
        { delay }
      );
    }

    logger.info({ jobId: job.id, businessProfileId, shopifyUpsellProductId: shopifyUpsellProduct.id }, 'Successfully created Shopify upsell product');

    return { status: 'success', businessProfileId, shopifyUpsellProductId: shopifyUpsellProduct.id };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error creating Shopify upsell product'
    );
    // Don't throw - don't retry on error (matching Rails behavior)
    return { status: 'error', businessProfileId };
  }
}

