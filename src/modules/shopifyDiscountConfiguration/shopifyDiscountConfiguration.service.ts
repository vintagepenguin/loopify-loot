import { FastifyInstance } from 'fastify';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { Money } from '../../utils/money';

export class ShopifyDiscountConfigurationService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const config = await this.fastify.prisma.shopifyDiscountConfiguration.findUnique({
      where: { id },
      include: {
        businessProfile: true,
      },
    });

    if (!config) {
      throw new NotFoundError('ShopifyDiscountConfiguration', id);
    }

    return config;
  }

  async list() {
    return this.fastify.prisma.shopifyDiscountConfiguration.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.shopifyDiscountConfiguration.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async upsertForBusinessProfile(businessProfileId: string, data: any) {
    const existing = await this.fastify.prisma.shopifyDiscountConfiguration.findFirst({
      where: { businessProfileId },
    });
    if (existing) {
      return this.update(existing.id, data);
    }
    return this.create({ businessProfileId, ...data });
  }

  async create(data: {
    businessProfileId: string;
    amountCents?: number | null;
    percent?: number | null;
    startsAt: Date;
    endsAt: Date;
    rewardCodePrefix?: string | null;
    willBeAirdropped?: boolean;
    extendDiscountDays?: number | null;
    shopifyObjectType?: string | null;
    shopifyObjectId?: string | null;
    variantIds?: any;
    combinesWith?: any;
    minimumPurchaseRequirements?: any;
    integrationCustomerSegments?: any;
    configurationForType?: string | null;
    configurationForId?: string | null;
  }) {
    // Rails validation: amount_cents_xor_percent
    if (data.amountCents != null && data.percent != null) {
      throw new ValidationError('Specify an amount or a percent, not both');
    }
    if (data.amountCents == null && data.percent == null) {
      throw new ValidationError('Specify either an amount or a percent');
    }

    // Rails: before_create :validate_integration_customer_segments
    // TODO: Implement Klaviyo validation when API client is available
    if (data.integrationCustomerSegments) {
      this.fastify.log.info('Integration customer segments validation skipped - Klaviyo client not implemented');
    }

    return this.fastify.prisma.shopifyDiscountConfiguration.create({
      data: {
        businessProfileId: data.businessProfileId,
        amountCents: data.amountCents,
        percent: data.percent,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        rewardCodePrefix: data.rewardCodePrefix,
        willBeAirdropped: data.willBeAirdropped ?? false,
        extendDiscountDays: data.extendDiscountDays,
        shopifyObjectType: data.shopifyObjectType,
        shopifyObjectId: data.shopifyObjectId,
        variantIds: data.variantIds,
        combinesWith: data.combinesWith,
        minimumPurchaseRequirements: data.minimumPurchaseRequirements,
        integrationCustomerSegments: data.integrationCustomerSegments,
        configurationForType: data.configurationForType,
        configurationForId: data.configurationForId,
      },
    });
  }

  async update(id: string, data: {
    amountCents?: number | null;
    percent?: number | null;
    startsAt?: Date;
    endsAt?: Date;
    rewardCodePrefix?: string | null;
    willBeAirdropped?: boolean;
    extendDiscountDays?: number | null;
    shopifyObjectType?: string | null;
    shopifyObjectId?: string | null;
    variantIds?: any;
    combinesWith?: any;
    minimumPurchaseRequirements?: any;
    integrationCustomerSegments?: any;
    configurationForType?: string | null;
    configurationForId?: string | null;
  }) {
    const existing = await this.getById(id);

    // Rails validation: amount_cents_xor_percent
    const newAmountCents = data.amountCents !== undefined ? data.amountCents : existing.amountCents;
    const newPercent = data.percent !== undefined ? data.percent : existing.percent;

    if (newAmountCents != null && newPercent != null) {
      throw new ValidationError('Specify an amount or a percent, not both');
    }
    if (newAmountCents == null && newPercent == null) {
      throw new ValidationError('Specify either an amount or a percent');
    }

    // Rails: before_create :validate_integration_customer_segments
    if (data.integrationCustomerSegments) {
      this.fastify.log.info('Integration customer segments validation skipped - Klaviyo client not implemented');
    }

    return this.fastify.prisma.shopifyDiscountConfiguration.update({
      where: { id },
      data,
    });
  }

  async delete(id: string) {
    await this.getById(id);
    return this.fastify.prisma.shopifyDiscountConfiguration.delete({
      where: { id },
    });
  }

  /**
   * Rails: monetize :amount_cents
   * Get amount as Money object
   */
  async amount(configId: string): Promise<Money | null> {
    const config = await this.getById(configId);
    if (!config.amountCents) return null;
    return Money.fromCents(config.amountCents);
  }

  /**
   * Rails: def generate_discount_params(users:)
   * Generate discount parameters from configuration
   */
  async generateDiscountParams(configId: string, userIds: string[]): Promise<{
    airdropped: boolean;
    amount: Money | null;
    availableAt: Date;
    discountType: 'fixed_amount' | 'percentage';
    expiresAt: Date;
    orderPercentage: number | null;
    productId: string | null;
    productType: string | null;
    productVariantIds: any;
    userIds: string[];
  }> {
    const config = await this.getById(configId);

    const discountType = config.amountCents != null ? 'fixed_amount' : 'percentage';
    const amount = config.amountCents ? Money.fromCents(config.amountCents) : null;
    const combinesWith = (config.combinesWith as any) || {};
    const formattedCombinesWith = {
      order_discounts: combinesWith.order_discounts ?? false,
      product_discounts: combinesWith.product_discounts ?? false,
      shipping_discounts: combinesWith.shipping_discounts ?? true,
    };
    const minimumPurchaseRequirements = (config.minimumPurchaseRequirements as any) || {};

    return {
      airdropped: config.willBeAirdropped,
      amount,
      availableAt: config.startsAt,
      discountType,
      expiresAt: config.endsAt,
      orderPercentage: config.percent,
      productId: config.shopifyObjectId,
      productType: config.shopifyObjectType,
      productVariantIds: config.variantIds,
      combinesWith: formattedCombinesWith,
      minimumPurchaseRequirements,
      userIds,
    };
  }

  /**
   * Rails: store accessor for combines_with
   * Get combines_with as structured object
   */
  async combinesWith(configId: string): Promise<{
    order_discounts: boolean;
    product_discounts: boolean;
    shipping_discounts: boolean;
  }> {
    const config = await this.getById(configId);
    const combinesWith = (config.combinesWith as any) || {};
    return {
      order_discounts: combinesWith.order_discounts ?? false,
      product_discounts: combinesWith.product_discounts ?? false,
      shipping_discounts: combinesWith.shipping_discounts ?? true,
    };
  }

  /**
   * Rails: store accessor for minimum_purchase_requirements
   * Get minimum_purchase_requirements as structured object
   */
  async minimumPurchaseRequirements(configId: string): Promise<{
    minimum_purchase_amount_cents: number | null;
    minimum_quantity_of_items: number | null;
  }> {
    const config = await this.getById(configId);
    const requirements = (config.minimumPurchaseRequirements as any) || {};
    return {
      minimum_purchase_amount_cents: requirements.minimum_purchase_amount_cents ?? null,
      minimum_quantity_of_items: requirements.minimum_quantity_of_items ?? null,
    };
  }
}

