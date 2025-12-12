import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { DiscountService } from '../../modules/discount/discount.service';

const logger = buildLogger();

/**
 * Expire discounts that have passed their expiration date or redemption date
 * Mirrors Rails: ExpireDiscountsWorker
 * Scheduled: Every 10 minutes
 */
export async function expireDiscountsWorker(job: Job) {
  logger.info({ jobId: job.id }, 'Processing expire discounts');

  const discountDestroyErrors: Array<{ discountId: string; error: string }> = [];

  try {
    const now = new Date();

    // Find discounts that should be expired
    const discounts = await prisma.discount.findMany({
      where: {
        expired: false,
        deletedInExternalPlatform: false,
        OR: [
          { expiresAt: { lte: now } },
          { redeemedAt: { lte: now } },
        ],
      },
    });

    // Create a minimal fastify-like object for the service
    const fastifyContext = {
      prisma,
      log: logger,
    } as any;

    const discountService = new DiscountService(fastifyContext);

    for (const discount of discounts) {
      try {
        await discountService.markExpired(discount.id);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        discountDestroyErrors.push({
          discountId: discount.id,
          error: errorMessage,
        });
        logger.error(
          { discountId: discount.id, error: errorMessage },
          'Error expiring discount'
        );
      }
    }

    if (discountDestroyErrors.length > 0) {
      logger.error(
        { discountDestroyErrors },
        'Errors occurred while expiring discounts'
      );
      // TODO: Send notification (Honeybadger equivalent)
    }

    logger.info({ jobId: job.id, expiredCount: discounts.length }, 'Successfully processed expire discounts');

    return { status: 'success', expiredCount: discounts.length, errors: discountDestroyErrors.length };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error processing expire discounts'
    );
    throw error;
  }
}

