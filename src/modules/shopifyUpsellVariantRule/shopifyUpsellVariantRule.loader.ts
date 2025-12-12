import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifyUpsellVariantRule } from '@prisma/client';

export class ShopifyUpsellVariantRuleLoader {
  private byIdLoader: DataLoader<string, ShopifyUpsellVariantRule | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const rules = await fastify.prisma.shopifyUpsellVariantRule.findMany({
        where: { id: { in: [...ids] } },
      });
      const ruleMap = new Map(rules.map((r) => [r.id, r]));
      return ids.map((id) => ruleMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

