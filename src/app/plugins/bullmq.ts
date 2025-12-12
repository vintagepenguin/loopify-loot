import { FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import { createQueues, Queues } from '../../config/queues';

declare module 'fastify' {
  interface FastifyInstance {
    queues: Queues;
  }
}

const bullmqPlugin: FastifyPluginAsync = async (fastify) => {
  const queues = createQueues(fastify.redis);

  fastify.decorate('queues', queues);

  fastify.addHook('onClose', async (instance) => {
    await Promise.all(
      Object.values(instance.queues).map((queue) => queue.close())
    );
  });
};

export default fp(bullmqPlugin, {
  name: 'bullmq',
  dependencies: ['redis'],
});
