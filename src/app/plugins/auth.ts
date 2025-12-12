import { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';
import fp from 'fastify-plugin';
import { env } from '../../utils/env';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    // Simple bearer token guard for internal GraphQL/admin access
    const requiredToken = env.API_AUTH_TOKEN;
    if (!requiredToken) {
      // In development we allow unauthenticated access to keep parity with current behaviour
      return;
    }

    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

    if (token !== requiredToken) {
      reply.code(401).send({ error: 'Unauthorized' });
      throw new Error('Unauthorized');
    }
  });

  fastify.log.info(
    { enforced: Boolean(env.API_AUTH_TOKEN) },
    'Auth plugin loaded (Bearer guard enabled when API_AUTH_TOKEN is set)'
  );
};

export default fp(authPlugin, {
  name: 'auth',
});
