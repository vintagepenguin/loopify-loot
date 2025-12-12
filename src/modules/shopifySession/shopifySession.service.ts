import { FastifyInstance } from 'fastify';
import crypto from 'crypto';
import { NotFoundError, CriticalError } from '../../utils/errors';

export class ShopifySessionService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const session = await this.fastify.prisma.shopifySession.findUnique({
      where: { id },
    });

    if (!session) {
      throw new NotFoundError('ShopifySession', id);
    }

    return session;
  }

  async list() {
    return this.fastify.prisma.shopifySession.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const session = await this.fastify.prisma.shopifySession.findUnique({
      where: { uuid },
    });

    if (!session) {
      throw new NotFoundError('ShopifySession', uuid);
    }

    return session;
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifySession.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.shopifySession.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyOrderId(shopifyOrderId: string) {
    return this.fastify.prisma.shopifySession.findMany({
      where: { shopifyOrderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyUserId(shopifyUserId: string) {
    return this.fastify.prisma.shopifySession.findMany({
      where: { shopifyUserId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByOrderId(orderId: string) {
    return this.fastify.prisma.shopifySession.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Validate input similar to Rails create mutation:
   * requires one of userId / shopifyUserId / anonymousId and a shopifyStoreId
   */
  validateCreateInput(params: {
    userId?: string | null;
    shopifyUserId?: string | null;
    anonymousId?: string | null;
    shopifyStoreId?: string | null;
  }) {
    const { userId, shopifyUserId, anonymousId, shopifyStoreId } = params;
    if (!shopifyStoreId) {
      throw new Error('shopifyStoreId is required');
    }
    const provided = [userId, shopifyUserId, anonymousId].filter((v) => !!v);
    if (provided.length === 0) {
      throw new Error('Provide at least one of userId, shopifyUserId, anonymousId');
    }
    if (provided.length > 1) {
      throw new Error('Only one of userId, shopifyUserId, anonymousId may be provided');
    }
  }

  /**
   * Create session (mirrors Rails create mutation logic)
   */
  async create(params: {
    shopifyStoreId: string;
    userId: string;
    shopifyUserId: string;
    shopifyOrderId?: string | null;
    orderId?: string | null;
    shopifySessionToken?: any;
  }) {
    this.validateCreateInput({
      shopifyStoreId: params.shopifyStoreId,
      userId: params.userId,
      shopifyUserId: params.shopifyUserId,
    });

    const store = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: params.shopifyStoreId },
      include: { businessProfile: true },
    });
    if (!store) throw new NotFoundError('ShopifyStore', params.shopifyStoreId);

    const shopifyUser = await this.fastify.prisma.shopifyUser.findUnique({
      where: { id: params.shopifyUserId },
    });
    if (!shopifyUser) throw new NotFoundError('ShopifyUser', params.shopifyUserId);
    if (shopifyUser.shopifyStoreId !== params.shopifyStoreId) {
      throw new CriticalError('ShopifyUser does not belong to the provided store');
    }
    if (shopifyUser.userId !== params.userId) {
      throw new CriticalError('ShopifyUser user mismatch');
    }

    const user = await this.fastify.prisma.user.findUnique({ where: { id: params.userId } });
    if (!user) throw new NotFoundError('User', params.userId);

    return this.fastify.prisma.shopifySession.create({
      data: {
        uuid: crypto.randomUUID(),
        shopifyStoreId: store.id,
        businessProfileId: store.businessProfileId,
        shopifyUserId: shopifyUser.id,
        userId: user.id,
        shopifyOrderId: params.shopifyOrderId || null,
        orderId: params.orderId || null,
        shopifySessionToken: params.shopifySessionToken || null,
      },
    });
  }
}

