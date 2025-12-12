import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyProductView } from '@prisma/client';

export class ShopifyProductViewLoader {
  private byIdLoader: DataLoader<string, ShopifyProductView | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const productViews = await fastify.prisma.shopifyProductView.findMany({
        where: { id: { in: [...ids] } },
      });
      const productViewMap = new Map(productViews.map((pv) => [pv.id, pv]));
      return ids.map((id) => productViewMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

