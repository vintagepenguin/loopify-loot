import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { AttentiveClient } from '../../services/integrations/attentive.client';

const logger = buildLogger();

/**
 * Sync user to Attentive
 * Mirrors Rails: SyncUserToAttentiveWorker
 */
export async function syncToAttentiveWorker(job: Job) {
  const { userId, businessProfileId } = job.data;

  logger.info({ jobId: job.id, userId, businessProfileId }, 'Processing Attentive sync job');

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

    if (!businessProfile.attentiveApiKey) {
      logger.warn({ businessProfileId }, 'Attentive API key not configured');
      return;
    }

    // Initialize Attentive client and sync user
    const attentiveClient = new AttentiveClient(businessProfile.attentiveApiKey);
    await attentiveClient.syncUser(user, businessProfile);

    logger.info({ jobId: job.id, userId, businessProfileId }, 'Successfully synced user to Attentive');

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
      'Error syncing user to Attentive'
    );
    throw error;
  }
}

