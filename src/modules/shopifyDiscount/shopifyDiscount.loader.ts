import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyDiscount } from '@prisma/client';

export class ShopifyDiscountLoader {
  private byIdLoader: DataLoader<string, ShopifyDiscount | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const discounts = await fastify.prisma.shopifyDiscount.findMany({
        where: { id: { in: [...ids] } },
      });
      const discountMap = new Map(discounts.map((d) => [d.id, d]));
      return ids.map((id) => discountMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

