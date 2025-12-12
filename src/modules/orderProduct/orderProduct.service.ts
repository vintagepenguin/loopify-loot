import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';
import { ShopifyProductService } from '../shopifyProduct/shopifyProduct.service';

export class OrderProductService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const orderProduct = await this.fastify.prisma.orderProduct.findUnique({
      where: { id },
    });

    if (!orderProduct) {
      throw new NotFoundError('OrderProduct', id);
    }

    return orderProduct;
  }

  async list() {
    return this.fastify.prisma.orderProduct.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByOrderId(orderId: string) {
    return this.fastify.prisma.orderProduct.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.orderProduct.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.orderProduct.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get product image URL
   * Mirrors Rails: product_image_url
   */
  async productImageUrl(orderProductId: string): Promise<string | null> {
    const orderProduct = await this.getById(orderProductId);

    if (!orderProduct.shopifyProductId) {
      return null;
    }

    const shopifyProductService = new ShopifyProductService(this.fastify);
    try {
      const shopifyProduct = await shopifyProductService.getByShopifyId(orderProduct.shopifyProductId);
      const images = (shopifyProduct.images as any[]) || [];
      return images[0]?.src || null;
    } catch (error) {
      // If product not found, return null (matching Rails behavior)
      if (error instanceof NotFoundError) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Create order product from Shopify line item
   * Mirrors Rails: Orders::OrderProductProcessor#create_order_product
   */
  async createFromLineItem(params: {
    orderId: string;
    shopifyOrderId: string;
    businessProfileId: string;
    userId: string;
    shopifyStoreId: string;
    lineItem: any;
  }) {
    const { orderId, shopifyOrderId, businessProfileId, userId, shopifyStoreId, lineItem } = params;

    return this.fastify.prisma.orderProduct.create({
      data: {
        orderId,
        businessProfileId,
        userId,
        shopifyStoreId,
        shopifyOrderId,
        lineItemId: String(lineItem.id),
        shopifyProductId: lineItem.product_id ? String(lineItem.product_id) : null,
        shopifyVariantId: lineItem.variant_id ? String(lineItem.variant_id) : null,
        sku: lineItem.sku || null,
        title: lineItem.title || null,
        variantTitle: lineItem.variant_title || null,
        quantity: lineItem.quantity || null,
        price: lineItem.price ? parseFloat(lineItem.price) : null,
        totalDiscount: lineItem.total_discount ? parseFloat(lineItem.total_discount) : 0,
        taxable: lineItem.taxable || false,
        requiresShipping: lineItem.requires_shipping || false,
        fulfillmentStatus: lineItem.fulfillment_status || null,
        vendor: lineItem.vendor || null,
        grams: lineItem.grams || null,
        taxLines: lineItem.tax_lines || {},
        priceSet: lineItem.price_set || {},
        preTaxPrice: lineItem.pre_tax_price ? parseFloat(lineItem.pre_tax_price) : null,
      },
    });
  }

  /**
   * Sync order products from Shopify raw line items (idempotent per order)
   */
  async syncFromShopifyOrder(params: {
    orderId: string;
    shopifyOrderId: string;
    businessProfileId: string;
    userId: string;
    shopifyStoreId: string;
    lineItems: any[];
  }) {
    const { orderId, shopifyOrderId, businessProfileId, userId, shopifyStoreId, lineItems } = params;
    if (!lineItems || lineItems.length === 0) return;

    // Remove existing to simplify idempotency
    await this.fastify.prisma.orderProduct.deleteMany({
      where: { orderId },
    });

    for (const lineItem of lineItems) {
      await this.createFromLineItem({
        orderId,
        shopifyOrderId,
        businessProfileId,
        userId,
        shopifyStoreId,
        lineItem,
      });
    }
  }
}

