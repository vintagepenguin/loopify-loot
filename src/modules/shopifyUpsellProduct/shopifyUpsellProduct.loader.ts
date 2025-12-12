import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyUpsellProduct } from '@prisma/client';

export class ShopifyUpsellProductLoader {
  private byIdLoader: DataLoader<string, ShopifyUpsellProduct | null>;
  private byShopifyStoreIdLoader: DataLoader<string, ShopifyUpsellProduct | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const products = await fastify.prisma.shopifyUpsellProduct.findMany({
        where: { id: { in: [...ids] } },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));
      return ids.map((id) => productMap.get(id) || null);
    });

    this.byShopifyStoreIdLoader = new DataLoader(async (shopifyStoreIds: readonly string[]) => {
      const products = await fastify.prisma.shopifyUpsellProduct.findMany({
        where: { shopifyStoreId: { in: [...shopifyStoreIds] } },
      });
      const productMap = new Map(products.map((p) => [p.shopifyStoreId, p]));
      return shopifyStoreIds.map((id) => productMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByShopifyStoreId(shopifyStoreId: string) {
    return this.byShopifyStoreIdLoader.load(shopifyStoreId);
  }
}

