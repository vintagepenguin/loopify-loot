import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class CombinedDiscountEventService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const event = await this.fastify.prisma.combinedDiscountEvent.findUnique({
      where: { id },
    });

    if (!event) {
      throw new NotFoundError('CombinedDiscountEvent', id);
    }

    return event;
  }

  async list() {
    return this.fastify.prisma.combinedDiscountEvent.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.combinedDiscountEvent.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByDiscountNodeId(discountNodeId: string) {
    const event = await this.fastify.prisma.combinedDiscountEvent.findUnique({
      where: { discountNodeId },
    });

    if (!event) {
      throw new NotFoundError('CombinedDiscountEvent', discountNodeId);
    }

    return event;
  }

  /**
   * Upsert from Shopify webhook payload
   */
  async upsertFromWebhook(payload: any, shopifyStoreId: string) {
    const discountNodeId = payload?.admin_graphql_api_id
      ? String(payload.admin_graphql_api_id.split('/').pop())
      : payload?.id
      ? String(payload.id)
      : null;
    if (!discountNodeId) return null;

    const data: any = {
      shopifyStoreId,
      discountNodeId,
      payload,
    };

    const existing = await this.fastify.prisma.combinedDiscountEvent.findUnique({
      where: { discountNodeId },
    });
    if (existing) {
      return this.fastify.prisma.combinedDiscountEvent.update({
        where: { id: existing.id },
        data,
      });
    }
    return this.fastify.prisma.combinedDiscountEvent.create({ data });
  }
}

