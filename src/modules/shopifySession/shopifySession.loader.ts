import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ShopifySession } from '@prisma/client';

export class ShopifySessionLoader {
  private byIdLoader: DataLoader<string, ShopifySession | null>;
  private byUuidLoader: DataLoader<string, ShopifySession | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const sessions = await fastify.prisma.shopifySession.findMany({
        where: { id: { in: [...ids] } },
      });
      const sessionMap = new Map(sessions.map((s) => [s.id, s]));
      return ids.map((id) => sessionMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const sessions = await fastify.prisma.shopifySession.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const sessionMap = new Map(sessions.map((s) => [s.uuid, s]));
      return uuids.map((uuid) => sessionMap.get(uuid) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByUuid(uuid: string) {
    return this.byUuidLoader.load(uuid);
  }
}

