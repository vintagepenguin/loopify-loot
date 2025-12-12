import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { Money } from '../../utils/money';
import { QUEUE_NAMES } from '../../config/constants';

/**
 * Extract Shopify ID from GID string
 */
function extractId(gid: string): string {
  return gid.split('/').pop() || gid;
}

/**
 * Translate GraphQL variants to REST format
 * Mirrors Rails: translate_graphql_variants
 */
function translateGraphqlVariants(variantsArray: any[]): any[] {
  return variantsArray.map((variant) => {
    const adminGraphqlApiId = variant.id;
    const id = extractId(variant.id);
    const inventoryItemId = variant.inventoryItem?.id
      ? extractId(variant.inventoryItem.id)
      : null;

    return {
      ...variant,
      admin_graphql_api_id: adminGraphqlApiId,
      id: parseInt(id),
      inventory_item_id: inventoryItemId ? parseInt(inventoryItemId) : null,
    };
  });
}

/**
 * Translate GraphQL media to REST format
 * Mirrors Rails: translate_graphql_media
 */
function translateGraphqlMedia(mediaHash: any): any[] {
  if (!mediaHash?.edges) return [];
  return mediaHash.edges.map((edge: any) => {
    const node = edge.node;
    const id = extractId(node.id);
    return {
      id: parseInt(id),
      graphql_admin_api_id: node.id,
      alt: node.alt,
      src: node.preview?.image?.url || null,
    };
  });
}

/**
 * Translate GraphQL options to REST format
 * Mirrors Rails: translate_graphql_options
 */
function translateGraphqlOptions(options: any[]): any[] {
  if (!options) return [];
  return options.map((option) => ({
    id: parseInt(extractId(option.id)),
    name: option.name,
    values: option.values,
    position: option.position,
  }));
}

export class ShopifyProductService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const product = await this.fastify.prisma.shopifyProduct.findUnique({
      where: { id },
      include: {
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!product) {
      throw new NotFoundError('ShopifyProduct', id);
    }

    return product;
  }

  async list() {
    return this.fastify.prisma.shopifyProduct.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyProduct.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyId(shopifyId: string) {
    const product = await this.fastify.prisma.shopifyProduct.findUnique({
      where: { shopifyId },
      include: {
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!product) {
      throw new NotFoundError('ShopifyProduct', shopifyId);
    }

    return product;
  }

  async getByUuid(uuid: string) {
    const product = await this.fastify.prisma.shopifyProduct.findUnique({
      where: { uuid },
      include: {
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!product) {
      throw new NotFoundError('ShopifyProduct', uuid);
    }

    return product;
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

    // Convert API response to model attributes (underscore keys)
    const attributes: any = {
      title: json.title,
      bodyHtml: json.body_html || json.description_html || json.descriptionHtml,
      handle: json.handle,
      status: json.status,
      tags: json.tags,
      vendor: json.vendor,
      options: json.options,
      variants: json.variants,
      images: json.images,
      metafields: json.metafields,
      rawData: json,
    };

    const existing = await this.fastify.prisma.shopifyProduct.findUnique({
      where: { shopifyId: String(shopifyId) },
    });

    if (existing) {
      const updated = await this.fastify.prisma.shopifyProduct.update({
        where: { id: existing.id },
        data: attributes,
      });
      await this.checkOnlineSalesChannels(updated);
      return updated;
    } else {
      const { randomUUID } = await import('crypto');
      return await this.fastify.prisma.shopifyProduct.create({
        data: {
          ...attributes,
          shopifyId: String(shopifyId),
          shopifyStoreId: shopifyStore.id,
          uuid: `ShoPro_${randomUUID()}`,
        },
      });
    }
  }

  /**
   * Create or update from GraphQL response
   * Mirrors Rails: create_or_update_from_graphql_response
   */
  async createOrUpdateFromGraphqlResponse(graphqlResponseBody: any, shopifyStore: any) {
    const shopifyId = extractId(graphqlResponseBody.id);
    if (!shopifyId) {
      throw new Error('Failed to extract shopify ID from GraphQL response');
    }

    const existing = await this.fastify.prisma.shopifyProduct.findUnique({
      where: { shopifyId },
    });

    const params: any = {
      title: graphqlResponseBody.title,
      status: graphqlResponseBody.status,
      vendor: graphqlResponseBody.vendor,
      bodyHtml: graphqlResponseBody.descriptionHtml,
      handle: graphqlResponseBody.handle,
      tags: graphqlResponseBody.tags,
      options: translateGraphqlOptions(graphqlResponseBody.options),
      variants: translateGraphqlVariants(
        graphqlResponseBody.variants?.edges?.map((e: any) => e.node) || []
      ),
      images: translateGraphqlMedia(graphqlResponseBody.media),
      metafields:
        graphqlResponseBody.metafields?.edges?.map((e: any) => e.node) || [],
      rawData: graphqlResponseBody,
    };

    if (existing) {
      return await this.fastify.prisma.shopifyProduct.update({
        where: { id: existing.id },
        data: params,
      });
    } else {
      const { randomUUID } = await import('crypto');
      return await this.fastify.prisma.shopifyProduct.create({
        data: {
          ...params,
          shopifyId,
          shopifyStoreId: shopifyStore.id,
          uuid: `ShoPro_${randomUUID()}`,
        },
      });
    }
  }

  /**
   * Get from Shopify API
   * Mirrors Rails: get_from_shopify_api
   */
  async getFromShopifyApi(shopifyProduct: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const shopifyGid = this.shopifyGid(shopifyProduct);
    return graphqlClient.products.getProductByGid(shopifyGid);
  }

  /**
   * Get Shopify GID
   * Mirrors Rails: shopify_gid
   */
  shopifyGid(shopifyProduct: any): string {
    return `gid://shopify/Product/${shopifyProduct.shopifyId}`;
  }

  /**
   * Get image
   * Mirrors Rails: image
   */
  image(shopifyProduct: any, variantId?: number): string | null {
    const images = (shopifyProduct.images as any[]) || [];
    if (images.length === 0) return null;
    return images[0]?.src || null;
  }

  /**
   * Get price
   * Mirrors Rails: price
   */
  price(shopifyProduct: any, variantId?: number): Money | null {
    const variants = (shopifyProduct.variants as any[]) || [];
    let variant = null;

    if (variantId) {
      variant = variants.find((v) => v.id === variantId);
    }

    const targetVariant = variant || variants[0];
    if (!targetVariant?.price) return null;

    const priceAmount = parseFloat(targetVariant.price);
    return Money.fromAmount(priceAmount);
  }

  /**
   * Get title (with variant title if applicable)
   * Mirrors Rails: title
   */
  title(shopifyProduct: any, variantId?: number): string {
    const baseTitle = shopifyProduct.title || '';
    if (!variantId) return baseTitle;

    const variants = (shopifyProduct.variants as any[]) || [];
    const variant = variants.find((v) => v.id === variantId);
    const variantTitle = variant?.title;

    if (!variantTitle || variantTitle === 'Default Title') {
      return baseTitle;
    }

    return `${baseTitle} ${variantTitle}`.trim();
  }

  /**
   * Get variant
   * Mirrors Rails: variant
   */
  variant(shopifyProduct: any, variantId: number): any | null {
    if (!variantId) return null;
    const variants = (shopifyProduct.variants as any[]) || [];
    return variants.find((v) => v.id === variantId) || null;
  }

  /**
   * Check online sales channels
   * Mirrors Rails: check_online_sales_channels
   */
  async checkOnlineSalesChannels(shopifyProduct: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const productData = await graphqlClient.products.getProductInformation(
      shopifyProduct.shopifyId
    );

    const resourcePublications =
      productData.data?.product?.resourcePublications?.edges || [];
    let inOnlineSalesChannel = false;

    for (const channelNode of resourcePublications) {
      if (channelNode.node?.publication?.name === 'Online Store') {
        inOnlineSalesChannel = true;
        break;
      }
    }

    await this.fastify.prisma.shopifyProduct.update({
      where: { id: shopifyProduct.id },
      data: { inOnlineSalesChannel },
    });

    if (!inOnlineSalesChannel && shopifyProduct.shopifyUpsellProducts?.length) {
      await this.fastify.queues[QUEUE_NAMES.SHOPIFY_PUBLISH_PRODUCT].add(
        'publish-shopify-product',
        { shopifyProductId: shopifyProduct.id },
        { removeOnComplete: true }
      );
    }
  }

  /**
   * Variants by IDs
   * Mirrors Rails: variants_by_ids
   */
  variantsByIds(shopifyProduct: any, variantIds: number[]): any[] {
    // This would create virtual product instances with variant_id set
    // In TypeScript, we return the product with variant_id metadata
    return variantIds.map((variantId) => ({
      ...shopifyProduct,
      variantId,
    }));
  }

  /**
   * Sub products (all variants)
   * Mirrors Rails: sub_products
   */
  subProducts(shopifyProduct: any): any[] {
    const variants = (shopifyProduct.variants as any[]) || [];
    const variantIds = variants.map((v) => v.id);
    return this.variantsByIds(shopifyProduct, variantIds);
  }

  /**
   * Update upsell product
   * Mirrors Rails: update_upsell_product
   */
  async updateUpsellProduct(shopifyProduct: any) {
    const upsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyProductId: shopifyProduct.id },
    });

    if (!upsellProduct) return;

    await this.fastify.prisma.shopifyUpsellProduct.update({
      where: { id: upsellProduct.id },
      data: {
        productName: shopifyProduct.title,
        productDescription: shopifyProduct.bodyHtml,
        isActive: shopifyProduct.status?.toLowerCase() === 'active',
      },
    });
  }

  /**
   * Update price
   * Mirrors Rails: update_price
   */
  async updatePrice(shopifyProduct: any) {
    const upsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { shopifyProductId: shopifyProduct.id },
    });

    if (!upsellProduct) return;

    const variants = (shopifyProduct.variants as any[]) || [];
    const firstVariant = variants[0];
    if (!firstVariant?.price) return;

    const priceAmount = parseFloat(firstVariant.price);
    const priceCents = Math.round(priceAmount * 100);

    await this.fastify.prisma.shopifyUpsellProduct.update({
      where: { id: upsellProduct.id },
      data: { priceCents },
    });
  }

  /**
   * Price from country code (cached)
   * Mirrors Rails: price_from_country_code
   */
  async priceFromCountryCode(shopifyProduct: any, countryCode: string): Promise<Money | null> {
    const cacheKey = `price_from_country_code_${shopifyProduct.shopifyId}_${countryCode}`;
    const cached = await this.fastify.redis.get(cacheKey);
    if (cached) {
      const amount = parseFloat(cached);
      return Money.fromAmount(amount);
    }

    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const productData = await graphqlClient.products.getProductInformation(
      shopifyProduct.shopifyId,
      countryCode
    );

    const amount =
      productData.data?.product?.contextualPricing?.maxVariantPricing?.price?.amount;
    if (!amount) {
      return null;
    }

    const price = Money.fromAmount(parseFloat(amount));
    await this.fastify.redis.setex(cacheKey, 60, amount.toString());
    return price;
  }

  /**
   * Publish to online sales channel
   * Mirrors Rails: publish_to_online_sales_channel
   */
  async publishToOnlineSalesChannel(shopifyProduct: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const publicationsResponse = await graphqlClient.publications.getPublications();
    const salesChannels =
      publicationsResponse.data?.publications?.edges?.map((e: any) => e.node) || [];
    const onlineStoreChannel = salesChannels.find(
      (ch: any) => ch.name === 'Online Store'
    );

    if (!onlineStoreChannel) {
      throw new Error('Online Store sales channel not found');
    }

    const shopifyGid = this.shopifyGid(shopifyProduct);
    return graphqlClient.publications.publishablePublish({
      shopifyObjectGid: shopifyGid,
      publicationId: onlineStoreChannel.id,
    });
  }

  /**
   * Update variants inventory quantities
   * Mirrors Rails: update_variants_inventory_quantities
   */
  async updateVariantsInventoryQuantities(shopifyProduct: any) {
    const quantities = await this.getVariantsInventoryLocationsAndQuantities(shopifyProduct);
    await this.fastify.prisma.shopifyProduct.update({
      where: { id: shopifyProduct.id },
      data: { variantsInventoryQuantities: quantities },
    });
  }

  /**
   * Get variants inventory locations and quantities
   * Mirrors Rails: get_variants_inventory_locations_and_quantities
   */
  async getVariantsInventoryLocationsAndQuantities(shopifyProduct: any): Promise<any[]> {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const variants = (shopifyProduct.variants as any[]) || [];
    const results = [];

    for (const variant of variants) {
      const adminGraphqlApiId = variant.admin_graphql_api_id || variant.id;
      if (!adminGraphqlApiId) continue;

      const inventoryResponse = await graphqlClient.products.getProductVariantInventoryQuantities(
        adminGraphqlApiId
      );

      const inventoryItems =
        inventoryResponse.data?.productVariant?.inventoryItem?.inventoryLevels?.edges?.map(
          (e: any) => e.node
        ) || [];

      results.push({
        variant_title: variant.title,
        variant_id: variant.id,
        inventory_items: inventoryItems,
      });
    }

    return results;
  }

  /**
   * Shopify orders including this product
   * Mirrors Rails: shopify_orders_including_this_product
   */
  async shopifyOrdersIncludingThisProduct(
    shopifyProduct: any,
    startDate?: Date,
    endDate?: Date
  ) {
    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate || new Date();

    // Query orders where raw_data line_items includes this product
    const orders = await this.fastify.prisma.shopifyOrder.findMany({
      where: {
        shopifyStoreId: shopifyProduct.shopifyStoreId,
        createdAt: {
          gte: start,
          lte: end,
        },
      },
    });

    // Filter orders that include this product in line_items
    return orders.filter((order) => {
      const rawData = order.rawData as any;
      const lineItems = rawData?.line_items || [];
      return lineItems.some((item: any) => item.product_id === shopifyProduct.shopifyId);
    });
  }

  /**
   * Get ordered variants quantities
   * Mirrors Rails: get_ordered_variants_quantities
   */
  async getOrderedVariantsQuantities(
    shopifyProduct: any,
    startDate?: Date,
    endDate?: Date
  ): Promise<any[] | null> {
    const orders = await this.shopifyOrdersIncludingThisProduct(
      shopifyProduct,
      startDate,
      endDate
    );

    if (orders.length === 0) return null;

    const variantQuantities: Record<
      number,
      { quantity: number; variantTitle: string | null }
    > = {};

    for (const order of orders) {
      const rawData = order.rawData as any;
      const lineItems = rawData?.line_items || [];

      for (const lineItem of lineItems) {
        if (lineItem.product_id !== shopifyProduct.shopifyId) continue;

        const variantId = lineItem.variant_id;
        if (!variantId) continue;

        if (!variantQuantities[variantId]) {
          variantQuantities[variantId] = {
            quantity: 0,
            variantTitle: lineItem.variant_title || null,
          };
        }

        variantQuantities[variantId].quantity += lineItem.quantity || 0;
      }
    }

    return Object.entries(variantQuantities).map(([variantId, data]) => ({
      variant_id: parseInt(variantId),
      quantity: data.quantity,
      variant_title: data.variantTitle,
    }));
  }

  /**
   * Days of supply
   * Mirrors Rails: days_of_supply
   */
  async daysOfSupply(shopifyProduct: any, startDate?: Date, endDate?: Date) {
    const variants = (shopifyProduct.variants as any[]) || [];
    if (variants.length === 0) return null;

    const orderedVariantsQuantities = await this.getOrderedVariantsQuantities(
      shopifyProduct,
      startDate,
      endDate
    );
    if (!orderedVariantsQuantities) {
      return [{ variant_id: null, days: 0.0 }];
    }

    const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate || new Date();
    const daysBetween = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    const inventoryDaysLeft = [];

    for (const orderedVariantQuantity of orderedVariantsQuantities) {
      const variant = variants.find((v) => v.id === orderedVariantQuantity.variant_id);
      if (!variant) continue;

      const availableQuantity = await this.variantInventoryAvailableQuantity(
        shopifyProduct,
        variant
      );
      if (!availableQuantity || availableQuantity <= 0) {
        inventoryDaysLeft.push({ variant_id: variant.id, days: 0.0 });
        continue;
      }

      const averageOrdersPerDay = orderedVariantQuantity.quantity / daysBetween;
      if (averageOrdersPerDay === 0) {
        inventoryDaysLeft.push({ variant_id: variant.id, days: Infinity });
        continue;
      }

      const daysOfSupply = availableQuantity / averageOrdersPerDay;
      inventoryDaysLeft.push({
        variant_id: variant.id,
        days: Math.round(daysOfSupply * 100) / 100,
      });
    }

    return inventoryDaysLeft;
  }

  /**
   * Weeks of supply
   * Mirrors Rails: weeks_of_supply
   */
  async weeksOfSupply(shopifyProduct: any, startDate?: Date, endDate?: Date) {
    const variantsDaysOfSupply = await this.daysOfSupply(shopifyProduct, startDate, endDate);
    if (!variantsDaysOfSupply) return null;

    return variantsDaysOfSupply.map((item) => ({
      variant_id: item.variant_id,
      weeks: Math.round((item.days / 7.0) * 100) / 100,
    }));
  }

  /**
   * Months of supply
   * Mirrors Rails: months_of_supply
   */
  async monthsOfSupply(shopifyProduct: any, startDate?: Date, endDate?: Date) {
    const variantsDaysOfSupply = await this.daysOfSupply(shopifyProduct, startDate, endDate);
    if (!variantsDaysOfSupply) return null;

    return variantsDaysOfSupply.map((item) => ({
      variant_id: item.variant_id,
      months: Math.round((item.days / 30.4375) * 100) / 100, // Average days per month
    }));
  }

  /**
   * Inventory run out date
   * Mirrors Rails: inventory_run_out_date
   */
  async inventoryRunOutDate(shopifyProduct: any, startDate?: Date, endDate?: Date) {
    const variantsDaysOfSupply = await this.daysOfSupply(shopifyProduct, startDate, endDate);
    if (!variantsDaysOfSupply) return null;

    const now = new Date();

    return variantsDaysOfSupply.map((item) => {
      const runOutDate = new Date(now);
      runOutDate.setDate(runOutDate.getDate() + Math.floor(item.days));
      return {
        variant_id: item.variant_id,
        date: runOutDate,
      };
    });
  }

  /**
   * Excess inventory quantities
   * Mirrors Rails: excess_inventory_quantities
   */
  async excessInventoryQuantities(
    shopifyProduct: any,
    startDate: Date,
    endDate: Date,
    targetDaysOfInventory: number
  ) {
    const variants = (shopifyProduct.variants as any[]) || [];
    if (variants.length === 0) return null;

    const orderedVariantsQuantities = await this.getOrderedVariantsQuantities(
      shopifyProduct,
      startDate,
      endDate
    );
    if (!orderedVariantsQuantities) return null;

    const daysBetween = Math.ceil(
      (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)
    );

    const excessInventory = [];

    for (const orderedVariantQuantity of orderedVariantsQuantities) {
      const variant = variants.find((v) => v.id === orderedVariantQuantity.variant_id);
      if (!variant) continue;

      const availableQuantity = await this.variantInventoryAvailableQuantity(
        shopifyProduct,
        variant
      );
      if (!availableQuantity || availableQuantity <= 0) {
        excessInventory.push({ variant_id: variant.id, excess_inventory_quantity: 0 });
        continue;
      }

      const averageOrdersPerDay = orderedVariantQuantity.quantity / daysBetween;
      const excessInventoryQuantity =
        availableQuantity - averageOrdersPerDay * targetDaysOfInventory;

      excessInventory.push({
        variant_id: variant.id,
        excess_inventory_quantity: excessInventoryQuantity,
      });
    }

    return excessInventory;
  }

  /**
   * Variant inventory available quantity
   * Mirrors Rails: variant_inventory_available_quantity
   */
  async variantInventoryAvailableQuantity(
    shopifyProduct: any,
    variant: any
  ): Promise<number | null> {
    const quantities = await this.getVariantsInventoryLocationsAndQuantities(shopifyProduct);
    const variantData = quantities.find(
      (q) => q.variant_id === variant.id || q.variant_id === parseInt(String(variant.id))
    );

    if (!variantData?.inventory_items) return null;

    let totalAvailable = 0;
    for (const item of variantData.inventory_items) {
      const quantities = item.quantities || [];
      const available = quantities.find((q: any) => q.name === 'available');
      if (available) {
        totalAvailable += available.quantity || 0;
      }
    }

    return totalAvailable;
  }

  /**
   * Sync with Shopify GraphQL
   * Mirrors Rails: sync_with_shopify_graphql
   */
  async syncWithShopifyGraphql(shopifyProduct: any) {
    const shopifyResponse = await this.getFromShopifyApi(shopifyProduct);
    const productData = shopifyResponse.data?.product;

    if (!productData) return;

    // Remove edges and nodes keys
    const metafields =
      productData.metafields?.edges?.map((e: any) => e.node) || [];
    const media = productData.media?.edges?.map((e: any) => e.node) || [];
    const variants = productData.variants?.edges?.map((e: any) => e.node) || [];

    await this.fastify.prisma.shopifyProduct.update({
      where: { id: shopifyProduct.id },
      data: {
        shopifyId: extractId(productData.id),
        title: productData.title,
        bodyHtml: productData.descriptionHtml,
        handle: productData.handle,
        status: productData.status,
        tags: productData.tags,
        vendor: productData.vendor,
        options: productData.options,
        metafields,
        images: media,
        variants: translateGraphqlVariants(variants),
        rawData: shopifyResponse,
      },
    });
  }

  /**
   * Get product image
   * Mirrors Rails: image
   * Returns the first product image URL
   */
  image(shopifyProduct: any): string | null {
    const images = shopifyProduct.images || [];
    if (images.length === 0) return null;

    // Handle GraphQL format (edges/nodes) or direct array
    const firstImage = Array.isArray(images) ? images[0] : images.edges?.[0]?.node;
    return firstImage?.preview?.image?.url || firstImage?.url || firstImage?.originalSrc || null;
  }

  /**
   * Get product price
   * Mirrors Rails: price
   * Returns the price of the first variant
   */
  price(shopifyProduct: any): string | null {
    const variants = shopifyProduct.variants || [];
    if (variants.length === 0) return null;

    // Handle GraphQL format (edges/nodes) or direct array
    const firstVariant = Array.isArray(variants) ? variants[0] : variants.edges?.[0]?.node;
    return firstVariant?.price || null;
  }

  /**
   * Get product title
   * Mirrors Rails: title
   */
  title(shopifyProduct: any): string | null {
    return shopifyProduct.title || null;
  }

  /**
   * Get product variant
   * Mirrors Rails: variant
   * Returns the first variant
   */
  variant(shopifyProduct: any): any | null {
    const variants = shopifyProduct.variants || [];
    if (variants.length === 0) return null;

    // Handle GraphQL format (edges/nodes) or direct array
    return Array.isArray(variants) ? variants[0] : variants.edges?.[0]?.node || null;
  }

  /**
   * Get variants by IDs
   * Mirrors Rails: variants_by_ids
   * Returns variants matching the provided IDs
   */
  variantsByIds(shopifyProduct: any, variantIds: string[]): any[] {
    const variants = shopifyProduct.variants || [];
    const variantArray = Array.isArray(variants) ? variants : variants.edges?.map((e: any) => e.node) || [];

    return variantArray.filter((v: any) => {
      const variantId = extractId(v.id) || v.shopifyId;
      return variantIds.includes(variantId);
    });
  }

  /**
   * Get sub products
   * Mirrors Rails: sub_products
   * Returns related sub products (if any exist in the schema)
   */
  async subProducts(shopifyProduct: any): Promise<any[]> {
    // This would query for related ShopifySubProduct records
    // For now, return empty array as sub_products may not be implemented yet
    try {
      const subProducts = await this.fastify.prisma.shopifySubProduct.findMany({
        where: {
          shopifyProductId: shopifyProduct.id,
        },
      });
      return subProducts;
    } catch (error) {
      // ShopifySubProduct model may not exist yet
      return [];
    }
  }
}
