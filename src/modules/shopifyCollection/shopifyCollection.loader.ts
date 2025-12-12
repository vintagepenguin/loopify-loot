import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyCollection } from '@prisma/client';

export class ShopifyCollectionLoader {
  private byIdLoader: DataLoader<string, ShopifyCollection | null>;
  private byUuidLoader: DataLoader<string, ShopifyCollection | null>;
  private byShopifyIdLoader: DataLoader<string, ShopifyCollection | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const collections = await fastify.prisma.shopifyCollection.findMany({
        where: { id: { in: [...ids] } },
      });
      const collectionMap = new Map(collections.map((c) => [c.id, c]));
      return ids.map((id) => collectionMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const collections = await fastify.prisma.shopifyCollection.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const collectionMap = new Map(collections.map((c) => [c.uuid, c]));
      return uuids.map((uuid) => collectionMap.get(uuid) || null);
    });

    this.byShopifyIdLoader = new DataLoader(async (shopifyIds: readonly string[]) => {
      const collections = await fastify.prisma.shopifyCollection.findMany({
        where: { shopifyId: { in: [...shopifyIds] } },
      });
      const collectionMap = new Map(collections.map((c) => [c.shopifyId!, c]));
      return shopifyIds.map((shopifyId) => collectionMap.get(shopifyId) || null);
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

