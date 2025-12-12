import fp from 'fastify-plugin';
import mercurius from 'mercurius';
import { FastifyRequest, FastifyReply } from 'fastify';
import { GRAPHQL_PATH } from '../../../config/constants';
import { config } from '../../../config';
import { createLogger } from '../../../utils/logger';
import { createContext, mergedResolvers, mergedTypeDefs } from '../../modules';

const logger = createLogger('graphql');

const graphqlPlugin = fp(async (fastify) => {
  await fastify.register(mercurius, {
    schema: mergedTypeDefs,
    resolvers: mergedResolvers,
    path: GRAPHQL_PATH,
    graphiql: config.graphql.playground,
    context: async (request: FastifyRequest, reply: FastifyReply) => {
      await fastify.authenticate(request, reply);
      return createContext(fastify, request);
    },
    errorFormatter: (execution, context) => {
      // Log GraphQL errors
      if (execution.errors) {
        execution.errors.forEach((error) => {
          logger.error({ error, context }, 'GraphQL error');
        });
      }
      // Return default error format
      return mercurius.defaultErrorFormatter(execution, context);
    },
  });

  logger.info({ path: config.graphql.path }, 'GraphQL endpoint registered');
});

export default graphqlPlugin;
