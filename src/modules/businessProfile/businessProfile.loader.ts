import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { BusinessProfile } from '@prisma/client';

export class BusinessProfileLoader {
  private byIdLoader: DataLoader<string, BusinessProfile | null>;
  private byUuidLoader: DataLoader<string, BusinessProfile | null>;
  private byShopifyDomainLoader: DataLoader<string, BusinessProfile | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const profiles = await fastify.prisma.businessProfile.findMany({
        where: { id: { in: [...ids] } },
      });
      const profileMap = new Map(profiles.map((p) => [p.id, p]));
      return ids.map((id) => profileMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const profiles = await fastify.prisma.businessProfile.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const profileMap = new Map(profiles.map((p) => [p.uuid, p]));
      return uuids.map((uuid) => profileMap.get(uuid) || null);
    });

    this.byShopifyDomainLoader = new DataLoader(async (domains: readonly string[]) => {
      const profiles = await fastify.prisma.businessProfile.findMany({
        where: { shopifyDomain: { in: [...domains] } },
      });
      const profileMap = new Map(
        profiles
          .filter((p) => p.shopifyDomain !== null)
          .map((p) => [p.shopifyDomain!, p] as [string, BusinessProfile])
      );
      return domains.map((domain) => profileMap.get(domain) || null);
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
}
