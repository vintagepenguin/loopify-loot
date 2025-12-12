import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';

export class ShopifyCollectionService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const collection = await this.fastify.prisma.shopifyCollection.findUnique({
      where: { id },
      include: {
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!collection) {
      throw new NotFoundError('ShopifyCollection', id);
    }

    return collection;
  }

  async list() {
    return this.fastify.prisma.shopifyCollection.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyCollection.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyId(shopifyId: string) {
    const collection = await this.fastify.prisma.shopifyCollection.findUnique({
      where: { shopifyId },
      include: {
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!collection) {
      throw new NotFoundError('ShopifyCollection', shopifyId);
    }

    return collection;
  }

  async getByUuid(uuid: string) {
    const collection = await this.fastify.prisma.shopifyCollection.findUnique({
      where: { uuid },
      include: {
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!collection) {
      throw new NotFoundError('ShopifyCollection', uuid);
    }

    return collection;
  }

  /**
   * Create or update from API
   * Mirrors Rails: create_or_update_from_api
   */
  async createOrUpdateFromApi(json: any, shopifyStore: any) {
    const shopifyId = json.id || json.shopifyId;
    if (!shopifyId) {
      throw new Error('Shopify ID is required');
    }

    // Convert API response to model attributes
    const attributes: any = {
      title: json.title,
      handle: json.handle,
      description: json.description || json.bodyHtml,
      image: json.image,
      sortOrder: json.sortOrder,
      ruleSet: json.ruleSet,
      updatedAt: json.updatedAt ? new Date(json.updatedAt) : undefined,
      productIds: json.product_ids || json.products&.map((p: any) => p.id) || [],
    };

    const existing = await this.fastify.prisma.shopifyCollection.findUnique({
      where: { shopifyId: String(shopifyId) },
    });

    if (existing) {
      return await this.fastify.prisma.shopifyCollection.update({
        where: { id: existing.id },
        data: attributes,
      });
    } else {
      const { randomUUID } = await import('crypto');
      return await this.fastify.prisma.shopifyCollection.create({
        data: {
          ...attributes,
          shopifyId: String(shopifyId),
          shopifyStoreId: shopifyStore.id,
          uuid: `ShoCol_${randomUUID()}`,
        },
      });
    }
  }

  /**
   * Get from Shopify API
   * Mirrors Rails: get_from_shopify_api
   */
  async getFromShopifyApi(shopifyStore: any, shopifyCollectionId: string) {
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const gid = `gid://shopify/Collection/${shopifyCollectionId}`;
    return graphqlClient.collections.getCollectionByGid(gid);
  }

  /**
   * Get Shopify GID
   * Mirrors Rails: shopify_gid
   */
  shopifyGid(shopifyCollection: any): string {
    return `gid://shopify/Collection/${shopifyCollection.shopifyId}`;
  }

  /**
   * Get from Shopify Graph API
   * Mirrors Rails: get_from_shopify_graph_api
   */
  async getFromShopifyGraphApi(shopifyCollection: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyCollection.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyCollection.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const gid = this.shopifyGid(shopifyCollection);
    return graphqlClient.collections.getCollectionByGid(gid);
  }

  /**
   * Get image
   * Mirrors Rails: image
   */
  image(shopifyCollection: any): string | null {
    const imageData = shopifyCollection.image as any;
    return imageData?.src || null;
  }

  /**
   * Get products
   * Mirrors Rails: products
   */
  async products(shopifyCollection: any) {
    const productIds = (shopifyCollection.productIds as string[]) || [];
    if (productIds.length === 0) return [];

    return this.fastify.prisma.shopifyProduct.findMany({
      where: {
        shopifyStoreId: shopifyCollection.shopifyStoreId,
        shopifyId: { in: productIds },
      },
    });
  }

  /**
   * Get sub products (alias for products)
   * Mirrors Rails: sub_products (alias for products)
   */
  async subProducts(shopifyCollection: any) {
    return this.products(shopifyCollection);
  }

  /**
   * Formatted title
   * Mirrors Rails: formatted_title
   */
  formattedTitle(shopifyCollection: any): string {
    const title = shopifyCollection.title || '';
    return title.toLowerCase().includes('collection')
      ? title
      : `${title} Collection`;
  }

  /**
   * Update from Shopify API
   * Mirrors Rails: update_from_shopify_api
   */
  async updateFromShopifyApi(shopifyCollection: any) {
    const response = await this.getFromShopifyGraphApi(shopifyCollection);
    const attributes = response.data?.collection;

    if (!attributes) {
      return null;
    }

    return await this.fastify.prisma.shopifyCollection.update({
      where: { id: shopifyCollection.id },
      data: {
        title: attributes.title,
        handle: attributes.handle,
        description: attributes.description || attributes.bodyHtml,
        productIds: attributes.products?.edges?.map((e: any) => extractId(e.node.id)) || shopifyCollection.productIds,
      },
    });
  }

  /**
   * Upsell product in collection?
   * Mirrors Rails: upsell_product_in_collection?
   */
  async upsellProductInCollection(shopifyCollection: any): Promise<boolean> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyCollection.shopifyStoreId },
      include: {
        shopifyUpsellProduct: {
          include: { shopifyProduct: true },
        },
      },
    });

    if (!shopifyStore?.shopifyUpsellProduct?.shopifyProduct) {
      return false;
    }

    const productIds = (shopifyCollection.productIds as string[]) || [];
    return productIds.includes(shopifyStore.shopifyUpsellProduct.shopifyProduct.shopifyId);
  }

  /**
   * Sync products
   * Mirrors Rails: sync_products
   */
  async syncProducts(shopifyCollection: any) {
    const productIds = (shopifyCollection.productIds as string[]) || [];
    if (productIds.length === 0) return;

    const productRecords = await this.fastify.prisma.shopifyProduct.findMany({
      where: {
        shopifyStoreId: shopifyCollection.shopifyStoreId,
        shopifyId: { in: productIds },
      },
    });

    const joinService = new (await import('../shopifyCollectionsProduct/shopifyCollectionsProduct.service'))
      .ShopifyCollectionsProductService(this.fastify);
    await joinService.sync(
      shopifyCollection.id,
      productRecords.map((p) => p.id)
    );
  }
}
