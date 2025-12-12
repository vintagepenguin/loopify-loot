import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';

const logger = buildLogger();

/**
 * Sync user to all marketing platforms
 * Mirrors Rails: SyncUserToMarketingPlatformWorker
 * Queue: Critical (staqback-critical equivalent)
 */
export async function syncUserToMarketingPlatformWorker(job: Job) {
  const { userId, businessProfileId } = job.data;

  logger.info({ jobId: job.id, userId, businessProfileId }, 'Processing sync user to marketing platforms');

  try {
    // Get business profile to check which platforms are enabled
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    // Queue sync to each enabled platform
    const fastify = (job as any).fastify;
    if (fastify) {
      // Klaviyo
      if (businessProfile.klaviyoApiKey) {
        await fastify.queues[QUEUE_NAMES.MARKETING_SYNC_KLAVIYO].add('sync-klaviyo', {
          userId,
          businessProfileId,
        });
      }

      // Sendlane
      if (businessProfile.sendlaneApiKey) {
        await fastify.queues[QUEUE_NAMES.MARKETING_SYNC_SENDLANE].add('sync-sendlane', {
          userId,
          businessProfileId,
        });
      }

      // Attentive
      if (businessProfile.attentiveApiKey) {
        await fastify.queues[QUEUE_NAMES.MARKETING_SYNC_ATTENTIVE].add('sync-attentive', {
          userId,
          businessProfileId,
        });
      }

      // Postscript
      if (businessProfile.postscriptApiKey) {
        await fastify.queues[QUEUE_NAMES.MARKETING_SYNC_POSTSCRIPT].add('sync-postscript', {
          userId,
          businessProfileId,
        });
      }

      // Omnisend
      if (businessProfile.omnisendApiKey) {
        await fastify.queues[QUEUE_NAMES.MARKETING_SYNC_OMNISEND].add('sync-omnisend', {
          userId,
          businessProfileId,
        });
      }
    }

    logger.info({ jobId: job.id, userId, businessProfileId }, 'Successfully queued user sync to marketing platforms');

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
      'Error syncing user to marketing platforms'
    );
    throw error;
  }
}

