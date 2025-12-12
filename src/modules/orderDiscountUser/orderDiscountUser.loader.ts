import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { OrderDiscountUser } from '@prisma/client';

export class OrderDiscountUserLoader {
  private byIdLoader: DataLoader<string, OrderDiscountUser | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const orderDiscountUsers = await fastify.prisma.orderDiscountUser.findMany({
        where: { id: { in: [...ids] } },
      });
      const orderDiscountUserMap = new Map(orderDiscountUsers.map((odu) => [odu.id, odu]));
      return ids.map((id) => orderDiscountUserMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

