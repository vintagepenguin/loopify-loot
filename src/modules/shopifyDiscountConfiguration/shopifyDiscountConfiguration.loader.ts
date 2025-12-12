import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';

export class ShopifyDiscountConfigurationLoader {
  private byIdLoader: DataLoader<string, any>;
  private byBusinessProfileIdLoader: DataLoader<string, any[]>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const configs = await fastify.prisma.shopifyDiscountConfiguration.findMany({
        where: { id: { in: ids as string[] } },
      });

      const configMap = new Map(configs.map((config) => [config.id, config]));
      return ids.map((id) => configMap.get(id) || null);
    });

    this.byBusinessProfileIdLoader = new DataLoader(async (businessProfileIds: readonly string[]) => {
      const configs = await fastify.prisma.shopifyDiscountConfiguration.findMany({
        where: { businessProfileId: { in: businessProfileIds as string[] } },
        orderBy: { createdAt: 'desc' },
      });

      const configMap = new Map<string, any[]>();
      configs.forEach((config) => {
        const existing = configMap.get(config.businessProfileId) || [];
        existing.push(config);
        configMap.set(config.businessProfileId, existing);
      });

      return businessProfileIds.map((id) => configMap.get(id) || []);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByBusinessProfileId(businessProfileId: string) {
    return this.byBusinessProfileIdLoader.load(businessProfileId);
  }
}

