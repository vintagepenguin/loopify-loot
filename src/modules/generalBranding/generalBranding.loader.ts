import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { GeneralBranding } from '@prisma/client';

export class GeneralBrandingLoader {
  private byIdLoader: DataLoader<string, GeneralBranding | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const brandings = await fastify.prisma.generalBranding.findMany({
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

