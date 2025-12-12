import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';

const logger = buildLogger();

/**
 * Cron worker to send discount expiration notifications for a business profile
 * Mirrors Rails: CronWorkers::SendDiscountExpirationNotificationsWorker
 * Scheduled: Daily
 */
export async function sendDiscountExpirationNotificationsWorker(job: Job) {
  const { businessProfileId, daysBeforeExpiration } = job.data;

  logger.info({ jobId: job.id, businessProfileId, daysBeforeExpiration }, 'Processing send discount expiration notifications');

  try {
    // Get business profile
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    // Calculate expiration date threshold
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + daysBeforeExpiration);

    // Find discounts expiring soon
    const expiringDiscounts = await prisma.discount.findMany({
      where: {
        businessProfileId,
        expired: false,
        deletedInExternalPlatform: false,
        expiresAt: {
          lte: expirationDate,
          gte: new Date(), // Not already expired
        },
      },
      include: {
        discountUsers: {
          where: {
            discountRedeemedAt: null,
          },
        },
      },
    });

    // Queue notification for each user with expiring discount
    const fastify = (job as any).fastify;
    if (fastify) {
      for (const discount of expiringDiscounts) {
        for (const discountUser of discount.discountUsers) {
          await fastify.queues[QUEUE_NAMES.DISCOUNT_EXPIRATION_NOTIFICATION].add(
            'discount-expiration-notification',
            {
              discountId: discount.id,
              userId: discountUser.userId,
              daysBeforeExpiration,
            }
          );
        }
      }
    }

    logger.info(
      { jobId: job.id, businessProfileId, discountCount: expiringDiscounts.length },
      'Successfully queued discount expiration notifications'
    );

    return { status: 'success', businessProfileId, discountCount: expiringDiscounts.length };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing send discount expiration notifications'
    );
    throw error;
  }
}

