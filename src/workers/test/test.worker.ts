import { Job } from 'bullmq';
import { logger } from '../../utils/logger';

export async function testWorker(job: Job) {
  logger.info({ jobId: job.id }, 'Processing test job');
  
  // Log "worker OK" as requested
  logger.info('worker OK');
  
  return { status: 'ok', message: 'worker OK' };
}
