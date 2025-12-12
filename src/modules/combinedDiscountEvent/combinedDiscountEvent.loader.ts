import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { CombinedDiscountEvent } from '@prisma/client';

export class CombinedDiscountEventLoader {
  private byIdLoader: DataLoader<string, CombinedDiscountEvent | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const events = await fastify.prisma.combinedDiscountEvent.findMany({
        where: { id: { in: [...ids] } },
      });
      const eventMap = new Map(events.map((e) => [e.id, e]));
      return ids.map((id) => eventMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

