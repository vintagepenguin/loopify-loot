import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyOrder } from '@prisma/client';

export class ShopifyOrderLoader {
  private byIdLoader: DataLoader<string, ShopifyOrder | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const orders = await fastify.prisma.shopifyOrder.findMany({
        where: { id: { in: [...ids] } },
      });
      const orderMap = new Map(orders.map((o) => [o.id, o]));
      return ids.map((id) => orderMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

