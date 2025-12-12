import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Close business profile
 * Mirrors Rails: CloseBusinessWorker
 */
export async function closeBusinessWorker(job: Job) {
  const { businessProfileId } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing close business');

  try {
    // Get business profile
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    // TODO: Implement business closure logic
    // This would typically:
    // 1. Mark business as closed
    // 2. Cancel subscriptions
    // 3. Clean up resources
    // 4. Send notifications

    await prisma.businessProfile.update({
      where: { id: businessProfileId },
      data: { closedAt: new Date() },
    });

    logger.info({ jobId: job.id, businessProfileId }, 'Successfully closed business');

    return { status: 'success', businessProfileId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error closing business'
    );
    throw error;
  }
}

