import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { LootBoxBranding } from '@prisma/client';

export class LootBoxBrandingLoader {
  private byIdLoader: DataLoader<string, LootBoxBranding | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const brandings = await fastify.prisma.lootBoxBranding.findMany({
        where: { id: { in: [...ids] } },
      });
      const brandingMap = new Map(brandings.map((b) => [b.id, b]));
      return ids.map((id) => brandingMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

