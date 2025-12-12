import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Close user account
 * Mirrors Rails: CloseUserWorker
 */
export async function closeUserWorker(job: Job) {
  const { userId } = job.data;

  logger.info({ jobId: job.id, userId }, 'Processing close user');

  try {
    // Get user
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      logger.warn({ userId }, 'User not found');
      return;
    }

    // TODO: Implement user closure logic
    // This would typically:
    // 1. Mark user as closed
    // 2. Remove from marketing platforms
    // 3. Anonymize data if required
    // 4. Send notifications

    await prisma.user.update({
      where: { id: userId },
      data: { closedAt: new Date() },
    });

    logger.info({ jobId: job.id, userId }, 'Successfully closed user');

    return { status: 'success', userId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        userId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error closing user'
    );
    throw error;
  }
}

