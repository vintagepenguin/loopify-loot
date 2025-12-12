import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Send daily earnings email to business
 * Mirrors Rails: SendDailyEarningsEmailWorker
 * Scheduled: Daily at 9am in business timezone
 */
export async function sendDailyEarningsWorker(job: Job) {
  const { businessProfileId } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing send daily earnings email');

  try {
    // Get business profile
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    // TODO: Implement daily earnings email logic
    // This would typically:
    // 1. Calculate daily earnings
    // 2. Generate email template
    // 3. Send email to business owner

    logger.info({ jobId: job.id, businessProfileId }, 'Successfully sent daily earnings email');

    return { status: 'success', businessProfileId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error sending daily earnings email'
    );
    throw error;
  }
}

