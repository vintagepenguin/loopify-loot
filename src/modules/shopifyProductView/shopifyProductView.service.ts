import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import crypto from 'crypto';

export class ShopifyProductViewService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const productView = await this.fastify.prisma.shopifyProductView.findUnique({
      where: { id },
    });

    if (!productView) {
      throw new NotFoundError('ShopifyProductView', id);
    }

    return productView;
  }

  async list() {
    return this.fastify.prisma.shopifyProductView.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyProductId(shopifyProductId: string) {
    return this.fastify.prisma.shopifyProductView.findMany({
      where: { shopifyProductId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByViewOnlyUserUuid(viewOnlyUserUuid: string) {
    return this.fastify.prisma.shopifyProductView.findMany({
      where: { viewOnlyUserUuid },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Log a product view; ensures there is a view_only_user uuid when absent
   */
  async logView(params: {
    shopifyProductId: string;
    shopifyStoreId: string;
    shopifyVariantId?: string | null;
    userId?: string | null;
    viewOnlyUserUuid?: string | null;
    anonymousId?: string | null;
  }) {
    const { shopifyProductId, shopifyStoreId, shopifyVariantId, userId, anonymousId } = params;
    let { viewOnlyUserUuid } = params;

    if (!shopifyProductId || !shopifyStoreId) {
      throw new Error('shopifyProductId and shopifyStoreId are required');
    }

    // Create a view_only_user uuid if not provided
    if (!viewOnlyUserUuid) {
      const { ViewOnlyUserService } = await import('../viewOnlyUser/viewOnlyUser.service');
      if (!userId) {
        throw new Error('userId is required when creating a view-only user uuid');
      }
      const viewOnlyUserService = new ViewOnlyUserService(this.fastify);
      const vou = await viewOnlyUserService.findOrCreateByUserId(userId);
      viewOnlyUserUuid = vou.uuid;
    }

    return this.fastify.prisma.shopifyProductView.create({
      data: {
        shopifyProductId,
        shopifyStoreId,
        shopifyVariantId: shopifyVariantId || null,
        userId: userId || null,
        viewOnlyUserUuid,
        anonymousId: anonymousId || null,
      },
    });
  }
}

