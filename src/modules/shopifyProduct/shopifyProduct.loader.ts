import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyProduct } from '@prisma/client';

export class ShopifyProductLoader {
  private byIdLoader: DataLoader<string, ShopifyProduct | null>;
  private byUuidLoader: DataLoader<string, ShopifyProduct | null>;
  private byShopifyIdLoader: DataLoader<string, ShopifyProduct | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const products = await fastify.prisma.shopifyProduct.findMany({
        where: { id: { in: [...ids] } },
      });
      const productMap = new Map(products.map((p) => [p.id, p]));
      return ids.map((id) => productMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const products = await fastify.prisma.shopifyProduct.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const productMap = new Map(products.map((p) => [p.uuid, p]));
      return uuids.map((uuid) => productMap.get(uuid) || null);
    });

    this.byShopifyIdLoader = new DataLoader(async (shopifyIds: readonly string[]) => {
      const products = await fastify.prisma.shopifyProduct.findMany({
        where: { shopifyId: { in: [...shopifyIds] } },
      });
      const productMap = new Map(products.map((p) => [p.shopifyId, p]));
      return shopifyIds.map((shopifyId) => productMap.get(shopifyId) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByUuid(uuid: string) {
    return this.byUuidLoader.load(uuid);
  }

  loadByShopifyId(shopifyId: string) {
    return this.byShopifyIdLoader.load(shopifyId);
  }
}

