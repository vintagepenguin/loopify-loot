import { GraphQLContext } from '../index';

export const discountResolvers = {
  Query: {
    discount: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.discount.getById(args.id);
    },
    discounts: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.discount.list();
    },
    discountsByBusinessProfile: async (
      _parent: any,
      args: { businessProfileId: string },
      context: GraphQLContext
    ) => {
      return context.services.discount.getByBusinessProfileId(args.businessProfileId);
    },
    discountsByUser: async (
      _parent: any,
      args: { userId: string },
      context: GraphQLContext
    ) => {
      return context.services.discount.getByUserId(args.userId);
    },
    discountsByOrder: async (
      _parent: any,
      args: { orderId: string },
      context: GraphQLContext
    ) => {
      return context.services.discount.getByOrderId(args.orderId);
    },
  },
  Discount: {
    id: (parent: any) => parent.uuid || parent.id, // Rails: method: :uuid
    shopifyDiscountId: (parent: any) => parent.shopifyDiscountId,
    discountType: (parent: any) => parent.discountType,
    discount_type: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: field :discount_type, String, null: false
      // Convert enum to string: FIXED_AMOUNT -> "fixed_amount", etc.
      if (!parent.discountType) return null;
      const typeMap: Record<string, string> = {
        FIXED_AMOUNT: 'fixed_amount',
        PERCENTAGE: 'percentage',
        FREE_SHIPPING: 'free_shipping',
      };
      return typeMap[parent.discountType] || parent.discountType.toLowerCase();
    },
    discountCode: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails uses: discount.code() method which calls discount_generator.discount_code
      return context.services.discount.code(parent.id);
    },
    discount_code: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as discountCode
      return context.services.discount.code(parent.id);
    },
    amountCents: (parent: any) => parent.amountCents,
    amount: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: field :amount, Types::MoneyType, null: true
      return context.services.discount.amount(parent.id);
    },
    orderPercentage: (parent: any) => parent.orderPercentage?.toNumber?.() ?? parent.orderPercentage,
    order_percentage: (parent: any) => parent.orderPercentage?.toNumber?.() ?? parent.orderPercentage,
    expiresAt: (parent: any) => parent.expiresAt?.toISOString(),
    expires_at: (parent: any) => parent.expiresAt?.toISOString(),
    redeemedAt: (parent: any) => parent.redeemedAt?.toISOString(),
    orderId: (parent: any) => parent.orderId,
    businessProfileId: (parent: any) => parent.businessProfileId,
    userId: (parent: any) => parent.userId,
    airdropped: (parent: any) => parent.airdropped,
    uuid: (parent: any) => parent.uuid,
    expired: (parent: any) => parent.expired,
    campaignId: (parent: any) => parent.campaignId,
    productType: (parent: any) => parent.productType,
    product_type: (parent: any) => parent.productType,
    productId: (parent: any) => parent.productId,
    product_id: (parent: any) => parent.productId,
    productVariantIds: (parent: any) => parent.productVariantIds,
    product_variant_ids: (parent: any) => {
      // Rails: field :product_variant_ids, [String]
      if (!parent.productVariantIds) return [];
      if (Array.isArray(parent.productVariantIds)) return parent.productVariantIds;
      return [];
    },
    productVariants: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: field :product_variants, [Types::ShopifyProductType]
      const variants = await context.services.discount.productVariants(parent.id);
      return variants || [];
    },
    product_variants: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as productVariants
      const variants = await context.services.discount.productVariants(parent.id);
      return variants || [];
    },
    minimumPurchaseRequirements: (parent: any) => parent.minimumPurchaseRequirements,
    minimum_purchase_requirements: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: Types::DiscountMinimumPurchaseRequirementsType
      const requirements = (parent.minimumPurchaseRequirements as any) || {};
      return {
        minimum_purchase_amount_cents: requirements.minimum_purchase_amount_cents ?? null,
        minimum_quantity_of_items: requirements.minimum_quantity_of_items ?? null,
      };
    },
    combinesWith: (parent: any) => parent.combinesWith,
    combines_with: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: Types::DiscountCombinesWithType
      const combinesWith = (parent.combinesWith as any) || {};
      return {
        order_discounts: combinesWith.order_discounts ?? false,
        product_discounts: combinesWith.product_discounts ?? false,
        shipping_discounts: combinesWith.shipping_discounts ?? true,
      };
    },
    availableAt: (parent: any) => parent.availableAt.toISOString(),
    available_at: (parent: any) => parent.availableAt.toISOString(),
    extendedAt: (parent: any) => parent.extendedAt?.toISOString(),
    extended_at: (parent: any) => parent.extendedAt?.toISOString(),
    deletedInExternalPlatform: (parent: any) => parent.deletedInExternalPlatform,
    minimumPurchaseAmountCents: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails uses store accessor method
      return context.services.discount.minimumPurchaseAmountCents(parent.id);
    },
    minimum_purchase_amount_cents: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as minimumPurchaseAmountCents
      return context.services.discount.minimumPurchaseAmountCents(parent.id);
    },
    minimumQuantityOfItems: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails uses store accessor method
      return context.services.discount.minimumQuantityOfItems(parent.id);
    },
    minimum_quantity_of_items: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as minimumQuantityOfItems
      return context.services.discount.minimumQuantityOfItems(parent.id);
    },
    combinesWithProductDiscounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails uses store accessor method
      return context.services.discount.combinesWithProductDiscounts(parent.id);
    },
    combines_with_product_discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as combinesWithProductDiscounts
      return context.services.discount.combinesWithProductDiscounts(parent.id);
    },
    combinesWithOrderDiscounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails uses store accessor method
      return context.services.discount.combinesWithOrderDiscounts(parent.id);
    },
    combines_with_order_discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as combinesWithOrderDiscounts
      return context.services.discount.combinesWithOrderDiscounts(parent.id);
    },
    combinesWithShippingDiscounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails uses store accessor method
      return context.services.discount.combinesWithShippingDiscounts(parent.id);
    },
    combines_with_shipping_discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Snake_case version - same as combinesWithShippingDiscounts
      return context.services.discount.combinesWithShippingDiscounts(parent.id);
    },
    orderIdForBoostPurchased: (parent: any) => parent.orderIdForBoostPurchased,
    lastSyncedWithShopifyAt: (parent: any) => parent.lastSyncedWithShopifyAt?.toISOString(),
    createdInShopify: (parent: any) => parent.createdInShopify,
    createdInShopifyAt: (parent: any) => parent.createdInShopifyAt?.toISOString(),
    isFromSubscriptionVariantPurchase: (parent: any) => parent.isFromSubscriptionVariantPurchase,
    is_from_subscription_variant_purchase: (parent: any) => parent.isFromSubscriptionVariantPurchase,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    image_url: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: object.shopify_upsell_product&.discount_image_url || object.initiator.try(:image_url)
      const shopifyUpsellProduct = await context.services.discount.shopifyUpsellProduct(parent.id);
      if (shopifyUpsellProduct?.discountImageUrl) {
        return shopifyUpsellProduct.discountImageUrl;
      }
      // Note: initiator removed, so no fallback
      return null;
    },
    initiator_type: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: field :initiator_type, String
      // Since polymorphic initiator removed, check if orderId exists
      if (parent.orderId) {
        return 'Order';
      }
      return null;
    },
    specific_discount: async (parent: any, _args: {}, context: GraphQLContext) => {
      // Rails: field :specific_discount, Types::SpecificDiscountType, method: :product
      // Returns product/collection based on discount.productType and discount.productId
      if (!parent.productType || !parent.productId) {
        return null;
      }

      const isProduct = parent.productType === 'PRODUCT' || parent.productType === 'SHOPIFY_PRODUCT';
      const isCollection = parent.productType === 'COLLECTION' || parent.productType === 'SHOPIFY_COLLECTION';

      if (isProduct) {
        const product = await context.services.shopifyProduct.getByShopifyId(parent.productId);
        if (!product) return null;

        // Get first image from images array
        let imageUrl = null;
        if (product.images && Array.isArray(product.images) && product.images.length > 0) {
          imageUrl = typeof product.images[0] === 'string' ? product.images[0] : (product.images[0] as any)?.src || null;
        }

        return {
          handle: product.handle || null,
          uuid: product.uuid,
          image: imageUrl,
          priceCents: null, // TODO: Get from product variants
          shopifyId: product.shopifyId,
          productType: parent.productType,
        };
      }

      if (isCollection) {
        const collection = await context.services.shopifyCollection.getByShopifyId(parent.productId);
        if (!collection) return null;

        return {
          handle: collection.handle || null,
          uuid: collection.uuid,
          image: null, // Collections don't have images directly
          priceCents: null,
          shopifyId: collection.shopifyId,
          productType: parent.productType,
        };
      }

      return null;
    },
    businessProfile: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.businessProfileId) return null;
      return context.loaders.businessProfile.loadById(parent.businessProfileId);
    },
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.userId) return null;
      return context.loaders.user.loadById(parent.userId);
    },
    order: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.orderId) return null;
      return context.loaders.order.loadById(parent.orderId);
    },
    shopifyDiscount: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.shopifyDiscountId) return null;
      return context.loaders.shopifyDiscount.loadById(parent.shopifyDiscountId);
    },
  },
};

