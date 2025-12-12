import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError } from '../../utils/errors';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { Money } from '../../utils/money';
import { ShopifyUpsellVariantRuleService } from '../shopifyUpsellVariantRule/shopifyUpsellVariantRule.service';

/**
 * Extract Shopify ID from GID string
 */
function extractId(gid: string): string {
  return gid.split('/').pop() || gid;
}

export class ShopifyUpsellProductVariantService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const variant = await this.fastify.prisma.shopifyUpsellProductVariant.findUnique({
      where: { id },
      include: {
        shopifyUpsellProduct: {
          include: {
            shopifyStore: { include: { businessProfile: true } },
            shopifyProduct: true,
          },
        },
        shopifyUpsellVariantRule: true,
      },
    });

    if (!variant) {
      throw new NotFoundError('ShopifyUpsellProductVariant', id);
    }

    return variant;
  }

  async list() {
    return this.fastify.prisma.shopifyUpsellProductVariant.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByShopifyUpsellProductId(shopifyUpsellProductId: string) {
    return this.fastify.prisma.shopifyUpsellProductVariant.findMany({
      where: { shopifyUpsellProductId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Create variant from input
   * Mirrors Rails: create_variant_from_input
   */
  async createVariantFromInput(businessProfile: any, createParams: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId: businessProfile.id },
      include: {
        shopifyUpsellProduct: {
          include: { shopifyProduct: true },
        },
      },
    });

    if (!shopifyStore?.shopifyUpsellProduct?.shopifyProduct) {
      throw new CriticalError('Shopify upsell product not found');
    }

    const existingVariants = await this.fastify.prisma.shopifyUpsellProductVariant.findMany({
      where: { shopifyUpsellProductId: shopifyStore.shopifyUpsellProduct.id },
    });

    const removeStandaloneVariant = existingVariants.length === 0;

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    // Create variant via GraphQL
    const createVariantResponse = await graphqlClient.products.createProductVariant({
      shopifyProduct: shopifyStore.shopifyUpsellProduct.shopifyProduct,
      shopifyUpsellProductVariantInput: createParams,
      removeStandaloneVariant,
    });

    const userErrors =
      createVariantResponse.data?.productVariantsBulkCreate?.userErrors || [];
    if (userErrors.length > 0) {
      const errorMessage = userErrors[0].message;
      if (errorMessage === 'Option does not exist') {
        // Create the option and retry
        await graphqlClient.products.createLootProductOption(
          shopifyStore.shopifyUpsellProduct.shopifyProduct
        );
        return this.createVariantFromInput(businessProfile, createParams);
      }
      throw new CriticalError(`Error creating product variant in shopify: '${errorMessage}'`);
    }

    const productVariants =
      createVariantResponse.data?.productVariantsBulkCreate?.productVariants || [];
    if (productVariants.length === 0) {
      throw new CriticalError('No variant created in Shopify response');
    }

    const variantData = productVariants[0];
    const shopifyVariantId = variantData.id ? extractId(variantData.id) : null;

    if (!shopifyVariantId) {
      throw new CriticalError('Failed to extract variant ID from Shopify response');
    }

    const isOptionalBoost = !removeStandaloneVariant;
    const subscriptionVariantId = createParams.subscriptionVariantId;
    const isForSubscriptionVariant =
      subscriptionVariantId && isOptionalBoost;
    const isFirstSubscription = subscriptionVariantId && !isOptionalBoost;
    const isSecondSubscription = subscriptionVariantId && isOptionalBoost;

    const shopifyMetafields = variantData.metafields?.edges?.map((e: any) => e.node) || [];

    return await this.fastify.prisma.shopifyUpsellProductVariant.create({
      data: {
        ...createParams,
        shopifyUpsellProductId: shopifyStore.shopifyUpsellProduct.id,
        shopifyProductId: shopifyStore.shopifyUpsellProduct.shopifyProductId,
        shopifyVariantId,
        isOptionalBoost,
        isForSubscriptionVariant: isForSubscriptionVariant || false,
        isFirstSubscription: isFirstSubscription || false,
        isSecondSubscription: isSecondSubscription || false,
        shopifyMetafields,
        rawData: createVariantResponse.data?.productVariantsBulkCreate,
      },
    });
  }

  /**
   * Update variant from input
   * Mirrors Rails: update_variant_from_input
   */
  async updateVariantFromInput(shopifyUpsellProductVariant: any, updateParams: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const updateVariantResponse = await graphqlClient.products.updateProductVariant({
      shopifyUpsellProductVariant,
      shopifyUpsellProductVariantInput: updateParams,
    });

    const userErrors =
      updateVariantResponse.data?.productVariantsBulkUpdate?.userErrors || [];
    if (userErrors.length > 0) {
      const errorMessage = userErrors[0].message;
      if (errorMessage === 'Option does not exist') {
        // Get option name and update
        const shopifyProduct = await this.fastify.prisma.shopifyProduct.findUnique({
          where: { id: shopifyUpsellProductVariant.shopifyProductId || shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyProductId },
        });
        if (!shopifyProduct) {
          throw new CriticalError('ShopifyProduct not found');
        }
        const productResponse = await graphqlClient.products.getProductInformation(
          shopifyProduct.shopifyId,
          'US'
        );
        const optionName = productResponse.data?.product?.options?.[0]?.name;
        if (optionName) {
          await this.fastify.prisma.shopifyUpsellProductVariant.update({
            where: { id: shopifyUpsellProductVariant.id },
            data: { optionName },
          });
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
        return this.updateVariantFromInput(shopifyUpsellProductVariant, updateParams);
      } else if (errorMessage === "Namespace can't be blank") {
        // Clear metafields and retry
        await this.fastify.prisma.shopifyUpsellProductVariant.update({
          where: { id: shopifyUpsellProductVariant.id },
          data: { shopifyMetafields: [] },
        });
        await new Promise((resolve) => setTimeout(resolve, 500));
        return this.updateVariantFromInput(shopifyUpsellProductVariant, updateParams);
      } else {
        throw new CriticalError(
          `Error updating product variant in shopify: '${errorMessage}'`
        );
      }
    }

    // Handle combines_with preservation
    if (
      updateParams.discountAdvancedSettings?.combinesWith &&
      shopifyUpsellProductVariant.discountAdvancedSettings?.combinesWith
    ) {
      const hasNullValue = Object.values(
        updateParams.discountAdvancedSettings.combinesWith
      ).some((v) => v === null);
      if (hasNullValue) {
        updateParams.discountAdvancedSettings.combinesWith =
          shopifyUpsellProductVariant.discountAdvancedSettings.combinesWith;
      }
    }

    const productVariants =
      updateVariantResponse.data?.productVariantsBulkUpdate?.productVariants || [];
    const variantData = productVariants[0];

    const updateData: any = {
      ...updateParams,
      name: variantData?.title || shopifyUpsellProductVariant.name,
      shopifyMetafields:
        variantData?.metafields?.edges?.map((e: any) => e.node) ||
        shopifyUpsellProductVariant.shopifyMetafields,
    };

    await this.fastify.prisma.shopifyUpsellProductVariant.update({
      where: { id: shopifyUpsellProductVariant.id },
      data: updateData,
    });
  }

  /**
   * Destroy in Shopify
   * Mirrors Rails: destroy_in_shopify
   */
  async destroyInShopify(shopifyUpsellProductVariant: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const destroyVariantResponse = await graphqlClient.products.destroyProductVariant({
      shopifyUpsellProductVariant,
    });

    if (destroyVariantResponse.errors) {
      throw new CriticalError('Unable to delete variant in shopify');
    }

    return true;
  }

  /**
   * Perk getters
   */
  creditBackPerk(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.find((p) => p.label === 'credit_back') || null;
  }

  earlyAccessPerk(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.find((p) => p.label === 'early_access') || null;
  }

  carbonOffsetPerk(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.find((p) => p.label === 'carbon_offset') || null;
  }

  shippingProtectionPerk(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.find((p) => p.label === 'shipping_protection') || null;
  }

  freeShippingPerk(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.find((p) => p.label === 'free_shipping') || null;
  }

  customPerks(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.filter((p) => p.label === 'custom_benefit');
  }

  freeReturnsPerk(shopifyUpsellProductVariant: any) {
    const perks = (shopifyUpsellProductVariant.perks as any[]) || [];
    return perks.find((p) => p.label === 'free_returns') || null;
  }

  /**
   * Discount start date
   * Mirrors Rails: discount_start_date
   */
  discountStartDate(shopifyUpsellProductVariant: any): Date {
    if (shopifyUpsellProductVariant.fixedDiscountStartDate) {
      return new Date(shopifyUpsellProductVariant.fixedDiscountStartDate);
    }

    if (shopifyUpsellProductVariant.discountIssuanceTiming !== 'custom_interval') {
      return new Date();
    }

    const days = shopifyUpsellProductVariant.discountIssuanceCustomIntervalDays || 0;
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
  }

  /**
   * Build generic upsell attributes
   * Mirrors Rails: build_generic_upsell_attributes
   */
  buildGenericUpsellAttributes(shopifyUpsellProductVariant: any) {
    return {
      id: shopifyUpsellProductVariant.uuid,
      name: shopifyUpsellProductVariant.name,
      external_id: shopifyUpsellProductVariant.shopifyVariantId,
      description: shopifyUpsellProductVariant.description,
      price: shopifyUpsellProductVariant.priceCents
        ? Money.fromCents(shopifyUpsellProductVariant.priceCents)
        : null,
      perks: shopifyUpsellProductVariant.perks,
      type: 'ShopifyUpsellProductVariant',
      metafields: shopifyUpsellProductVariant.shopifyMetafields,
      discount_settings: this.buildGenericDiscountSettings(shopifyUpsellProductVariant),
    };
  }

  /**
   * Check rules
   * Mirrors Rails: check_rules
   * Rails: return false unless shopify_upsell_variant_rule
   */
  async checkRules(shopifyUpsellProductVariant: any, cart: any, user: any): Promise<boolean> {
    // Get the first rule (Rails uses has_one, but Prisma schema shows has_many)
    // We'll check the first rule by priority
    const rules = await this.fastify.prisma.shopifyUpsellVariantRule.findMany({
      where: { shopifyUpsellProductVariantId: shopifyUpsellProductVariant.id },
      orderBy: { priority: 'asc' },
      take: 1,
    });

    // Rails: return false unless shopify_upsell_variant_rule
    if (!rules || rules.length === 0) {
      return false;
    }

    const rule = rules[0];

    // Get shopifyUser if user is provided
    let shopifyUser = null;
    if (user) {
      // Get shopifyStoreId from variant's included relations or fetch it
      let shopifyStoreId: string | null = null;
      if (shopifyUpsellProductVariant.shopifyUpsellProduct?.shopifyStoreId) {
        shopifyStoreId = shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId;
      } else if (shopifyUpsellProductVariant.shopifyUpsellProductId) {
        // Fetch the shopifyUpsellProduct to get shopifyStoreId
        const shopifyUpsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
          where: { id: shopifyUpsellProductVariant.shopifyUpsellProductId },
          select: { shopifyStoreId: true },
        });
        shopifyStoreId = shopifyUpsellProduct?.shopifyStoreId || null;
      }

      if (shopifyStoreId) {
        shopifyUser = await this.fastify.prisma.shopifyUser.findFirst({
          where: {
            userId: user.id || user,
            shopifyStoreId,
          },
        });
      }
    }

    const ruleService = new ShopifyUpsellVariantRuleService(this.fastify);
    return await ruleService.checkRule(rule, { cart, shopifyUser });
  }

  /**
   * Sync with Shopify GraphQL
   * Mirrors Rails: sync_with_shopify_graphql
   */
  async syncWithShopifyGraphql(shopifyUpsellProductVariant: any) {
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { id: shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId },
      include: { businessProfile: true },
    });

    if (!shopifyStore) {
      throw new NotFoundError('ShopifyStore', shopifyUpsellProductVariant.shopifyUpsellProduct.shopifyStoreId);
    }

    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const graphqlClient = shopifyStoreService.graphqlClient(shopifyStore);

    const shopifyVariantGid = `gid://shopify/ProductVariant/${shopifyUpsellProductVariant.shopifyVariantId}`;
    const response = await graphqlClient.products.getProductVariantByGid(shopifyVariantGid);
    const variantData = response.data?.productVariant;

    if (!variantData) return;

    const updateParams: any = {
      shopifyVariantId: variantData.id ? extractId(variantData.id) : shopifyUpsellProductVariant.shopifyVariantId,
      name: variantData.title,
      priceCents: variantData.price ? Math.round(parseFloat(variantData.price) * 100) : shopifyUpsellProductVariant.priceCents,
    };

    if (variantData.image?.url) {
      updateParams.imageUrl = variantData.image.url;
    }

    if (variantData.metafields?.edges) {
      updateParams.shopifyMetafields = variantData.metafields.edges.map((e: any) => e.node);
    }

    await this.fastify.prisma.shopifyUpsellProductVariant.update({
      where: { id: shopifyUpsellProductVariant.id },
      data: updateParams,
    });
  }

  /**
   * Build generic discount settings
   * Mirrors Rails: build_generic_discount_settings
   */
  private buildGenericDiscountSettings(shopifyUpsellProductVariant: any) {
    return {
      discount_type: shopifyUpsellProductVariant.discountType,
      discount_percentage: shopifyUpsellProductVariant.discountPercentage,
      discount_amount: shopifyUpsellProductVariant.discountAmountCents
        ? Money.fromCents(shopifyUpsellProductVariant.discountAmountCents)
        : null,
      discount_issuance_timing: shopifyUpsellProductVariant.discountIssuanceTiming,
      discount_issuance_custom_interval_days:
        shopifyUpsellProductVariant.discountIssuanceCustomIntervalDays,
      discount_expiration_interval_days:
        shopifyUpsellProductVariant.discountExpirationIntervalDays,
      discount_title: shopifyUpsellProductVariant.discountTitle,
      reward_code_prefix: shopifyUpsellProductVariant.rewardCodePrefix,
      discount_advanced_settings: shopifyUpsellProductVariant.discountAdvancedSettings,
    };
  }

  /**
   * Mark perks changed on daily stat
   * Mirrors Rails: mark_perks_changed_on_daily_stat (after_save callback)
   * Should be called after updating perks
   */
  async markPerksChangedOnDailyStat(shopifyUpsellProductVariant: any) {
    const shopifyUpsellProduct = await this.fastify.prisma.shopifyUpsellProduct.findUnique({
      where: { id: shopifyUpsellProductVariant.shopifyUpsellProductId },
      include: {
        shopifyStore: {
          include: {
            businessProfile: true,
          },
        },
      },
    });

    if (!shopifyUpsellProduct?.shopifyStore?.businessProfile) {
      return;
    }

    const businessProfile = shopifyUpsellProduct.shopifyStore.businessProfile;
    const timezone = businessProfile.settings?.clientTimeZone || 'UTC';

    // Get current date in business timezone
    const now = new Date();
    const today = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
    today.setHours(0, 0, 0, 0);

    // Update daily stat
    try {
      await this.fastify.prisma.clientDailyStat.updateMany({
        where: {
          businessProfileId: businessProfile.id,
          statDate: today,
        },
        data: {
          boostPerksChangedToday: true,
        },
      });
    } catch (error) {
      // Daily stat may not exist yet, that's okay
      this.fastify.log.debug({ error }, 'Could not update daily stat for perks changed');
    }
  }

  /**
   * Validate discount issuance custom interval requirements
   * Mirrors Rails: discount_issuance_custom_interval_requirements
   */
  validateDiscountIssuanceCustomIntervalRequirements(shopifyUpsellProductVariant: any): string | null {
    if (
      shopifyUpsellProductVariant.discountIssuanceTiming === 'custom_interval' &&
      !shopifyUpsellProductVariant.discountIssuanceCustomIntervalDays
    ) {
      return 'discount_issuance_custom_interval_days must be present when discount_issuance_timing is set to custom_interval';
    }
    return null;
  }

  /**
   * Validate discount issuance and expiration requirements
   * Mirrors Rails: discount_issuance_and_expiration_requirements
   */
  validateDiscountIssuanceAndExpirationRequirements(shopifyUpsellProductVariant: any): string | null {
    if (
      shopifyUpsellProductVariant.discountIssuanceTiming === 'custom_interval' &&
      shopifyUpsellProductVariant.discountIssuanceCustomIntervalDays &&
      (!shopifyUpsellProductVariant.discountExpirationIntervalDays ||
        shopifyUpsellProductVariant.discountExpirationIntervalDays <= 0)
    ) {
      return 'discount_expiration_interval_days must be greater than zero';
    }
    return null;
  }
}
