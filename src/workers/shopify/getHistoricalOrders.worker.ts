import { Job } from 'bullmq';
import { logger } from '../../utils/logger';

export async function getHistoricalOrdersWorker(job: Job) {
  logger.info({ jobId: job.id, data: job.data }, 'Processing Shopify historical orders job');
  
  // Placeholder - will be implemented when mirroring Rails logic
  // This should mirror the Rails worker that fetches historical orders from Shopify
  
  return { status: 'processing', message: 'Historical orders sync started' };
}
