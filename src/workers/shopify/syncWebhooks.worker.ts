import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';
import { QUEUE_NAMES } from '../../config/constants';
import { ShopifyStoreService } from '../../modules/shopifyStore/shopifyStore.service';
import { ShopifyWebhookService } from '../../modules/shopifyWebhook/shopifyWebhook.service';

const logger = buildLogger();

/**
 * Sync webhooks for all stores
 * Mirrors Rails: ShopifyWorkers::SyncWebhooksWorker
 * Scheduled: Daily
 */
export async function syncWebhooksWorker(job: Job) {
  logger.info({ jobId: job.id }, 'Processing sync webhooks for all stores');

  try {
    // Get all installed stores
    const stores = await prisma.shopifyStore.findMany({
      where: {
        businessProfile: {
          installedApp: true,
        },
      },
    });

    const fastify = (job as any).fastify;
    if (fastify) {
      // Preferred path: enqueue per-store jobs (lets Fastify DI handle clients/queues)
      for (const store of stores) {
        await fastify.queues[QUEUE_NAMES.SHOPIFY_SYNC_WEBHOOKS_FOR_STORE].add('sync-webhooks-for-store', {
          shopifyStoreId: store.id,
        });
      }
    } else {
      // Fallback: run synchronously with minimal context
      const fastifyContext = {
        prisma,
        log: logger,
      } as any;
      const storeService = new ShopifyStoreService(fastifyContext);
      const webhookService = new ShopifyWebhookService(fastifyContext);
      for (const store of stores) {
        try {
          await webhookService.syncForStore(store);
        } catch (error) {
          logger.warn({ error, shopifyStoreId: store.id }, 'Webhook sync failed in fallback path');
        }
      }
    }

    logger.info({ jobId: job.id, storeCount: stores.length }, 'Successfully queued webhook sync for all stores');

    return { status: 'success', storeCount: stores.length };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error syncing webhooks'
    );
    throw error;
  }
}

