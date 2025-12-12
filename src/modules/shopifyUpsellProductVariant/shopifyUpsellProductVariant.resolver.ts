import { GraphQLContext } from '../index';

export const shopifyUpsellProductVariantResolvers = {
  Query: {
    shopifyUpsellProductVariant: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellProductVariant.getById(args.id);
    },
    shopifyUpsellProductVariants: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellProductVariant.list();
    },
    shopifyUpsellProductVariantsByProduct: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellProductVariant.getByShopifyUpsellProductId(args.shopifyUpsellProductId);
    },
  },
  ShopifyUpsellProductVariant: {
    id: (parent: any) => parent.id,
    shopifyUpsellProductId: (parent: any) => parent.shopifyUpsellProductId,
    uuid: (parent: any) => parent.uuid,
    offerConditions: (parent: any) => parent.offerConditions,
    perks: (parent: any) => parent.perks,
    imageUrl: (parent: any) => parent.imageUrl,
    imageShopifyId: (parent: any) => parent.imageShopifyId,
    discountType: (parent: any) => parent.discountType,
    discountAmountCents: (parent: any) => parent.discountAmountCents,
    discountPercentage: (parent: any) => parent.discountPercentage,
    priceCents: (parent: any) => parent.priceCents,
    shopifyVariantId: (parent: any) => parent.shopifyVariantId,
    shopifyProductId: (parent: any) => parent.shopifyProductId,
    discountIssuanceTiming: (parent: any) => parent.discountIssuanceTiming,
    discountIssuanceCustomIntervalDays: (parent: any) => parent.discountIssuanceCustomIntervalDays,
    discountExpirationIntervalDays: (parent: any) => parent.discountExpirationIntervalDays,
    name: (parent: any) => parent.name,
    description: (parent: any) => parent.description,
    discountTitle: (parent: any) => parent.discountTitle,
    rewardCodePrefix: (parent: any) => parent.rewardCodePrefix,
    discountAdvancedSettings: (parent: any) => parent.discountAdvancedSettings,
    shopifyMetafields: (parent: any) => parent.shopifyMetafields,
    rawData: (parent: any) => parent.rawData,
    fixedDiscountStartDate: (parent: any) => parent.fixedDiscountStartDate?.toISOString(),
    optionName: (parent: any) => parent.optionName,
    subscriptionVariantId: (parent: any) => parent.subscriptionVariantId,
    sellingPlanId: (parent: any) => parent.sellingPlanId,
    isForSubscriptionVariant: (parent: any) => parent.isForSubscriptionVariant,
    boostSubtitle: (parent: any) => parent.boostSubtitle,
    isOptionalBoost: (parent: any) => parent.isOptionalBoost,
    isFirstSubscription: (parent: any) => parent.isFirstSubscription,
    isSecondSubscription: (parent: any) => parent.isSecondSubscription,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyUpsellProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyUpsellProduct.loadById(parent.shopifyUpsellProductId);
    },
    shopifyUpsellVariantRules: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellVariantRule.getByShopifyUpsellProductVariantId(parent.id);
    },
    creditBackPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.creditBackPerk(parent);
    },
    earlyAccessPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.earlyAccessPerk(parent);
    },
    carbonOffsetPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.carbonOffsetPerk(parent);
    },
    shippingProtectionPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.shippingProtectionPerk(parent);
    },
    freeShippingPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.freeShippingPerk(parent);
    },
    customPerks: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.customPerks(parent);
    },
    freeReturnsPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.freeReturnsPerk(parent);
    },
    discountStartDate: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.discountStartDate(parent).toISOString();
    },
    buildGenericUpsellAttributes: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.buildGenericUpsellAttributes(parent);
    },
    checkRules: async (
      parent: any,
      args: { cart: any; userId?: string },
      context: GraphQLContext
    ) => {
      const user = args.userId ? await context.services.user.getById(args.userId) : null;
      return context.services.shopifyUpsellProductVariant.checkRules(parent, args.cart, user);
    },
  },
  Mutation: {
    createVariantFromInput: async (
      _parent: any,
      args: { businessProfileId: string; createParams: any },
      context: GraphQLContext
    ) => {
      const businessProfile = await context.services.businessProfile.getById(args.businessProfileId);
      return context.services.shopifyUpsellProductVariant.createVariantFromInput(
        businessProfile,
        args.createParams
      );
    },
    updateVariantFromInput: async (
      _parent: any,
      args: { shopifyUpsellProductVariantId: string; updateParams: any },
      context: GraphQLContext
    ) => {
      const variant = await context.services.shopifyUpsellProductVariant.getById(
        args.shopifyUpsellProductVariantId
      );
      await context.services.shopifyUpsellProductVariant.updateVariantFromInput(variant, args.updateParams);
      return await context.services.shopifyUpsellProductVariant.getById(args.shopifyUpsellProductVariantId);
    },
    destroyVariantInShopify: async (
      _parent: any,
      args: { shopifyUpsellProductVariantId: string },
      context: GraphQLContext
    ) => {
      const variant = await context.services.shopifyUpsellProductVariant.getById(
        args.shopifyUpsellProductVariantId
      );
      await context.services.shopifyUpsellProductVariant.destroyInShopify(variant);
      return true;
    },
    syncVariantWithShopify: async (
      _parent: any,
      args: { shopifyUpsellProductVariantId: string },
      context: GraphQLContext
    ) => {
      const variant = await context.services.shopifyUpsellProductVariant.getById(
        args.shopifyUpsellProductVariantId
      );
      await context.services.shopifyUpsellProductVariant.syncWithShopifyGraphql(variant);
      return true;
    },
  },
};

