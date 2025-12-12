import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyWebhook } from '@prisma/client';

export class ShopifyWebhookLoader {
  private byIdLoader: DataLoader<string, ShopifyWebhook | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const webhooks = await fastify.prisma.shopifyWebhook.findMany({
        where: { id: { in: [...ids] } },
      });
      const webhookMap = new Map(webhooks.map((w) => [w.id, w]));
      return ids.map((id) => webhookMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

