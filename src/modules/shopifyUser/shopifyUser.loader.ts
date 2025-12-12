import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyUser } from '@prisma/client';

export class ShopifyUserLoader {
  private byIdLoader: DataLoader<string, ShopifyUser | null>;
  private byUuidLoader: DataLoader<string, ShopifyUser | null>;
  private byShopifyIdLoader: DataLoader<string, ShopifyUser | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const shopifyUsers = await fastify.prisma.shopifyUser.findMany({
        where: { id: { in: [...ids] } },
      });
      const shopifyUserMap = new Map(shopifyUsers.map((su) => [su.id, su]));
      return ids.map((id) => shopifyUserMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const shopifyUsers = await fastify.prisma.shopifyUser.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const shopifyUserMap = new Map(shopifyUsers.map((su) => [su.uuid, su]));
      return uuids.map((uuid) => shopifyUserMap.get(uuid) || null);
    });

    this.byShopifyIdLoader = new DataLoader(async (shopifyIds: readonly string[]) => {
      const shopifyUsers = await fastify.prisma.shopifyUser.findMany({
        where: { shopifyId: { in: [...shopifyIds] } },
      });
      const shopifyUserMap = new Map(shopifyUsers.map((su) => [su.shopifyId, su]));
      return shopifyIds.map((shopifyId) => shopifyUserMap.get(shopifyId) || null);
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

