import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyUpsellProductVariant } from '@prisma/client';

export class ShopifyUpsellProductVariantLoader {
  private byIdLoader: DataLoader<string, ShopifyUpsellProductVariant | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const variants = await fastify.prisma.shopifyUpsellProductVariant.findMany({
        where: { id: { in: [...ids] } },
      });
      const variantMap = new Map(variants.map((v) => [v.id, v]));
      return ids.map((id) => variantMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

