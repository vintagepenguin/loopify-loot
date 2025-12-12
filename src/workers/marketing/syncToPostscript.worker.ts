import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { PostscriptClient } from '../../services/integrations/postscript.client';

const logger = buildLogger();

/**
 * Sync user to Postscript
 * Mirrors Rails: SyncUserToPostscriptWorker
 */
export async function syncToPostscriptWorker(job: Job) {
  const { userId, businessProfileId } = job.data;

  logger.info({ jobId: job.id, userId, businessProfileId }, 'Processing Postscript sync job');

  try {
    // Get user and business profile
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        shopifyUsers: {
          where: {
            businessProfileId,
          },
        },
      },
    });

    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
    });

    if (!user || !businessProfile) {
      logger.warn({ userId, businessProfileId }, 'User or business profile not found');
      return;
    }

    if (!businessProfile.postscriptApiKey) {
      logger.warn({ businessProfileId }, 'Postscript API key not configured');
      return;
    }

    // Initialize Postscript client and sync user
    const postscriptClient = new PostscriptClient(businessProfile.postscriptApiKey);
    await postscriptClient.syncUser(user, businessProfile);

    logger.info({ jobId: job.id, userId, businessProfileId }, 'Successfully synced user to Postscript');

    return { status: 'success', userId, businessProfileId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        userId,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error syncing user to Postscript'
    );
    throw error;
  }
}

