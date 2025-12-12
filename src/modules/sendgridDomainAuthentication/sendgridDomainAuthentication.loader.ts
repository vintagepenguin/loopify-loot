import DataLoader from 'dataloader';
import { FastifyInstance } from 'fastify';
import { SendgridDomainAuthentication } from '@prisma/client';

export class SendgridDomainAuthenticationLoader {
  private byIdLoader: DataLoader<string, SendgridDomainAuthentication | null>;

  constructor(fastify: FastifyInstance) {
    this.byIdLoader = new DataLoader(async (ids: readonly string[]) => {
      const auths = await fastify.prisma.sendgridDomainAuthentication.findMany({
        where: { id: { in: [...ids] } },
      });
      const authMap = new Map(auths.map((a) => [a.id, a]));
      return ids.map((id) => authMap.get(id) || null);
    });
  }

  loadById(id: string) {
    return this.byIdLoader.load(id);
  }
}

