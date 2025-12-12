import { FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { buildLogger } from '../../utils/logger';
import { env } from '../../utils/env';
import { ShopifyWebhookHandler } from '../../services/webhooks/shopifyWebhook.handler';

const logger = buildLogger();

/**
 * Verify Shopify webhook authenticity using HMAC-SHA256
 */
function verifyShopifyWebhook(data: string, hmacHeader: string | undefined): boolean {
  if (!hmacHeader) {
    return false;
  }

  if (!env.SHOPIFY_API_SECRET_KEY) {
    logger.error('SHOPIFY_API_SECRET_KEY is not set');
    return false;
  }

  const calculatedHmac = crypto
    .createHmac('sha256', env.SHOPIFY_API_SECRET_KEY)
    .update(data)
    .digest('base64');

  // Use timing-safe comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(calculatedHmac),
    Buffer.from(hmacHeader)
  );
}

/**
 * Get raw body from request
 * Fastify may have already read the body, so we check both raw and parsed
 */
async function getRawBody(request: FastifyRequest): Promise<string> {
  // If body is already a string (raw), return it
  if (typeof request.body === 'string') {
    return request.body;
  }

  // If body was parsed as JSON, we need to get raw from request.raw
  // Note: This may not work if Fastify already consumed the stream
  // In that case, we'd need to use @fastify/raw-body plugin
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    
    // Check if raw stream is still readable
    if (request.raw.readableEnded) {
      // Stream already consumed, try to reconstruct from parsed body
      resolve(JSON.stringify(request.body || {}));
      return;
    }

    request.raw.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.raw.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    request.raw.on('error', reject);
  });
}

export const webhooksController = {
  /**
   * Handle main Shopify webhook
   */
  async shopify(request: FastifyRequest, reply: FastifyReply) {
    try {
      const rawBody = await getRawBody(request);
      const hmacHeader = request.headers['x-shopify-hmac-sha256'] as string | undefined;

      if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
        logger.warn(
          { ip: request.ip, headers: request.headers },
          'Invalid Shopify webhook signature'
        );
        return reply.code(401).send({ error: 'Invalid webhook signature' });
      }

      const handler = new ShopifyWebhookHandler(request, rawBody);
      await handler.processWebhook();

      return reply.code(200).send({ status: 'ok' });
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Error processing Shopify webhook'
      );
      return reply.code(500).send({ error: 'Internal server error' });
    }
  },

  /**
   * Handle Shopify GDPR data request webhook
   */
  async shopifyGdprDataRequest(request: FastifyRequest, reply: FastifyReply) {
    try {
      const rawBody = await getRawBody(request);
      const hmacHeader = request.headers['x-shopify-hmac-sha256'] as string | undefined;

      if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
        logger.warn(
          { ip: request.ip },
          'Invalid Shopify GDPR data request webhook signature'
        );
        return reply.code(401).send({ error: 'Invalid webhook signature' });
      }

      const handler = new ShopifyWebhookHandler(request, rawBody);
      await handler.processWebhook();

      return reply.code(200).send({ status: 'ok' });
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Error processing Shopify GDPR data request webhook'
      );
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  },

  /**
   * Handle Shopify GDPR customer redact webhook
   */
  async shopifyGdprCustomerRedact(request: FastifyRequest, reply: FastifyReply) {
    try {
      const rawBody = await getRawBody(request);
      const hmacHeader = request.headers['x-shopify-hmac-sha256'] as string | undefined;

      if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
        logger.warn(
          { ip: request.ip },
          'Invalid Shopify GDPR customer redact webhook signature'
        );
        return reply.code(401).send({ error: 'Invalid webhook signature' });
      }

      const handler = new ShopifyWebhookHandler(request, rawBody);
      await handler.processWebhook();

      return reply.code(200).send({ status: 'ok' });
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Error processing Shopify GDPR customer redact webhook'
      );
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  },

  /**
   * Handle Shopify GDPR shop redact webhook
   */
  async shopifyGdprShopRedact(request: FastifyRequest, reply: FastifyReply) {
    try {
      const rawBody = await getRawBody(request);
      const hmacHeader = request.headers['x-shopify-hmac-sha256'] as string | undefined;

      if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
        logger.warn(
          { ip: request.ip },
          'Invalid Shopify GDPR shop redact webhook signature'
        );
        return reply.code(401).send({ error: 'Invalid webhook signature' });
      }

      const handler = new ShopifyWebhookHandler(request, rawBody);
      await handler.processWebhook();

      return reply.code(200).send({ status: 'ok' });
    } catch (error) {
      logger.error(
        { error: error instanceof Error ? error.message : error },
        'Error processing Shopify GDPR shop redact webhook'
      );
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  },
};

