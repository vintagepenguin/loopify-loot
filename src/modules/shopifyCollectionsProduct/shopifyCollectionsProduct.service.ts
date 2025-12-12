import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class ShopifyCollectionsProductService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const collectionProduct = await this.fastify.prisma.shopifyCollectionsProduct.findUnique({
      where: { id },
    });

    if (!collectionProduct) {
      throw new NotFoundError('ShopifyCollectionsProduct', id);
    }

    return collectionProduct;
  }

  async list() {
    return this.fastify.prisma.shopifyCollectionsProduct.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyCollectionId(shopifyCollectionId: string) {
    return this.fastify.prisma.shopifyCollectionsProduct.findMany({
      where: { shopifyCollectionId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyProductId(shopifyProductId: string) {
    return this.fastify.prisma.shopifyCollectionsProduct.findMany({
      where: { shopifyProductId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Sync join rows for a collection and its product IDs (idempotent)
   */
  async sync(shopifyCollectionId: string, shopifyProductIds: string[]) {
    if (!shopifyCollectionId) return;
    await this.fastify.prisma.shopifyCollectionsProduct.deleteMany({
      where: { shopifyCollectionId },
    });
    const data = shopifyProductIds.map((pid) => ({
      shopifyCollectionId,
      shopifyProductId: pid,
    }));
    if (data.length > 0) {
      await this.fastify.prisma.shopifyCollectionsProduct.createMany({
        data,
        skipDuplicates: true,
      });
    }
  }
}

