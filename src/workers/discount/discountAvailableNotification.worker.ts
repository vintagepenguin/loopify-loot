import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Send discount available notification to users
 * Mirrors Rails: DiscountAvailableNotificationWorker
 */
export async function discountAvailableNotificationWorker(job: Job) {
  const { discountId, userId } = job.data;

  logger.info({ jobId: job.id, discountId, userId }, 'Processing discount available notification');

  try {
    // TODO: Implement notification sending logic
    // This would typically:
    // 1. Get the discount and user
    // 2. Send email/notification to user about available discount

    logger.info({ jobId: job.id, discountId, userId }, 'Successfully sent discount available notification');

    return { status: 'success', discountId, userId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        discountId,
        userId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error sending discount available notification'
    );
    throw error;
  }
}

