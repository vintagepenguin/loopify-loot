import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { Discount } from '@prisma/client';

export class DiscountLoader {
  private byIdLoader: DataLoader<string, Discount | null>;
  private byUuidLoader: DataLoader<string, Discount | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const discounts = await fastify.prisma.discount.findMany({
        where: { id: { in: [...ids] } },
      });
      const discountMap = new Map(discounts.map((d) => [d.id, d]));
      return ids.map((id) => discountMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const discounts = await fastify.prisma.discount.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const discountMap = new Map(discounts.map((d) => [d.uuid, d]));
      return uuids.map((uuid) => discountMap.get(uuid) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByUuid(uuid: string) {
    return this.byUuidLoader.load(uuid);
  }
}

