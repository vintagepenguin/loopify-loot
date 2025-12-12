import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';

export const SHOPIFY_WEBHOOK_TOPICS = [
  'refunds/create',
  'orders/paid',
  'app/uninstalled',
  'app_subscriptions/update',
  'orders/fulfilled',
  'orders/partially_fulfilled',
  'products/create',
  'products/delete',
  'products/update',
  'collections/create',
  'collections/update',
  'collections/delete',
  'customers/create',
  'customers/update',
  'customers/delete',
  'bulk_operations/finish',
  'orders/updated',
  'discounts/delete',
  'discounts/update',
  'discounts/create',
] as const;

export class ShopifyWebhookService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const webhook = await this.fastify.prisma.shopifyWebhook.findUnique({
      where: { id },
      include: { shopifyStore: true },
    });

    if (!webhook) {
      throw new NotFoundError('ShopifyWebhook', id);
    }

    return webhook;
  }

  async list() {
    return this.fastify.prisma.shopifyWebhook.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyWebhook.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyId(shopifyId: string) {
    const webhook = await this.fastify.prisma.shopifyWebhook.findUnique({
      where: { shopifyId },
      include: { shopifyStore: true },
    });

    if (!webhook) {
      throw new NotFoundError('ShopifyWebhook', shopifyId);
    }

    return webhook;
  }

  /**
   * Create webhook for store
   * Mirrors Rails: create_for_store
   */
  async createForStore(shopifyStore: any, topic: string) {
    const existing = await this.fastify.prisma.shopifyWebhook.findFirst({
      where: {
        topic,
        shopifyStoreId: shopifyStore.id,
      },
    });

    if (existing) {
      return existing;
    }

    try {
      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const restClient = shopifyStoreService.shopifyClient(shopifyStore);

      const webhookUrl = `${process.env.SERVER_HOST_URL}/webhooks/shopify`;
      const result = await restClient.post({
        path: '/webhooks.json',
        body: {
          webhook: {
            address: webhookUrl,
            topic,
          },
        },
      });

      const shopifyId = result.body.webhook?.id;
      if (!shopifyId) {
        throw new Error('Failed to create webhook in Shopify');
      }

      return await this.fastify.prisma.shopifyWebhook.create({
        data: {
          shopifyStoreId: shopifyStore.id,
          topic,
          apiVersion: process.env.SHOPIFY_API_VERSION || '2024-10',
          shopifyId: String(shopifyId),
        },
      });
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        throw error;
      }
      this.fastify.log.error(
        { error, shopifyStoreId: shopifyStore.id, topic },
        'Error creating webhook'
      );
      throw error;
    }
  }

  /**
   * Create all required webhooks for a store (idempotent)
   */
  async createAllForStore(shopifyStore: any) {
    for (const topic of SHOPIFY_WEBHOOK_TOPICS) {
      await this.createForStore(shopifyStore, topic);
    }
    return true;
  }

  /**
   * Sync webhooks for store
   * Mirrors Rails: sync_for_store
   */
  async syncForStore(shopifyStore: any) {
    if (!shopifyStore.accessToken) return;

    try {
      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const restClient = shopifyStoreService.shopifyClient(shopifyStore);

      const topics = [...SHOPIFY_WEBHOOK_TOPICS];
      const existingStoreHooks = await this.fastify.prisma.shopifyWebhook.findMany({
        where: { shopifyStoreId: shopifyStore.id },
        select: { shopifyId: true },
      });
      const existingStoreHookIds = existingStoreHooks.map((h) => h.shopifyId);

      // Get webhooks from Shopify
      const result = await restClient.get({ path: '/webhooks.json' });
      const existingShopifyHooks = (result.body.webhooks || []).map((wh: any) => ({
        id: String(wh.id),
        topic: wh.topic,
      }));

      // Process existing Shopify webhooks
      for (const existingShopifyHook of existingShopifyHooks) {
        // Remove from topics to create
        const topicIndex = topics.indexOf(existingShopifyHook.topic as any);
        if (topicIndex > -1) {
          topics.splice(topicIndex, 1);
        }

        // Remove from IDs to delete
        const idIndex = existingStoreHookIds.indexOf(existingShopifyHook.id);
        if (idIndex > -1) {
          existingStoreHookIds.splice(idIndex, 1);
        }

        // Check if we have this webhook in our DB
        const existingHook = await this.fastify.prisma.shopifyWebhook.findFirst({
          where: {
            shopifyId: existingShopifyHook.id,
            topic: existingShopifyHook.topic,
            shopifyStoreId: shopifyStore.id,
          },
        });

        if (!existingHook) {
          // Create record for webhook that exists in Shopify but not in our DB
          await this.fastify.prisma.shopifyWebhook.create({
            data: {
              shopifyStoreId: shopifyStore.id,
              topic: existingShopifyHook.topic,
              apiVersion: process.env.SHOPIFY_API_VERSION || '2024-10',
              shopifyId: existingShopifyHook.id,
            },
          });
        }
      }

      // Delete webhooks from our DB that don't exist in Shopify
      if (existingStoreHookIds.length > 0) {
        await this.fastify.prisma.shopifyWebhook.deleteMany({
          where: {
            shopifyStoreId: shopifyStore.id,
            shopifyId: { in: existingStoreHookIds },
          },
        });
      }

      // Create missing webhooks
      for (const topic of topics) {
        await this.createForStore(shopifyStore, topic);
      }
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        throw error;
      }
      this.fastify.log.error(
        { error, shopifyStoreId: shopifyStore.id },
        'Error syncing webhooks'
      );
    }
  }

  /**
   * Remove from Shopify
   * Mirrors Rails: remove_from_shopify
   */
  async removeFromShopify(shopifyWebhook: any) {
    try {
      const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
        where: { id: shopifyWebhook.shopifyStoreId },
        include: { businessProfile: true },
      });

      if (!shopifyStore) {
        return;
      }

      const shopifyStoreService = new ShopifyStoreService(this.fastify);
      const restClient = shopifyStoreService.shopifyClient(shopifyStore);

      await restClient.delete({
        path: `webhooks/${shopifyWebhook.shopifyId}.json`,
      });

      // Remove local record after successful deletion
      await this.fastify.prisma.shopifyWebhook.delete({
        where: { id: shopifyWebhook.id },
      });
    } catch (error) {
      // Silent return to handle not found errors
      this.fastify.log.warn(
        { error, shopifyWebhookId: shopifyWebhook.id },
        'Error removing webhook from Shopify (may already be deleted)'
      );
    }
  }
}
