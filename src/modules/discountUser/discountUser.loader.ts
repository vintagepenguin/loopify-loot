import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { DiscountUser } from '@prisma/client';

export class DiscountUserLoader {
  private byIdLoader: DataLoader<string, DiscountUser | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const discountUsers = await fastify.prisma.discountUser.findMany({
        where: { id: { in: [...ids] } },
      });
      const discountUserMap = new Map(discountUsers.map((du) => [du.id, du]));
      return ids.map((id) => discountUserMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

