import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { BusinessRelation } from '@prisma/client';

export class BusinessRelationLoader {
  private byIdLoader: DataLoader<string, BusinessRelation | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const relations = await fastify.prisma.businessRelation.findMany({
        where: { id: { in: [...ids] } },
      });
      const relationMap = new Map(relations.map((r) => [r.id, r]));
      return ids.map((id) => relationMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

