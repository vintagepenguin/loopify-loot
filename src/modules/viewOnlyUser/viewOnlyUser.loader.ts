import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { ViewOnlyUser } from '@prisma/client';

export class ViewOnlyUserLoader {
  private byIdLoader: DataLoader<string, ViewOnlyUser | null>;
  private byUuidLoader: DataLoader<string, ViewOnlyUser | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const viewOnlyUsers = await fastify.prisma.viewOnlyUser.findMany({
        where: { id: { in: [...ids] } },
      });
      const viewOnlyUserMap = new Map(viewOnlyUsers.map((v) => [v.id, v]));
      return ids.map((id) => viewOnlyUserMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const viewOnlyUsers = await fastify.prisma.viewOnlyUser.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const viewOnlyUserMap = new Map(viewOnlyUsers.map((v) => [v.uuid, v]));
      return uuids.map((uuid) => viewOnlyUserMap.get(uuid) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByUuid(uuid: string) {
    return this.byUuidLoader.load(uuid);
  }
}

