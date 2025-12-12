import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { HistoricalShopifyOrder } from '@prisma/client';

export class HistoricalShopifyOrderLoader {
  private byIdLoader: DataLoader<string, HistoricalShopifyOrder | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const orders = await fastify.prisma.historicalShopifyOrder.findMany({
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

