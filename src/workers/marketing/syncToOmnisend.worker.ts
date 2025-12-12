import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { OmnisendClient } from '../../services/integrations/omnisend.client';

const logger = buildLogger();

/**
 * Sync user to Omnisend
 * Mirrors Rails: SyncUserToOmnisendWorker
 */
export async function syncToOmnisendWorker(job: Job) {
  const { userId, businessProfileId } = job.data;

  logger.info({ jobId: job.id, userId, businessProfileId }, 'Processing Omnisend sync job');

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

    if (!businessProfile.omnisendApiKey) {
      logger.warn({ businessProfileId }, 'Omnisend API key not configured');
      return;
    }

    // Initialize Omnisend client and sync user
    const omnisendClient = new OmnisendClient(businessProfile.omnisendApiKey);
    await omnisendClient.syncUser(user, businessProfile);

    logger.info({ jobId: job.id, userId, businessProfileId }, 'Successfully synced user to Omnisend');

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
      'Error syncing user to Omnisend'
    );
    throw error;
  }
}

