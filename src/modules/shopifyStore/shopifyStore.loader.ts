import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyStore } from '@prisma/client';

export class ShopifyStoreLoader {
  private byIdLoader: DataLoader<string, ShopifyStore | null>;
  private byUuidLoader: DataLoader<string, ShopifyStore | null>;
  private byShopifyDomainLoader: DataLoader<string, ShopifyStore | null>;
  private byBusinessProfileIdLoader: DataLoader<string, ShopifyStore | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const stores = await fastify.prisma.shopifyStore.findMany({
        where: { id: { in: [...ids] } },
      });
      const storeMap = new Map(stores.map((s) => [s.id, s]));
      return ids.map((id) => storeMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const stores = await fastify.prisma.shopifyStore.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const storeMap = new Map(stores.map((s) => [s.uuid, s]));
      return uuids.map((uuid) => storeMap.get(uuid) || null);
    });

    this.byShopifyDomainLoader = new DataLoader(async (domains: readonly string[]) => {
      const stores = await fastify.prisma.shopifyStore.findMany({
        where: { shopifyDomain: { in: [...domains] } },
      });
      const storeMap = new Map(stores.map((s) => [s.shopifyDomain, s]));
      return domains.map((domain) => storeMap.get(domain) || null);
    });

    this.byBusinessProfileIdLoader = new DataLoader(async (businessProfileIds: readonly string[]) => {
      const stores = await fastify.prisma.shopifyStore.findMany({
        where: { businessProfileId: { in: [...businessProfileIds] } },
      });
      const storeMap = new Map(
        stores
          .filter((s) => s.businessProfileId !== null)
          .map((s) => [s.businessProfileId!, s] as [string, ShopifyStore])
      );
      return businessProfileIds.map((id) => storeMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByUuid(uuid: string) {
    return this.byUuidLoader.load(uuid);
  }

  loadByShopifyDomain(shopifyDomain: string) {
    return this.byShopifyDomainLoader.load(shopifyDomain);
  }

  loadByBusinessProfileId(businessProfileId: string) {
    return this.byBusinessProfileIdLoader.load(businessProfileId);
  }
}

