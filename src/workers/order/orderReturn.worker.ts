/**
 * Order Return Worker
 * Mirrors Rails: OrderReturnWorker
 * Processes order returns when return status changes from 'no_return'
 */

import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { BusinessProfileService } from '../../modules/businessProfile/businessProfile.service';

const logger = buildLogger();

/**
 * Handle order return processing
 * Queue: staqback-low
 */
export async function orderReturnWorker(job: Job) {
  const { orderId } = job.data;

  logger.info({ jobId: job.id, orderId }, 'Processing order return');

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      logger.warn({ orderId }, 'Order not found in Order Return Worker');
      return;
    }

    if (order.returnProcessedAt) {
      logger.warn({ orderId }, 'Order already processed in Order Return Worker');
      return;
    }

    // Get business profile to check free returns
    const businessProfileService = new BusinessProfileService((job as any).fastify);
    const businessProfile = await businessProfileService.getById(order.businessProfileId);
    
    // Check if free returns are enabled
    const freeReturnsOnOrders = businessProfile.settings?.freeReturnsOnOrders || false;

    // Update order
    await prisma.order.update({
      where: { id: orderId },
      data: {
        returnProcessedAt: new Date(),
        returnProcessedWithLoot: freeReturnsOnOrders,
      },
    });

    logger.info({ jobId: job.id, orderId }, 'Successfully processed order return');

    return { status: 'success', orderId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        orderId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing order return'
    );
    throw error;
  }
}

