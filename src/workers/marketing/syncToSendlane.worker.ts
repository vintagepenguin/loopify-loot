import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { SendlaneClient } from '../../services/integrations/sendlane.client';

const logger = buildLogger();

/**
 * Sync user to Sendlane
 * Mirrors Rails: SyncUserToSendlaneWorker
 */
export async function syncToSendlaneWorker(job: Job) {
  const { userId, businessProfileId } = job.data;

  logger.info({ jobId: job.id, userId, businessProfileId }, 'Processing Sendlane sync job');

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

    if (!businessProfile.sendlaneApiKey) {
      logger.warn({ businessProfileId }, 'Sendlane API key not configured');
      return;
    }

    // Initialize Sendlane client and sync user
    const sendlaneClient = new SendlaneClient(businessProfile.sendlaneApiKey);
    await sendlaneClient.syncUser(user, businessProfile);

    logger.info({ jobId: job.id, userId, businessProfileId }, 'Successfully synced user to Sendlane');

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
      'Error syncing user to Sendlane'
    );
    throw error;
  }
}

