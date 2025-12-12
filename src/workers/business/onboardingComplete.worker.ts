import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const logger = buildLogger();

/**
 * Handle onboarding completion
 * Mirrors Rails: OnboardingCompleteWorker
 */
export async function onboardingCompleteWorker(job: Job) {
  const { businessProfileId } = job.data;

  logger.info({ jobId: job.id, businessProfileId }, 'Processing onboarding complete');

  try {
    // Get business profile
    const businessProfile = await prisma.businessProfile.findUnique({
      where: { id: businessProfileId },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: true,
          },
        },
      },
    });

    if (!businessProfile) {
      logger.warn({ businessProfileId }, 'Business profile not found');
      return;
    }

    // Check if upsell product exists
    if (!businessProfile.shopifyStore?.shopifyUpsellProduct) {
      logger.warn({ businessProfileId }, 'Upsell product not found, onboarding not complete');
      return;
    }

    // TODO: Implement onboarding completion logic
    // This would typically:
    // 1. Mark onboarding as complete
    // 2. Send welcome email
    // 3. Set up initial configurations
    // 4. Trigger initial syncs

    logger.info({ jobId: job.id, businessProfileId }, 'Successfully processed onboarding complete');

    return { status: 'success', businessProfileId };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        businessProfileId,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing onboarding complete'
    );
    throw error;
  }
}

