import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class HistoricalShopifyOrderService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const order = await this.fastify.prisma.historicalShopifyOrder.findUnique({
      where: { id },
    });

    if (!order) {
      throw new NotFoundError('HistoricalShopifyOrder', id);
    }

    return order;
  }

  async list() {
    return this.fastify.prisma.historicalShopifyOrder.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.historicalShopifyOrder.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyId(shopifyId: string) {
    const order = await this.fastify.prisma.historicalShopifyOrder.findUnique({
      where: { shopifyId },
    });

    if (!order) {
      throw new NotFoundError('HistoricalShopifyOrder', shopifyId);
    }

    return order;
  }

  /**
   * Create from JSON
   * Mirrors Rails: create_from_json (class method)
   * Creates or updates a historical Shopify order from JSON data
   */
  async createFromJson(shopifyStoreId: string, orderJson: any) {
    const shopifyId = String(orderJson.id);

    // Find or initialize
    const existing = await this.fastify.prisma.historicalShopifyOrder.findUnique({
      where: { shopifyId },
    });

    const data = {
      shopifyStoreId,
      shopifyCustomerId: orderJson.customer?.id ? String(orderJson.customer.id) : null,
      totalCents: orderJson.total_price
        ? Math.round(parseFloat(orderJson.total_price) * 100)
        : null,
      financialStatus: orderJson.financial_status || null,
      orderPlacedAt: orderJson.created_at ? new Date(orderJson.created_at) : null,
    };

    if (existing) {
      return await this.fastify.prisma.historicalShopifyOrder.update({
        where: { id: existing.id },
        data,
      });
    } else {
      return await this.fastify.prisma.historicalShopifyOrder.create({
        data: {
          ...data,
          shopifyId,
        },
      });
    }
  }
}

