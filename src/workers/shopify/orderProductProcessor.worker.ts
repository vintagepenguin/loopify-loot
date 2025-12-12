import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { OrderProductService } from '../../modules/orderProduct/orderProduct.service';

const logger = buildLogger();

/**
 * Process order line items
 * Mirrors Rails: ShopifyWorkers::OrderProductProcessorWorker
 */
export async function orderProductProcessorWorker(job: Job) {
  const { shopifyOrderIds } = job.data;

  logger.info({ jobId: job.id, shopifyOrderIds }, 'Processing Shopify order products');

  if (!shopifyOrderIds || !Array.isArray(shopifyOrderIds) || shopifyOrderIds.length === 0) {
    logger.warn({ jobId: job.id }, 'Invalid shopifyOrderIds in order product processor');
    return;
  }

  // Create a minimal fastify-like object for the service
  const fastifyContext = {
    prisma,
    log: logger,
  } as any;

  const orderProductService = new OrderProductService(fastifyContext);

  for (const shopifyOrderId of shopifyOrderIds) {
    try {
      const shopifyOrder = await prisma.shopifyOrder.findUnique({
        where: { id: shopifyOrderId },
        include: {
          order: {
            include: {
              businessProfile: {
                include: {
                  shopifyStore: true,
                },
              },
              user: true,
            },
          },
        },
      });

      if (!shopifyOrder) {
        logger.error({ shopifyOrderId }, 'ShopifyOrder not found');
        continue;
      }

      const rawData = shopifyOrder.rawData as any;
      if (!rawData || !rawData.line_items || !Array.isArray(rawData.line_items)) {
        logger.error({ shopifyOrderId }, 'Invalid raw data for ShopifyOrder');
        continue;
      }

      const order = shopifyOrder.order;
      if (!order) {
        logger.error({ shopifyOrderId }, 'Order not found for ShopifyOrder');
        continue;
      }

      const businessProfileId = order.businessProfileId;
      const shopifyStoreId = shopifyOrder.shopifyStoreId;
      const userId = order.userId;

      if (!businessProfileId || !shopifyStoreId || !userId) {
        logger.error(
          { shopifyOrderId, businessProfileId, shopifyStoreId, userId },
          'Missing associations for ShopifyOrder'
        );
        continue;
      }

      // Process each line item
      for (const lineItem of rawData.line_items) {
        await orderProductService.createFromLineItem({
          orderId: order.id,
          shopifyOrderId: shopifyOrder.shopifyId,
          businessProfileId,
          userId,
          shopifyStoreId,
          lineItem,
        });
      }

      // Mark products as created
      await prisma.shopifyOrder.update({
        where: { id: shopifyOrderId },
        data: { productsCreated: true },
      });

      logger.info({ shopifyOrderId }, 'Successfully processed ShopifyOrder products');
    } catch (error) {
      logger.error(
        {
          error: error instanceof Error ? error.message : error,
          shopifyOrderId,
          stack: error instanceof Error ? error.stack : undefined,
        },
        'Failed to process ShopifyOrder products'
      );
      // Continue processing other orders
    }
  }
}

