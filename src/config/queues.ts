import { Queue } from 'bullmq';
import { QUEUE_NAMES, DEFAULT_QUEUE_OPTIONS } from './constants';
import { Redis } from 'ioredis';

export function createQueues(redis: Redis): Record<string, Queue> {
  const queues: Record<string, Queue> = {};

  // Helper to create a queue
  const createQueue = (name: string) => {
    queues[name] = new Queue(name, {
      connection: redis,
      ...DEFAULT_QUEUE_OPTIONS,
    });
  };

  // Create all queues
  Object.values(QUEUE_NAMES).forEach((queueName) => {
    createQueue(queueName);
  });

  return queues;
}

export type Queues = ReturnType<typeof createQueues>;
