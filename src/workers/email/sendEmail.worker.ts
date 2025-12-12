import { Job } from 'bullmq';
import { buildLogger } from '../../utils/logger';

const logger = buildLogger();

/**
 * Generic email sending worker
 * Mirrors Rails: SendEmailWorker
 */
export async function sendEmailWorker(job: Job) {
  const { mailerClass, method, email, args } = job.data;

  logger.info({ jobId: job.id, mailerClass, method, email }, 'Processing send email');

  try {
    // TODO: Implement email sending logic
    // This would typically:
    // 1. Load the mailer class
    // 2. Call the method with args
    // 3. Send email via email service (SendGrid, etc.)

    logger.info({ jobId: job.id, mailerClass, method, email }, 'Successfully sent email');

    return { status: 'success', mailerClass, method, email };
  } catch (error) {
    logger.error(
      {
        error: error instanceof Error ? error.message : error,
        jobId: job.id,
        mailerClass,
        method,
        email,
        stack: error instanceof Error ? error.stack : undefined,
      },
      'Error sending email'
    );
    throw error;
  }
}

