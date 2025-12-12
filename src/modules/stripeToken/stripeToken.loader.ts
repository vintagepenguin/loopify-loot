import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { StripeToken } from '@prisma/client';

export class StripeTokenLoader {
  private byIdLoader: DataLoader<string, StripeToken | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const tokens = await fastify.prisma.stripeToken.findMany({
        where: { id: { in: [...ids] } },
      });
      const tokenMap = new Map(tokens.map((t) => [t.id, t]));
      return ids.map((id) => tokenMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

