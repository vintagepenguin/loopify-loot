import { FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import { nanoid } from 'nanoid';
import { env } from '../../utils/env';
import { ShopifyWebhookService } from '../../modules/shopifyWebhook/shopifyWebhook.service';

function isValidShop(shop?: string): shop is string {
  if (!shop) return false;
  // Basic validation for myshopify domains
  return /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/.test(shop);
}

function buildInstallUrl(shop: string, state: string) {
  const redirectUri = `${env.SERVER_HOST_URL}/auth/callback`;
  const scopes = env.SHOPIFY_SCOPES.split(',').map((s) => s.trim()).join(',');

  const params = new URLSearchParams({
    client_id: env.SHOPIFY_API_KEY,
    scope: scopes,
    redirect_uri: redirectUri,
    state,
  });

  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

function verifyHmac(query: Record<string, string | string[] | undefined>): boolean {
  const secret = env.SHOPIFY_API_SECRET_KEY;
  const hmac = query.hmac as string | undefined;
  if (!hmac) return false;

  // Build message from query params excluding hmac & signature
  const message = Object.keys(query)
    .filter((key) => key !== 'hmac' && key !== 'signature')
    .sort()
    .map((key) => {
      const value = query[key];
      const normalized = Array.isArray(value) ? value[0] : value;
      return `${key}=${normalized}`;
    })
    .join('&');

  const calculated = crypto.createHmac('sha256', secret).update(message).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(hmac, 'utf8'), Buffer.from(calculated, 'utf8'));
}

export const authController = {
  async install(request: FastifyRequest, reply: FastifyReply) {
    const shop = (request.query as any).shop as string | undefined;
    if (!isValidShop(shop)) {
      return reply.code(400).send({ error: 'Missing or invalid shop parameter' });
    }
    if (!env.SERVER_HOST_URL) {
      return reply.code(500).send({ error: 'SERVER_HOST_URL is not configured' });
    }

    const state = nanoid(32);
    await request.server.redis.setex(
      `shopify_oauth_state:${state}`,
      600,
      JSON.stringify({ shop })
    );

    const url = buildInstallUrl(shop, state);
    return reply.redirect(url);
  },

  async callback(request: FastifyRequest, reply: FastifyReply) {
    const { shop, state, code } = request.query as Record<string, string>;

    if (!isValidShop(shop)) {
      return reply.code(400).send({ error: 'Invalid shop' });
    }
    if (!state) {
      return reply.code(400).send({ error: 'Missing state' });
    }
    if (!code) {
      return reply.code(400).send({ error: 'Missing code' });
    }

    if (!verifyHmac(request.query as any)) {
      return reply.code(401).send({ error: 'Invalid HMAC' });
    }

    const stateKey = `shopify_oauth_state:${state}`;
    const cachedState = await request.server.redis.get(stateKey);
    if (!cachedState) {
      return reply.code(401).send({ error: 'Invalid or expired state' });
    }

    await request.server.redis.del(stateKey);

    // Exchange code for access token
    const tokenResponse = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: env.SHOPIFY_API_KEY,
        client_secret: env.SHOPIFY_API_SECRET_KEY,
        code,
      }),
    });

    if (!tokenResponse.ok) {
      request.server.log.error(
        { shop, status: tokenResponse.status },
        'Failed to exchange Shopify OAuth code'
      );
      return reply.code(500).send({ error: 'Failed to exchange code' });
    }

    const tokenJson = (await tokenResponse.json()) as { access_token?: string };
    const accessToken = tokenJson.access_token;

    if (!accessToken) {
      return reply.code(500).send({ error: 'Missing access token from Shopify' });
    }

    // Persist store + access token
    const existingStore = await request.server.prisma.shopifyStore.findUnique({
      where: { shopifyDomain: shop },
    });

    const store = await request.server.prisma.shopifyStore.upsert({
      where: { shopifyDomain: shop },
      update: { accessToken },
      create: {
        uuid: nanoid(),
        shopifyDomain: shop,
        accessToken,
      },
    });

    // Mark business profile as installed if it exists
    if (existingStore?.businessProfileId) {
      await request.server.prisma.businessProfile.update({
        where: { id: existingStore.businessProfileId },
        data: { installedApp: true },
      });
    } else {
      // Try to link by shopifyDomain if a business profile already exists
      const businessProfile = await request.server.prisma.businessProfile.findUnique({
        where: { shopifyDomain: shop },
      });
      if (businessProfile) {
        await request.server.prisma.shopifyStore.update({
          where: { id: store.id },
          data: { businessProfileId: businessProfile.id },
        });
        await request.server.prisma.businessProfile.update({
          where: { id: businessProfile.id },
          data: { installedApp: true },
        });
      }
    }

    // Sync webhooks immediately
    try {
      const webhookService = new ShopifyWebhookService(request.server);
      await webhookService.createAllForStore(store);
    } catch (error) {
      request.server.log.warn({ error, shop }, 'Failed to create Shopify webhooks after install');
    }

    return reply.code(200).send({ status: 'ok', shop, installed: true });
  },
};
