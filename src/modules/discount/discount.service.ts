import { FastifyInstance } from 'fastify';
import { NotFoundError, CriticalError, ValidationError } from '../../utils/errors';
import { Money } from '../../utils/money';
import { distanceOfTimeInWords, addDays } from '../../utils/dateHelpers';
import { ShopifyStoreService } from '../shopifyStore/shopifyStore.service';
import { ShopifyDiscountService } from '../shopifyDiscount/shopifyDiscount.service';
import { randomUUID } from 'crypto';
import { QUEUE_NAMES } from '../../config/constants';

type JsonValue = any;

export class DiscountService {
  constructor(private fastify: FastifyInstance) {}

  async getById(id: string) {
    const discount = await this.fastify.prisma.discount.findUnique({
      where: { id },
    });

    if (!discount) {
      throw new NotFoundError('Discount', id);
    }

    return discount;
  }

  async list() {
    return this.fastify.prisma.discount.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUuid(uuid: string) {
    const discount = await this.fastify.prisma.discount.findFirst({
      where: { uuid },
    });

    if (!discount) {
      throw new NotFoundError('Discount', uuid);
    }

    return discount;
  }

  async getByBusinessProfileId(businessProfileId: string) {
    return this.fastify.prisma.discount.findMany({
      where: { businessProfileId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByUserId(userId: string) {
    return this.fastify.prisma.discount.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getByOrderId(orderId: string) {
    return this.fastify.prisma.discount.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ============================================================================
  // Callback Conversion Methods
  // ============================================================================

  /**
   * Validate single amount type
   * Converts Rails before_create :validate_single_amount_type
   */
  async validateSingleAmountType(discount: any) {
    if (discount.amountCents && discount.orderPercentage) {
      throw new ValidationError('Cannot assign fixed amount and order percentage values to discount');
    }
  }

  /**
   * Update discount in Shopify
   * Converts Rails after_update :update_in_shopify
   */
  async updateInShopify(discountId: string, changes: Record<string, any>) {
    const relevantFields = [
      'amount_cents',
      'order_percentage',
      'expires_at',
      'minimum_purchase_requirements',
      'combines_with',
      'available_at',
    ];

    const hasRelevantChanges = relevantFields.some((field) => changes[field] !== undefined);

    if (!hasRelevantChanges) {
      return;
    }

    // Queue UpdateDiscountInShopifyWorker
    await this.fastify.queues[QUEUE_NAMES.DISCOUNT_UPDATE_IN_SHOPIFY].add(
      'update-discount-in-shopify',
      {
        discountId,
        changes,
      }
    );
  }

  /**
   * Sync users to marketing platforms
   * Converts Rails after_update :sync_users_to_marketing_platforms
   */
  async syncUsersToMarketingPlatforms(discountId: string, savedChanges: Record<string, any>) {
    // Run only if something is actually updating (excluding updated_at and last_synced_with_shopify_at)
    const excludedFields = ['updated_at', 'last_synced_with_shopify_at'];
    const hasRelevantChanges = Object.keys(savedChanges).some(
      (key) => !excludedFields.includes(key)
    );

    if (!hasRelevantChanges) {
      return;
    }

    const discount = await this.getById(discountId);
    const users = await this.fastify.prisma.user.findMany({
      where: {
        discounts: {
          some: { id: discountId },
        },
      },
    });

    // Note: This would queue SyncUserToMarketingPlatformWorker for each user
    // For now, we'll just log it
    this.fastify.log.info(
      { discountId, businessProfileId: discount.businessProfileId, usersCount: users.length },
      'Sync users to marketing platforms'
    );
  }

  // ============================================================================
  // Store Accessor Helper Methods
  // ============================================================================

  /**
   * Get value from minimum_purchase_requirements JSON field
   */
  private getMinimumPurchaseRequirement(
    discount: any,
    key: string,
    defaultValue?: any
  ): any {
    const requirements = (discount.minimumPurchaseRequirements as JsonValue) || {};
    return requirements[key] !== undefined ? requirements[key] : defaultValue;
  }

  /**
   * Get value from combines_with JSON field
   */
  private getCombinesWith(discount: any, key: string, defaultValue?: any): any {
    const combinesWith = (discount.combinesWith as JsonValue) || {};
    return combinesWith[key] !== undefined ? combinesWith[key] : defaultValue;
  }

  async minimumPurchaseAmountCents(discountId: string): Promise<number | null> {
    const discount = await this.getById(discountId);
    return this.getMinimumPurchaseRequirement(discount, 'minimum_purchase_amount_cents', null);
  }

  async minimumQuantityOfItems(discountId: string): Promise<number | null> {
    const discount = await this.getById(discountId);
    return this.getMinimumPurchaseRequirement(discount, 'minimum_quantity_of_items', null);
  }

  async combinesWithOrderDiscounts(discountId: string): Promise<boolean> {
    const discount = await this.getById(discountId);
    return this.getCombinesWith(discount, 'order_discounts', false);
  }

  async combinesWithProductDiscounts(discountId: string): Promise<boolean> {
    const discount = await this.getById(discountId);
    return this.getCombinesWith(discount, 'product_discounts', false);
  }

  async combinesWithShippingDiscounts(discountId: string): Promise<boolean> {
    const discount = await this.getById(discountId);
    return this.getCombinesWith(discount, 'shipping_discounts', true);
  }

  // ============================================================================
  // Scope/Query Methods
  // ============================================================================

  /**
   * Get usable discounts (not expired, not redeemed)
   */
  async usable() {
    const now = new Date();
    return this.fastify.prisma.discount.findMany({
      where: {
        expiresAt: {
          gte: now,
        },
        redeemedAt: null,
      },
    });
  }

  /**
   * Get discounts not deleted in external platform
   */
  async notDeletedExternally() {
    return this.fastify.prisma.discount.findMany({
      where: {
        deletedInExternalPlatform: false,
      },
    });
  }

  // ============================================================================
  // Validation Methods
  // ============================================================================

  /**
   * Validate discount_generator_id uniqueness
   */
  async validateDiscountGeneratorUniqueness(
    discountGeneratorId: string | null | undefined,
    discountGeneratorType: string | null | undefined,
    excludeDiscountId?: string
  ): Promise<boolean> {
    if (!discountGeneratorId || !discountGeneratorType) {
      return true; // Allow nil
    }

    const existing = await this.fastify.prisma.discount.findFirst({
      where: {
        shopifyDiscountId: discountGeneratorId,
        id: excludeDiscountId ? { not: excludeDiscountId } : undefined,
      },
    });

    return !existing;
  }

  /**
   * Validate order_percentage is between 0 and 100
   */
  async validateOrderPercentage(orderPercentage: number | null): Promise<boolean> {
    if (orderPercentage === null) {
      return true; // Allow nil
    }

    return orderPercentage > 0 && orderPercentage <= 100;
  }

  // ============================================================================
  // Delegate Methods
  // ============================================================================

  /**
   * Get shopify_upsell_product through business_profile
   */
  async shopifyUpsellProduct(discountId: string) {
    const discount = await this.getById(discountId);
    if (!discount.businessProfileId) {
      return null;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: discount.businessProfileId },
      include: {
        shopifyStore: {
          include: {
            shopifyUpsellProduct: true,
          },
        },
      },
    });

    return businessProfile?.shopifyStore?.shopifyUpsellProduct || null;
  }

  // ============================================================================
  // Class Methods
  // ============================================================================

  /**
   * Generate ecommerce discount
   * Creates DiscountGenerator (ShopifyDiscount) and Discount
   * Mirrors Rails: Discount.generate_ecommerce_discount
   */
  async generateEcommerceDiscount(
    discountParams: Record<string, any>,
    users: any[] = []
  ) {
    const businessProfile = discountParams.business_profile;
    if (!businessProfile) {
      throw new CriticalError('BusinessProfile is required');
    }

    // Validations mirroring Rails
    await this.validateSingleAmountType({
      amountCents: discountParams.amount_cents,
      orderPercentage: discountParams.order_percentage,
    });
    const pctOk = await this.validateOrderPercentage(discountParams.order_percentage || null);
    if (!pctOk) {
      throw new ValidationError('order_percentage must be between 0 and 100');
    }

    // Get shopify_store (business_profile.store)
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId: businessProfile.id },
    });

    if (!shopifyStore) {
      throw new CriticalError('ShopifyStore not found for business profile');
    }

    // Generate ShopifyDiscount (discount_generator)
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const shopifyDiscount = await shopifyStoreService.generateDiscount(
      shopifyStore.id,
      discountParams.amount_cents
    );

    // Create Discount
    const { user, ...discountData } = discountParams;
    
    // Convert Rails enum values to Prisma enum values
    const discountTypeMap: Record<string, 'FIXED_AMOUNT' | 'PERCENTAGE' | 'FREE_SHIPPING'> = {
      fixed_amount: 'FIXED_AMOUNT',
      percentage: 'PERCENTAGE',
      free_shipping: 'FREE_SHIPPING',
    };
    
    const productTypeMap: Record<string, 'COLLECTION' | 'PRODUCT' | 'SHOPIFY_COLLECTION' | 'SHOPIFY_PRODUCT'> = {
      collection: 'COLLECTION',
      product: 'PRODUCT',
      ShopifyCollection: 'SHOPIFY_COLLECTION',
      ShopifyProduct: 'SHOPIFY_PRODUCT',
    };
    
    const discountType = discountParams.discount_type
      ? discountTypeMap[discountParams.discount_type] || 'FIXED_AMOUNT'
      : 'FIXED_AMOUNT';
    
    const productType = discountParams.product_type
      ? productTypeMap[discountParams.product_type] || null
      : null;

    const discount = await this.fastify.prisma.discount.create({
      data: {
        businessProfileId: businessProfile.id,
        shopifyDiscountId: shopifyDiscount.id,
        uuid: `disc_${randomUUID()}`,
        discountType,
        productType,
        amountCents: discountParams.amount_cents || null,
        orderPercentage: discountParams.order_percentage || null,
        airdropped: discountParams.airdropped || false,
        productId: discountParams.product_id || null,
        productVariantIds: discountParams.product_variant_ids || [],
        // Convert dates
        expiresAt: discountParams.expires_at ? new Date(discountParams.expires_at) : addDays(new Date(), 1),
        availableAt: discountParams.available_at ? new Date(discountParams.available_at) : new Date(),
        // JSON fields
        minimumPurchaseRequirements: discountParams.minimum_purchase_requirements || {},
        combinesWith:
          discountParams.combines_with || {
            order_discounts: false,
            product_discounts: false,
            shipping_discounts: true,
          },
        userId: discountParams.user_id || null,
        orderId: discountParams.order_id || null,
        orderIdForBoostPurchased: discountParams.order_id_for_boost_purchased || null,
        isFromSubscriptionVariantPurchase: discountParams.is_from_subscription_variant_purchase || false,
      },
    });

    // Create DiscountUser if user is provided (deprecated but still supported)
    if (user) {
      await this.fastify.prisma.discountUser.create({
        data: {
          discountId: discount.id,
          userId: user.id,
        },
      });
    }

    // Generate discount code in Shopify
    const shopifyDiscountService = new ShopifyDiscountService(this.fastify);
    const usersToUse = users.length > 0 ? users : (user ? [user] : []);
    await shopifyDiscountService.generateDiscountCode(shopifyDiscount, usersToUse);

    // Reload discount to get updated fields from Shopify
    return await this.getById(discount.id);
  }

  /**
   * Create discount with full parameter handling
   * Mirrors Rails: Discount.create
   */
  async create(params: Record<string, any>) {
    const businessProfile = params.business_profile;
    const users = params.users;
    const amount = params.amount;

    if (!businessProfile) {
      throw new CriticalError('BusinessProfile cannot be nil');
    }
    if (!users) {
      throw new CriticalError('Users cannot be nil');
    }
    if (!amount && !params.order_percentage) {
      throw new CriticalError('Amount cannot be nil');
    }
    if (amount && !(amount instanceof Money)) {
      throw new CriticalError('Amount must be a Money object');
    }

    // Shared validation parity
    await this.validateSingleAmountType({
      amountCents: amount ? amount.cents : null,
      orderPercentage: params.order_percentage || null,
    });
    const pctOk = await this.validateOrderPercentage(params.order_percentage || null);
    if (!pctOk) {
      throw new ValidationError('order_percentage must be between 0 and 100');
    }

    // Extract and process parameters
    const orderPercentage = params.order_percentage;
    const discountType = params.discount_type || 'fixed_amount';
    const airdropped = params.airdropped || false;
    const productType = params.product_type;
    const productId = params.product_id;
    const productVariantIds = params.product_variant_ids;
    const initiator = params.initiator;
    const expiresAt = params.expires_at || addDays(new Date(), 1);
    let combinesWith = params.combines_with || {};
    let minimumPurchaseRequirements = params.minimum_purchase_requirements || {};
    const availableAt = params.available_at || new Date();
    let minimumPurchaseAmountCents = params.minimum_purchase_amount_cents;
    let minimumQuantityOfItems = params.minimum_quantity_of_items;
    let combinesWithOrderDiscounts = params.combines_with_order_discounts;
    let combinesWithProductDiscounts = params.combines_with_product_discounts;
    let combinesWithShippingDiscounts = params.combines_with_shipping_discounts;
    let orderIdForBoostPurchased = params.order_id_for_boost_purchased;
    const userId = params.user_id;
    const isFromSubscriptionVariantPurchase = params.is_from_subscription_variant_purchase || false;

    // Handle WalletCard initiator (get discount configuration)
    // Note: WalletCard model doesn't exist in Node yet, so we'll skip this for now
    // if (initiator && initiator.constructor.name === 'WalletCard') {
    //   minimumPurchaseRequirements = initiator.shopify_discount_configuration.minimum_purchase_requirements;
    //   combinesWith = initiator.shopify_discount_configuration.combines_with;
    // }

    // Process minimum purchase requirements
    minimumPurchaseAmountCents = minimumPurchaseAmountCents || 
      (minimumPurchaseRequirements as any)?.minimum_purchase_amount_cents;
    minimumQuantityOfItems = minimumQuantityOfItems || 
      (minimumPurchaseRequirements as any)?.minimum_quantity_of_items;

    // Process combines_with
    combinesWithOrderDiscounts = combinesWithOrderDiscounts || 
      (combinesWith as any)?.order_discounts || false;
    combinesWithProductDiscounts = combinesWithProductDiscounts || 
      (combinesWith as any)?.product_discounts || false;
    combinesWithShippingDiscounts = combinesWithShippingDiscounts || 
      (combinesWith as any)?.shipping_discounts || true;

    // Format minimum purchase requirements
    const formattedMinimumPurchaseRequirements = {
      minimum_purchase_amount_cents: minimumPurchaseAmountCents,
      minimum_quantity_of_items: minimumQuantityOfItems,
    };

    // Format combines_with
    const formattedCombinesWith = {
      order_discounts: combinesWithOrderDiscounts,
      product_discounts: combinesWithProductDiscounts,
      shipping_discounts: combinesWithShippingDiscounts,
    };

    // Handle Order initiator
    if (initiator && (initiator as any).constructor?.name === 'Order') {
      orderIdForBoostPurchased = orderIdForBoostPurchased || (initiator as any)?.id;
    }

    // Get shopify_store
    const shopifyStore = await this.fastify.prisma.shopifyStore.findUnique({
      where: { businessProfileId: businessProfile.id },
    });

    if (!shopifyStore) {
      throw new CriticalError('ShopifyStore not found for business profile');
    }

    // Generate ShopifyDiscount
    const shopifyStoreService = new ShopifyStoreService(this.fastify);
    const shopifyDiscount = await shopifyStoreService.generateDiscount(
      shopifyStore.id,
      amount?.cents || null
    );

    // Convert enums
    const discountTypeMap: Record<string, 'FIXED_AMOUNT' | 'PERCENTAGE' | 'FREE_SHIPPING'> = {
      fixed_amount: 'FIXED_AMOUNT',
      percentage: 'PERCENTAGE',
      free_shipping: 'FREE_SHIPPING',
    };
    
    const productTypeMap: Record<string, 'COLLECTION' | 'PRODUCT' | 'SHOPIFY_COLLECTION' | 'SHOPIFY_PRODUCT'> = {
      collection: 'COLLECTION',
      product: 'PRODUCT',
      ShopifyCollection: 'SHOPIFY_COLLECTION',
      ShopifyProduct: 'SHOPIFY_PRODUCT',
    };

    const prismaDiscountType = discountTypeMap[discountType] || 'FIXED_AMOUNT';
    const prismaProductType = productType ? productTypeMap[productType] || null : null;

    // Create Discount
    const discount = await this.fastify.prisma.discount.create({
      data: {
        businessProfileId: businessProfile.id,
        shopifyDiscountId: shopifyDiscount.id,
        uuid: `disc_${randomUUID()}`,
        discountType: prismaDiscountType,
        productType: prismaProductType,
        amountCents: amount?.cents || null,
        orderPercentage: orderPercentage || null,
        airdropped,
        productId: productId || null,
        productVariantIds: productVariantIds || [],
        expiresAt: expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
        availableAt: availableAt instanceof Date ? availableAt : new Date(availableAt),
        minimumPurchaseRequirements: formattedMinimumPurchaseRequirements,
        minimumPurchaseAmountCents: minimumPurchaseAmountCents || null,
        minimumQuantityOfItems: minimumQuantityOfItems || null,
        combinesWith: formattedCombinesWith,
        combinesWithOrderDiscounts,
        combinesWithProductDiscounts,
        combinesWithShippingDiscounts,
        orderIdForBoostPurchased: orderIdForBoostPurchased || null,
        userId: userId || null,
        isFromSubscriptionVariantPurchase,
      },
    });

    // Handle unlimited use discounts
    const shopifyDiscountService = new ShopifyDiscountService(this.fastify);
    const usersToUse = users.length > 0 ? users : (params.user ? [params.user] : []);

    if (params.unlimited_use === true) {
      if (discountType === 'free_shipping') {
        // Note: createUnlimitedUseFreeShippingDiscount not yet implemented
        // For now, use regular unlimited use discount
        await shopifyDiscountService.createUnlimitedUseDiscount(shopifyDiscount, usersToUse);
      } else {
        await shopifyDiscountService.createUnlimitedUseDiscount(shopifyDiscount, usersToUse);
      }
    } else {
      await shopifyDiscountService.generateDiscountCode(shopifyDiscount, usersToUse);
    }

    // Reload discount to get updated fields
    return await this.getById(discount.id);
  }

  /**
   * Count discounts created this month
   */
  async createdThisMonthCount(businessProfileId: string): Promise<number> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Note: This query includes discount_users count
    // Since initiator_type was removed (polymorphic association), we'll just count all discounts
    // In Rails, this filtered by initiator_type: 'Campaign', but we don't have that field anymore
    const count = await this.fastify.prisma.discount.count({
      where: {
        businessProfileId,
        createdAt: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
    });

    return count;
  }

  // ============================================================================
  // Instance Methods
  // ============================================================================

  /**
   * Mark discount as expired, with extension logic
   */
  async markExpired(discountId: string) {
    const discount = await this.getById(discountId);
    if (discount.expired) {
      return;
    }

    if (!discount.expiresAt || discount.expiresAt >= new Date()) {
      return; // Only expire if past expiration date
    }

    // Check for extension logic
    let newExpiresAt: Date | null = null;

    // Check if initiator has shopify_discount_configuration with extend_discount_days
    // Note: This would require checking the initiator type and its configuration
    // For now, we'll check business_profile.extend_discount_days

    if (!discount.businessProfileId) {
      // Mark as expired if no business profile
      await this.fastify.prisma.discount.update({
        where: { id: discountId },
        data: { expired: true },
      });
      return;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: discount.businessProfileId },
    });

    if (businessProfile && businessProfile.extendDiscountDays > 0 && !discount.extendedAt) {
      newExpiresAt = addDays(new Date(), businessProfile.extendDiscountDays);
    }

    if (newExpiresAt) {
      // Update discount in Shopify and extend expiration
      // Note: This requires Shopify API integration
      this.fastify.log.info({ discountId, newExpiresAt }, 'Extend discount expiration');

      await this.fastify.prisma.discount.update({
        where: { id: discountId },
        data: {
          expiresAt: newExpiresAt,
          extendedAt: new Date(),
        },
      });
      return;
    }

    // Mark as expired
    await this.fastify.prisma.discount.update({
      where: { id: discountId },
      data: { expired: true },
    });
  }

  /**
   * Get human-readable expiration time
   */
  async expirationTime(discountId: string): Promise<string> {
    const discount = await this.getById(discountId);
    if (!discount.expiresAt) {
      return 'Never';
    }
    return distanceOfTimeInWords(new Date(), discount.expiresAt);
  }

  /**
   * Get human-readable available time
   */
  async availableTime(discountId: string): Promise<string> {
    const discount = await this.getById(discountId);
    const now = new Date();

    if (now < discount.availableAt) {
      return distanceOfTimeInWords(now, discount.availableAt);
    } else {
      return 'Now';
    }
  }

  /**
   * Get Shopify product if product_type is product/ShopifyProduct
   * Rails checks: %w[product ShopifyProduct].include?(product_type)
   * Prisma enum values: PRODUCT, SHOPIFY_PRODUCT
   */
  async shopifyProduct(discountId: string) {
    const discount = await this.getById(discountId);
    // Check both Rails string values and Prisma enum values
    if (!discount.productType || !['PRODUCT', 'SHOPIFY_PRODUCT', 'product', 'ShopifyProduct'].includes(discount.productType)) {
      return null;
    }

    if (!discount.productId) {
      return null;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: discount.businessProfileId || '' },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile?.shopifyStore) {
      return null;
    }

    return this.fastify.prisma.shopifyProduct.findFirst({
      where: {
        shopifyId: discount.productId,
        shopifyStoreId: businessProfile.shopifyStore.id,
      },
    });
  }

  /**
   * Get Shopify collection if product_type is collection/ShopifyCollection
   * Rails checks: %w[collection ShopifyCollection].include?(product_type)
   * Prisma enum values: COLLECTION, SHOPIFY_COLLECTION
   */
  async shopifyCollection(discountId: string) {
    const discount = await this.getById(discountId);
    // Check both Rails string values and Prisma enum values
    if (!discount.productType || !['COLLECTION', 'SHOPIFY_COLLECTION', 'collection', 'ShopifyCollection'].includes(discount.productType)) {
      return null;
    }

    if (!discount.productId) {
      return null;
    }

    const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
      where: { id: discount.businessProfileId || '' },
      include: {
        shopifyStore: true,
      },
    });

    if (!businessProfile?.shopifyStore) {
      return null;
    }

    return this.fastify.prisma.shopifyCollection.findFirst({
      where: {
        shopifyId: discount.productId,
        shopifyStoreId: businessProfile.shopifyStore.id,
      },
    });
  }

  /**
   * Calculate price after discount
   */
  async priceAfterDiscount(discountId: string): Promise<string | null> {
    const discount = await this.getById(discountId);
    const shopifyProduct = await this.shopifyProduct(discountId);

    if (!shopifyProduct) {
      return null;
    }

    // Note: shopifyProduct.price would need to be converted from JSON or fetched
    // For now, we'll return null
    // const productPrice = Money.fromCents(shopifyProduct.priceCents || 0);

    if (discount.amountCents) {
      // const discountedPrice = productPrice.subtract(Money.fromCents(discount.amountCents));
      // return discountedPrice.format();
      return null; // Placeholder
    } else if (discount.orderPercentage) {
      // const discountedPrice = productPrice.multiply(1 - discount.orderPercentage / 100);
      // return discountedPrice.format();
      return null; // Placeholder
    }

    return null;
  }

  /**
   * Get product variants for discount
   */
  async productVariants(discountId: string) {
    const discount = await this.getById(discountId);
    if (!discount.productVariantIds) {
      return null;
    }
    // Check both Rails string values and Prisma enum values
    if (!discount.productType || !['PRODUCT', 'SHOPIFY_PRODUCT', 'product', 'ShopifyProduct'].includes(discount.productType)) {
      return null;
    }

    const variantIds = Array.isArray(discount.productVariantIds)
      ? discount.productVariantIds.map((v: any) => parseInt(String(v)))
      : [];
    if (variantIds.length === 0) {
      return [];
    }

    // Fetch products that belong to the same store as the discount's business profile
    const businessProfile = discount.businessProfileId
      ? await this.fastify.prisma.businessProfile.findUnique({
          where: { id: discount.businessProfileId },
          include: { shopifyStore: true },
        })
      : null;

    const shopifyStoreId = businessProfile?.shopifyStore?.id;

    const products = await this.fastify.prisma.shopifyProduct.findMany({
      where: {
        ...(shopifyStoreId ? { shopifyStoreId } : {}),
      },
    });

    // Filter variants in-memory to only requested IDs
    return products
      .map((product) => {
        const variants = (product.variants as any[]) || [];
        const filteredVariants = variants.filter((v) => variantIds.includes(Number(v.id)));
        if (filteredVariants.length === 0) return null;
        return { ...product, variants: filteredVariants };
      })
      .filter(Boolean);
  }

  /**
   * Format combines_with for Shopify GraphQL
   * Rails: combines_with.transform_keys { |key| key.to_s.camelize(:lower) }
   */
  async shopifyFormattedCombinesWith(discountId: string): Promise<Record<string, boolean>> {
    const discount = await this.getById(discountId);
    const combinesWith = (discount.combinesWith as JsonValue) || {};

    if (!combinesWith || Object.keys(combinesWith).length === 0) {
      // Return default values (combine with everything)
      return {
        orderDiscounts: true,
        productDiscounts: true,
        shippingDiscounts: true,
      };
    }

    // Transform all keys to camelCase (Rails: transform_keys { |key| key.to_s.camelize(:lower) })
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(combinesWith)) {
      // Convert snake_case to camelCase
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      result[camelKey] = value as boolean;
    }

    return result;
  }

  /**
   * Format minimum_purchase_requirements for Shopify GraphQL
   * Rails uses: case minimum_purchase_requirements&.keys
   */
  async shopifyFormattedMinimumPurchaseRequirements(
    discountId: string
  ): Promise<Record<string, any>> {
    const discount = await this.getById(discountId);
    const requirements = (discount.minimumPurchaseRequirements as JsonValue) || {};

    const keys = Object.keys(requirements);

    // Rails: when ['minimum_purchase_amount_cents']
    if (keys.length === 1 && keys[0] === 'minimum_purchase_amount_cents') {
      // Custom minimum cart amount
      const amountCents = requirements.minimum_purchase_amount_cents;
      return {
        subtotal: {
          greaterThanOrEqualToSubtotal: Money.fromCents(amountCents).toFloat(),
        },
      };
    }

    // Rails: when ['minimum_quantity_of_items']
    if (keys.length === 1 && keys[0] === 'minimum_quantity_of_items') {
      // Custom minimum item count
      return {
        quantity: {
          greaterThanOrEqualToQuantity: requirements.minimum_quantity_of_items.toString(),
        },
      };
    }

    // Default to minimum cart amount is discount amount if discount is not percent type
    // Rails: if discount_type == 'fixed_amount'
    // Prisma enum: FIXED_AMOUNT
    if ((discount.discountType === 'FIXED_AMOUNT' || discount.discountType === 'fixed_amount') && discount.amountCents) {
      // Rails uses: amount.to_f (where amount is Money object from monetize)
      const amount = await this.amount(discountId);
      if (amount) {
        return {
          subtotal: {
            greaterThanOrEqualToSubtotal: amount.toFloat(),
          },
        };
      }
    }

    return {};
  }

  /**
   * Get discount code from discount_generator
   */
  async code(discountId: string): Promise<string | null> {
    const discount = await this.getById(discountId);
    if (!discount.shopifyDiscountId) {
      return null;
    }

    const shopifyDiscount = await this.fastify.prisma.shopifyDiscount.findUnique({
      where: { id: discount.shopifyDiscountId },
    });

    return shopifyDiscount?.discountCode || null;
  }

  /**
   * Format amount as string
   * Rails: amount.format (where amount is Money from monetize :amount_cents)
   * Note: Rails would raise error if amount_cents is nil, but we return empty string for safety
   */
  async formattedAmount(discountId: string): Promise<string> {
    const discount = await this.getById(discountId);
    if (!discount.amountCents) {
      // Rails would raise NoMethodError if amount_cents is nil
      // We return empty string for safety, but this differs from Rails behavior
      return '';
    }
    return Money.fromCents(discount.amountCents).format();
  }

  /**
   * Get reward code prefix with fallback logic
   */
  async rewardCodePrefix(discountId: string): Promise<string> {
    const discount = await this.getById(discountId);

    // Check initiating_order.purchased_shopify_upsell_variant.reward_code_prefix
    if (discount.orderId) {
      const order = await this.fastify.prisma.order.findUnique({
        where: { id: discount.orderId },
      });

      // Look up purchased variant
      // Note: purchasedShopifyUpsellVariantId is Int in Order
      // In Rails, ShopifyUpsellProductVariant.id is also an integer (bigint)
      // In Node, it might be UUID, so we try both approaches
      if (order?.purchasedShopifyUpsellVariantId) {
        try {
          // Try to find by integer ID (if schema uses integer IDs)
          const variant = await this.fastify.prisma.shopifyUpsellProductVariant.findFirst({
            where: {
              OR: [
                // If id is integer, try direct match
                { id: String(order.purchasedShopifyUpsellVariantId) },
                // If there's a numeric field, try that
                // Note: This depends on your actual schema
              ],
            },
          });

          if (variant?.rewardCodePrefix) {
            return variant.rewardCodePrefix;
          }
        } catch (error) {
          // If lookup fails, continue to next check
          this.fastify.log.debug(
            { error, purchasedShopifyUpsellVariantId: order.purchasedShopifyUpsellVariantId },
            'Could not lookup purchased variant for reward code prefix'
          );
        }
      }

      // Check shopify_upsell_product.reward_code_prefix
      const shopifyUpsellProduct = await this.shopifyUpsellProduct(discountId);
      if (shopifyUpsellProduct?.rewardCodePrefix) {
        return shopifyUpsellProduct.rewardCodePrefix;
      }

      // Use 'LOOT' as default if prefix is empty string
      if (shopifyUpsellProduct?.rewardCodePrefix === '') {
        return 'LOOT';
      }
    }

    // Check initiator.shopify_discount_configuration.reward_code_prefix
    // Note: This would require checking initiator type (WalletCard)
    // For now, skip this check

    // Fallback to business_profile.reward_code_prefix
    if (discount.businessProfileId) {
      const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
        where: { id: discount.businessProfileId },
      });

      if (businessProfile) {
        // Get rewardCodePrefix from businessProfile
        const prefix = (businessProfile as any).rewardCodePrefix;
        return prefix || 'LOOT';
      }
    }

    return 'LOOT';
  }

  /**
   * Get discount title from shopify_upsell_product
   */
  async title(discountId: string): Promise<string | null> {
    const shopifyUpsellProduct = await this.shopifyUpsellProduct(discountId);
    return shopifyUpsellProduct?.discountTitle || null;
  }

  /**
   * Get discount start date with fallback logic
   */
  async startsAt(discountId: string): Promise<Date> {
    const discount = await this.getById(discountId);

    if (discount.availableAt) {
      return discount.availableAt;
    }

    if (discount.orderId) {
      const order = await this.fastify.prisma.order.findUnique({
        where: { id: discount.orderId },
      });

      // Look up purchased variant for discount_start_date
      if (order?.purchasedShopifyUpsellVariantId) {
        try {
          const variant = await this.fastify.prisma.shopifyUpsellProductVariant.findFirst({
            where: {
              OR: [
                { id: String(order.purchasedShopifyUpsellVariantId) },
              ],
            },
          });

          if (variant) {
            // Use ShopifyUpsellProductVariantService to get discount_start_date
            const { ShopifyUpsellProductVariantService } = await import(
              '../shopifyUpsellProductVariant/shopifyUpsellProductVariant.service'
            );
            const variantService = new ShopifyUpsellProductVariantService(this.fastify);
            const startDate = variantService.discountStartDate(variant);
            return startDate;
          }
        } catch (error) {
          this.fastify.log.debug(
            { error, purchasedShopifyUpsellVariantId: order.purchasedShopifyUpsellVariantId },
            'Could not lookup purchased variant for discount start date'
          );
        }
      }

      const shopifyUpsellProduct = await this.shopifyUpsellProduct(discountId);
      // Note: discountStartDate doesn't exist on ShopifyUpsellProduct in the schema
      // This would need to be added or accessed differently
      // For now, skip this check
    }

    return discount.createdAt;
  }

  /**
   * Format purchase requirements as string
   */
  async stringifyPurchaseRequirements(discountId: string): Promise<string> {
    const discount = await this.getById(discountId);
    const requirements = (discount.minimumPurchaseRequirements as JsonValue) || {};
    const keys = Object.keys(requirements);

    if (keys.length === 1 && keys[0] === 'minimum_purchase_amount_cents') {
      if (!discount.businessProfileId) {
        return '';
      }

      const businessProfile = await this.fastify.prisma.businessProfile.findUnique({
        where: { id: discount.businessProfileId },
        include: {
          shopifyStore: true,
        },
      });

      const currencyCode = businessProfile?.shopifyStore?.currencyCode || 'USD';
      const amount = Money.fromCents(requirements.minimum_purchase_amount_cents);
      return `*Valid on orders of ${amount.format()} ${currencyCode} or more`;
    }

    if (keys.length === 1 && keys[0] === 'minimum_quantity_of_items') {
      return `*Valid on orders of ${requirements.minimum_quantity_of_items} items or more`;
    }

    return '';
  }

  // ============================================================================
  // Monetize Helpers
  // ============================================================================

  /**
   * Get amount as Money object
   */
  async amount(discountId: string): Promise<Money | null> {
    const discount = await this.getById(discountId);
    if (discount.amountCents === null) {
      return null;
    }
    return Money.fromCents(discount.amountCents);
  }

  /**
   * Compute discounted price for a product/variant
   * Returns Money or null if not enough data
   */
  async discountedPrice(discountId: string, product: any): Promise<Money | null> {
    const discount = await this.getById(discountId);
    const variants = (product.variants as any[]) || [];
    const targetVariant = variants.find((v) => v.id === discount.productVariantIds?.[0]) || variants[0];
    const basePrice = targetVariant?.price ? Money.fromAmount(parseFloat(targetVariant.price)) : null;
    if (!basePrice) return null;

    if (discount.amountCents) {
      const discounted = basePrice.subtract(Money.fromCents(discount.amountCents));
      return discounted.cents < 0 ? Money.fromCents(0) : discounted;
    }
    if (discount.orderPercentage) {
      const factor = 1 - Number(discount.orderPercentage) / 100;
      return Money.fromCents(Math.max(0, Math.round(basePrice.cents * factor)));
    }
    return basePrice;
  }
}

