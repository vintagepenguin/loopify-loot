import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class DiscountUserService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const discountUser = await this.fastify.prisma.discountUser.findUnique({
      where: { id },
    });

    if (!discountUser) {
      throw new NotFoundError('DiscountUser', id);
    }

    return discountUser;
  }

  async list() {
    return this.fastify.prisma.discountUser.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByDiscountId(discountId: string) {
    return this.fastify.prisma.discountUser.findMany({
      where: { discountId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.discountUser.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByDiscountAndUser(discountId: string, userId: string) {
    const discountUser = await this.fastify.prisma.discountUser.findFirst({
      where: {
        discountId,
        userId,
      },
    });

    if (!discountUser) {
      throw new NotFoundError('DiscountUser', `${discountId}-${userId}`);
    }

    return discountUser;
  }

  /**
   * Create or find discount user
   */
  async createOrFind(params: {
    discountId: string;
    userId: string;
    discountRedeemedAt?: Date;
  }) {
    return this.fastify.prisma.discountUser.upsert({
      where: {
        discountId_userId: {
          discountId: params.discountId,
          userId: params.userId,
        },
      },
      update: {
        discountRedeemedAt: params.discountRedeemedAt,
      },
      create: {
        discountId: params.discountId,
        userId: params.userId,
        discountRedeemedAt: params.discountRedeemedAt,
      },
    });
  }

  /**
   * Delete discount user
   */
  async delete(id: string) {
    const discountUser = await this.getById(id);
    await this.fastify.prisma.discountUser.delete({
      where: { id },
    });
    return discountUser;
  }

  /**
   * Delete by discount and user
   */
  async deleteByDiscountAndUser(discountId: string, userId: string) {
    const discountUser = await this.fastify.prisma.discountUser.findFirst({
      where: {
        discountId,
        userId,
      },
    });

    if (discountUser) {
      await this.fastify.prisma.discountUser.delete({
        where: { id: discountUser.id },
      });
    }

    return discountUser;
  }
}

