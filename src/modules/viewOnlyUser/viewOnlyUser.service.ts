import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import crypto from 'crypto';

export class ViewOnlyUserService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const viewOnlyUser = await this.fastify.prisma.viewOnlyUser.findUnique({
      where: { id },
    });

    if (!viewOnlyUser) {
      throw new NotFoundError('ViewOnlyUser', id);
    }

    return viewOnlyUser;
  }

  async list() {
    return this.fastify.prisma.viewOnlyUser.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.viewOnlyUser.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const viewOnlyUser = await this.fastify.prisma.viewOnlyUser.findUnique({
      where: { uuid },
    });

    if (!viewOnlyUser) {
      throw new NotFoundError('ViewOnlyUser', uuid);
    }

    return viewOnlyUser;
  }

  /**
   * Find existing for user or create a new one with a uuid
   */
  async findOrCreateByUserId(userId: string) {
    const existing = await this.fastify.prisma.viewOnlyUser.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    if (existing) return existing;
    return this.fastify.prisma.viewOnlyUser.create({
      data: {
        userId,
        uuid: crypto.randomUUID(),
      },
    });
  }
}

