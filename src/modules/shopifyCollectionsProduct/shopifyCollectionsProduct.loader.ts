import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyCollectionsProduct } from '@prisma/client';

export class ShopifyCollectionsProductLoader {
  private byIdLoader: DataLoader<string, ShopifyCollectionsProduct | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const collectionProducts = await fastify.prisma.shopifyCollectionsProduct.findMany({
        where: { id: { in: [...ids] } },
      });
      const collectionProductMap = new Map(collectionProducts.map((cp) => [cp.id, cp]));
      return ids.map((id) => collectionProductMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

