import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { KlaviyoClient } from '../../services/integrations/klaviyo.client';

const logger = buildLogger();

/**
 * Sync user to Klaviyo
 * Mirrors Rails: SyncUserToKlaviyoWorker
 */
export async function syncToKlaviyoWorker(job: Job) {
  const { userId, businessProfileId } = job.data;

  logger.info({ jobId: job.id, userId, businessProfileId }, 'Processing Klaviyo sync job');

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

    if (!businessProfile.klaviyoApiKey) {
      logger.warn({ businessProfileId }, 'Klaviyo API key not configured');
      return;
    }

    // Initialize Klaviyo client and sync user
    const klaviyoClient = new KlaviyoClient(businessProfile.klaviyoApiKey);
    await klaviyoClient.syncUser(user, businessProfile);

    logger.info({ jobId: job.id, userId, businessProfileId }, 'Successfully synced user to Klaviyo');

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
      'Error syncing user to Klaviyo'
    );
    throw error;
  }
}
