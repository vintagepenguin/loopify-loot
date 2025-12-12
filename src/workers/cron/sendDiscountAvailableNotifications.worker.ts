import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';

const logger = buildLogger();

/**
 * Cron worker to send discount available notifications for a business profile
 * Mirrors Rails: CronWorkers::SendDiscountAvailableNotificationsWorker
 * Scheduled: Daily
 */
export async function sendDiscountAvailableNotificationsWorker(job: Job) {
  const { businessProfileId } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing send discount available notifications');

  try {
    // Get business profile
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    // Find available discounts that users haven't been notified about
    const availableDiscounts = await prisma.discount.findMany({
      where: {
        businessProfileId,
        expired: false,
        deletedInExternalPlatform: false,
        availableAt: {
          lte: new Date(),
        },
      },
      include: {
        discountUsers: {
          where: {
            discountRedeemedAt: null,
            // TODO: Add notification sent flag check if it exists
          },
        },
      },
    });

    // Queue notification for each user with available discount
    const fastify = (job as any).fastify;
    if (fastify) {
      for (const discount of availableDiscounts) {
        for (const discountUser of discount.discountUsers) {
          await fastify.queues[QUEUE_NAMES.DISCOUNT_AVAILABLE_NOTIFICATION].add(
            'discount-available-notification',
            {
              discountId: discount.id,
              userId: discountUser.userId,
            }
          );
        }
      }
    }

    logger.info(
      { jobId: job.id, businessProfileId, discountCount: availableDiscounts.length },
      'Successfully queued discount available notifications'
    );

    return { status: 'success', businessProfileId, discountCount: availableDiscounts.length };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing send discount available notifications'
    );
    throw error;
  }
}

