import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { User } from '@prisma/client';

export class UserLoader {
  private byIdLoader: DataLoader<string, User | null>;
  private byUuidLoader: DataLoader<string, User | null>;
  private byEmailLoader: DataLoader<string, User | null>;
  private byAuth0IdLoader: DataLoader<string, User | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const users = await fastify.prisma.user.findMany({
        where: { id: { in: [...ids] } },
      });
      const userMap = new Map(users.map((u) => [u.id, u]));
      return ids.map((id) => userMap.get(id) || null);
    });

    this.byUuidLoader = new DataLoader(async (uuids: readonly string[]) => {
      const users = await fastify.prisma.user.findMany({
        where: { uuid: { in: [...uuids] } },
      });
      const userMap = new Map(users.map((u) => [u.uuid, u]));
      return uuids.map((uuid) => userMap.get(uuid) || null);
    });

    this.byEmailLoader = new DataLoader(async (emails: readonly string[]) => {
      const users = await fastify.prisma.user.findMany({
        where: { email: { in: [...emails] } },
      });
      const userMap = new Map(
        users
          .filter((u) => u.email !== null)
          .map((u) => [u.email!, u] as [string, User])
      );
      return emails.map((email) => userMap.get(email) || null);
    });

    this.byAuth0IdLoader = new DataLoader(async (auth0Ids: readonly string[]) => {
      const users = await fastify.prisma.user.findMany({
        where: { auth0Id: { in: [...auth0Ids] } },
      });
      const userMap = new Map(
        users
          .filter((u) => u.auth0Id !== null)
          .map((u) => [u.auth0Id!, u] as [string, User])
      );
      return auth0Ids.map((auth0Id) => userMap.get(auth0Id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }

  loadByUuid(uuid: string) {
    return this.byUuidLoader.load(uuid);
  }

  loadByEmail(email: string) {
    return this.byEmailLoader.load(email);
  }

  loadByAuth0Id(auth0Id: string) {
    return this.byAuth0IdLoader.load(auth0Id);
  }
}
