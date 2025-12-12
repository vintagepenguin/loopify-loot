import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Setup client weekly stat table
 * Mirrors Rails: ClientWeeklyStatSetupWorker
 */
export async function clientWeeklyStatSetupWorker(job: Job) {
  const { businessProfileId } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing client weekly stat setup');

  try {
    // TODO: Implement client weekly stat setup
    return { status: 'success', businessProfileId };
  } catch (error) {
    logger.error({ error, jobId: job.id, businessProfileId }, 'Error setting up client weekly stat');
    throw error;
  }
}

