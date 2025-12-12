import { FastifyInstance } from 'fastify';
import { authController } from '../controllers/auth.controller';

export async function registerAuthRoutes(fastify: FastifyInstance) {
  fastify.get('/auth/install', authController.install);
  fastify.get('/auth/callback', authController.callback);
}
