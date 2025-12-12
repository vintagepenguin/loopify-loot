import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { webhooksController } from '../controllers/webhooks.controller';

/**
 * Register webhook routes
 * Note: These routes need raw body for HMAC verification, so we disable JSON parsing
 */
export async function registerWebhookRoutes(fastify: FastifyInstance) {
  // Shopify webhooks - disable body parsing to get raw body for HMAC verification
  fastify.post(
    '/webhooks/shopify',
    { config: { rawBody: true } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      return webhooksController.shopify(request, reply);
    }
  );

  // Shopify GDPR webhooks
  fastify.post(
    '/webhooks/shopify_gdpr_data_request',
    { config: { rawBody: true } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      return webhooksController.shopifyGdprDataRequest(request, reply);
    }
  );

  fastify.post(
    '/webhooks/shopify_gdpr_customer_redact',
    { config: { rawBody: true } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      return webhooksController.shopifyGdprCustomerRedact(request, reply);
    }
  );

  fastify.post(
    '/webhooks/shopify_gdpr_shop_redact',
    { config: { rawBody: true } },
    async (request: FastifyRequest, reply: FastifyReply) => {
      return webhooksController.shopifyGdprShopRedact(request, reply);
    }
  );
}

