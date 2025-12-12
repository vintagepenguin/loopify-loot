import { Job } from 'bullmq';
import { createMockJob } from '../utils/mocks';

/**
 * BullMQ test helpers for creating and managing test jobs
 */

/**
 * Create a test job with default values
 */
export function createTestJob<T = any>(data: T, overrides: Partial<Job> = {}): Job {
  return createMockJob(data, overrides);
}

/**
 * Create a test job that will succeed
 */
export function createSuccessfulJob<T = any>(data: T): Job {
  return createMockJob(data, {
    attemptsMade: 0,
    processedOn: Date.now(),
  });
}

/**
 * Create a test job that will fail
 */
export function createFailedJob<T = any>(data: T, errorMessage: string = 'Test error'): Job {
  return createMockJob(data, {
    attemptsMade: 1,
    failedReason: errorMessage,
  });
}

/**
 * Create a test job that will retry
 */
export function createRetryJob<T = any>(data: T, attemptsMade: number = 1): Job {
  return createMockJob(data, {
    attemptsMade,
    processedOn: undefined,
    failedReason: undefined,
  });
}

