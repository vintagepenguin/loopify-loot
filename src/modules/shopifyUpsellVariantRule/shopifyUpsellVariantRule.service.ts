import { FastifyInstance } from 'fastify';
import { NotFoundError } from '../../utils/errors';

export class ShopifyUpsellVariantRuleService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const rule = await this.fastify.prisma.shopifyUpsellVariantRule.findUnique({
      where: { id },
      include: {
        shopifyUpsellProductVariant: true,
        shopifyStore: { include: { businessProfile: true } },
      },
    });

    if (!rule) {
      throw new NotFoundError('ShopifyUpsellVariantRule', id);
    }

    return rule;
  }

  async list() {
    return this.fastify.prisma.shopifyUpsellVariantRule.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyStoreId(shopifyStoreId: string) {
    return this.fastify.prisma.shopifyUpsellVariantRule.findMany({
      where: { shopifyStoreId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyUpsellProductVariantId(shopifyUpsellProductVariantId: string) {
    return this.fastify.prisma.shopifyUpsellVariantRule.findUnique({
      where: { shopifyUpsellProductVariantId },
      include: {
        shopifyUpsellProductVariant: true,
        shopifyStore: { include: { businessProfile: true } },
      },
    });
  }

  async create(params: {
    shopifyStoreId: string;
    shopifyUpsellProductVariantId: string;
    ruleType: number;
    value?: string | null;
  }) {
    return this.fastify.prisma.shopifyUpsellVariantRule.create({
      data: {
        shopifyStoreId: params.shopifyStoreId,
        shopifyUpsellProductVariantId: params.shopifyUpsellProductVariantId,
        ruleType: params.ruleType,
        value: params.value || null,
      },
    });
  }

  async update(id: string, params: { ruleType?: number; value?: string | null }) {
    await this.getById(id);
    return this.fastify.prisma.shopifyUpsellVariantRule.update({
      where: { id },
      data: {
        ruleType: params.ruleType,
        value: params.value,
      },
    });
  }

  async delete(id: string) {
    await this.getById(id);
    return this.fastify.prisma.shopifyUpsellVariantRule.delete({
      where: { id },
    });
  }

  /**
   * Check rule
   * Mirrors Rails: check_rule
   */
  async checkRule(
    rule: any,
    params: {
      cart: any;
      shopifyUser?: any;
    }
  ): Promise<boolean> {
    const { cart, shopifyUser } = params;

    // Rails enum: default: 0, shipping_threshold: 1, item_in_cart: 2, previously_purchased_upsell: 3
    // ruleType is stored as Int in Prisma
    switch (rule.ruleType) {
      case 0: // default
        return true;
      case 1: // shipping_threshold
        return this.checkShippingThresholdRule(rule, cart);
      case 2: // item_in_cart
        return this.checkItemInCartRule(rule, cart);
      case 3: // previously_purchased_upsell
        return this.checkForPreviouslyPurchasedUpsell(rule, shopifyUser);
      default:
        throw new Error(`Rule type not implemented: ${rule.ruleType}`);
    }
  }

  /**
   * Check shipping threshold rule
   * Mirrors Rails: check_shipping_threshold_rule
   * Rails: cart[:total_cost_cents] >= value.to_i
   */
  private checkShippingThresholdRule(rule: any, cart: any): boolean {
    // Support both snake_case (Rails) and camelCase (JS) formats
    const cartTotalCents = cart.total_cost_cents || cart.totalCostCents || 0;
    const thresholdValue = parseInt(rule.value) || 0;
    return cartTotalCents >= thresholdValue;
  }

  /**
   * Check item in cart rule
   * Mirrors Rails: check_item_in_cart_rule
   * Rails: cart[:line_items].none? { |line_item| line_item['shopifyProductId'] == value }
   */
  private checkItemInCartRule(rule: any, cart: any): boolean {
    // Support both snake_case (Rails) and camelCase (JS) formats
    const lineItems = cart.line_items || cart.lineItems || [];
    const targetProductId = rule.value;
    return lineItems.some(
      (lineItem: any) =>
        lineItem.shopifyProductId === targetProductId ||
        lineItem.shopify_product_id === targetProductId
    );
  }

  /**
   * Check for previously purchased upsell
   * Mirrors Rails: check_for_previously_purchased_upsell
   */
  private async checkForPreviouslyPurchasedUpsell(
    rule: any,
    shopifyUser: any
  ): Promise<boolean> {
    if (!shopifyUser) return false;

    // Check if user has first time upsell purchase complete
    // This would need to check Order records for the user
    // For now, return based on shopifyUser field if it exists
    return shopifyUser.firstTimeUpsellPurchaseComplete || false;
  }
}
