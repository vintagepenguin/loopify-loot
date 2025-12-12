import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { OrderProduct } from '@prisma/client';

export class OrderProductLoader {
  private byIdLoader: DataLoader<string, OrderProduct | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const orderProducts = await fastify.prisma.orderProduct.findMany({
        where: { id: { in: [...ids] } },
      });
      const orderProductMap = new Map(orderProducts.map((op) => [op.id, op]));
      return ids.map((id) => orderProductMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

