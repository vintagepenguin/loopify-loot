import { FastifyInstance, FastifyRequest } from 'fastify';
import { GraphQLContext } from '../../src/modules';
import { buildTestApp } from './test-app';

/**
 * Build a GraphQL context for testing resolvers
 * This creates a minimal context with all services and loaders
 */

export interface TestContextOptions {
  fastify?: FastifyInstance;
  request?: FastifyRequest;
  user?: any; // Mock user for authenticated requests
}

/**
 * Create a GraphQL context for testing
 */
export async function buildTestContext(
  options: TestContextOptions = {}
): Promise<GraphQLContext> {
  const fastify = options.fastify || (await buildTestApp());
  const request = options.request || ({} as FastifyRequest);

  // Import context creation function
  const { createContext } = await import('../../src/modules');

  // Create the context using the actual createContext function
  const context = createContext(fastify, request);

  // Optionally set a mock user on the request
  if (options.user) {
    (request as any).user = options.user;
  }

  return context;
}

/**
 * Create a minimal GraphQL context with mocked services
 * Useful for unit testing resolvers in isolation
 */
export function buildMockContext(overrides: Partial<GraphQLContext> = {}): GraphQLContext {
  const mockFastify = {
    prisma: {} as any,
    redis: {} as any,
    queues: {} as any,
    log: {
      info: () => {},
      error: () => {},
      warn: () => {},
      debug: () => {},
    },
  } as FastifyInstance;

  const mockRequest = {} as FastifyRequest;

  const baseContext = {
    fastify: mockFastify,
    request: mockRequest,
    services: {} as any,
    loaders: {} as any,
  };

  return {
    ...baseContext,
    ...overrides,
  } as GraphQLContext;
}

