import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class OrderDiscountUserService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const orderDiscountUser = await this.fastify.prisma.orderDiscountUser.findUnique({
      where: { id },
    });

    if (!orderDiscountUser) {
      throw new NotFoundError('OrderDiscountUser', id);
    }

    return orderDiscountUser;
  }

  async list() {
    return this.fastify.prisma.orderDiscountUser.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByDiscountUserId(discountUserId: string) {
    return this.fastify.prisma.orderDiscountUser.findMany({
      where: { discountUserId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByOrderId(orderId: string) {
    return this.fastify.prisma.orderDiscountUser.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Create order discount user
   */
  async create(params: {
    discountUserId: string;
    orderId: string;
  }) {
    // idempotent on discountUserId (unique)
    return this.fastify.prisma.orderDiscountUser.upsert({
      where: { discountUserId: params.discountUserId },
      create: {
        discountUserId: params.discountUserId,
        orderId: params.orderId,
      },
      update: {
        orderId: params.orderId,
      },
    });
  }

  /**
   * Delete order discount user
   */
  async delete(id: string) {
    const orderDiscountUser = await this.getById(id);
    await this.fastify.prisma.orderDiscountUser.delete({
      where: { id },
    });
    return orderDiscountUser;
  }
}

