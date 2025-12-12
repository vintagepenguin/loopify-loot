import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Setup client daily stat table
 * Mirrors Rails: ClientDailyStatSetupWorker
 * Scheduled: End of day (last hour)
 */
export async function clientDailyStatSetupWorker(job: Job) {
  const { businessProfileId } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing client daily stat setup');

  try {
    // TODO: Implement client daily stat setup
    // Note: Stats tables may not exist in Prisma yet

    return { status: 'success', businessProfileId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error setting up client daily stat'
    );
    throw error;
  }
}

