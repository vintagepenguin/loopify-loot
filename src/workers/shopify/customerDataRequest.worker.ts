import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { BusinessProfileService } from '../../modules/businessProfile/businessProfile.service';

const logger = buildLogger();

/**
 * Handle customers/data_request webhook (GDPR)
 * Mirrors Rails: ShopifyWorkers::CustomerDataRequestWorker
 */
export async function customerDataRequestWorker(job: Job) {
  const { email, shopifyStoreId, shopifyOrderIds } = job.data;

  logger.info({ jobId: job.id, email, shopifyStoreId }, 'Processing Shopify customer data request webhook');

  try {
    // Get the user associated with the email
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        shopifyUsers: {
          where: { shopifyStoreId },
        },
      },
    });

    if (!user) {
      logger.warn({ email }, 'User not found for customer data request');
      return;
    }

    const shopifyUser = user.shopifyUsers[0];
    if (!shopifyUser) {
      logger.warn({ email, shopifyStoreId }, 'Shopify user not found for customer data request');
      return;
    }

    // Get order data if requested
    let orders = null;
    if (shopifyOrderIds && Array.isArray(shopifyOrderIds) && shopifyOrderIds.length > 0) {
      // Find order IDs from shopify_order_ids
      const shopifyOrders = await prisma.shopifyOrder.findMany({
        where: {
          shopifyId: { in: shopifyOrderIds.map(String) },
          shopifyStoreId,
        },
        select: { id: true },
      });

      const orderIds = shopifyOrders.map((so) => so.id);

      if (orderIds.length > 0) {
        orders = await prisma.order.findMany({
          where: {
            userId: user.id,
            businessProfileId: shopifyUser.businessProfileId,
            orderGeneratorId: { in: orderIds },
          },
        });
      }
    }

    // Email customer data to admin
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const businessProfileService = new BusinessProfileService(fastifyContext);
    await businessProfileService.emailCustomerData(shopifyUser.businessProfileId, user.id, orders);

    logger.info({ jobId: job.id, email, shopifyStoreId }, 'Successfully processed customer data request webhook');

    return { status: 'success', email };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        email,
        shopifyStoreId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing customer data request webhook'
    );
    // Don't throw - GDPR data request should not fail silently but also shouldn't crash
    return { status: 'error', email };
  }
}

