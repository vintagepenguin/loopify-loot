import { GraphQLContext } from '../index';

export const shopifyUpsellProductResolvers = {
  Query: {
    shopifyUpsellProduct: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellProduct.getById(args.id);
    },
    shopifyUpsellProducts: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellProduct.list();
    },
    shopifyUpsellProductByStore: async (
      _parent: any,
      args: { shopifyStoreId: string },
      context: GraphQLContext
    ) => {
      return context.services.shopifyUpsellProduct.getByShopifyStoreId(args.shopifyStoreId);
    },
  },
  ShopifyUpsellProduct: {
    id: (parent: any) => parent.id,
    shopifyStoreId: (parent: any) => parent.shopifyStoreId,
    shopifyProductId: (parent: any) => parent.shopifyProductId,
    creditBoostCents: (parent: any) => parent.creditBoostCents,
    creditBoostCurrency: (parent: any) => parent.creditBoostCurrency,
    isActive: (parent: any) => parent.isActive,
    shippingRefund: (parent: any) => parent.shippingRefund,
    freeShipping: (parent: any) => parent.freeShipping,
    initialHtmlTemplateId: (parent: any) => parent.initialHtmlTemplateId,
    reminderHtmlTemplateId: (parent: any) => parent.reminderHtmlTemplateId,
    creditBackDiscountEnabled: (parent: any) => parent.creditBackDiscountEnabled,
    earlyAccessInclusionEnabled: (parent: any) => parent.earlyAccessInclusionEnabled,
    productName: (parent: any) => parent.productName,
    discountTitle: (parent: any) => parent.discountTitle,
    productDescription: (parent: any) => parent.productDescription,
    discountImageUrl: (parent: any) => parent.discountImageUrl,
    rewardCodePrefix: (parent: any) => parent.rewardCodePrefix,
    discountAdvancedSettings: (parent: any) => parent.discountAdvancedSettings,
    shopifyMetafields: (parent: any) => parent.shopifyMetafields,
    customBenefits: (parent: any) => parent.customBenefits,
    discountIssuanceTiming: (parent: any) => parent.discountIssuanceTiming,
    discountIssuanceCustomIntervalDays: (parent: any) => parent.discountIssuanceCustomIntervalDays,
    discountExpirationIntervalDays: (parent: any) => parent.discountExpirationIntervalDays,
    cartToggleEnabled: (parent: any) => parent.cartToggleEnabled,
    shippingDiscountShopifyId: (parent: any) => parent.shippingDiscountShopifyId,
    shippingProtectionEnabled: (parent: any) => parent.shippingProtectionEnabled,
    carbonOffsetEnabled: (parent: any) => parent.carbonOffsetEnabled,
    programName: (parent: any) => parent.programName,
    productImageUrl: (parent: any) => parent.productImageUrl,
    productImageShopifyId: (parent: any) => parent.productImageShopifyId,
    discountType: (parent: any) => parent.discountType,
    discountPercentage: (parent: any) => parent.discountPercentage,
    freeShippingCountryCodes: (parent: any) => parent.freeShippingCountryCodes,
    exemptStateCodes: (parent: any) => parent.exemptStateCodes,
    priceCents: (parent: any) => parent.priceCents,
    customBenefitObjects: (parent: any) => parent.customBenefitObjects,
    upsellLocations: (parent: any) => parent.upsellLocations,
    offerStrategy: (parent: any) => parent.offerStrategy,
    disableLootEmails: (parent: any) => parent.disableLootEmails,
    checkboxEnabledByDefault: (parent: any) => parent.checkboxEnabledByDefault,
    freeShippingDescriptionOverride: (parent: any) => parent.freeShippingDescriptionOverride,
    creditBackDiscountDescriptionOverride: (parent: any) => parent.creditBackDiscountDescriptionOverride,
    earlyAccessDescriptionOverride: (parent: any) => parent.earlyAccessDescriptionOverride,
    shippingProtectionDescriptionOverride: (parent: any) => parent.shippingProtectionDescriptionOverride,
    eligibleShippingRates: (parent: any) => parent.eligibleShippingRates,
    freeShippingMaximumCostCents: (parent: any) => parent.freeShippingMaximumCostCents,
    vipMemberDurationDays: (parent: any) => parent.vipMemberDurationDays,
    freeShippingTitleOverride: (parent: any) => parent.freeShippingTitleOverride,
    creditBackDiscountTitleOverride: (parent: any) => parent.creditBackDiscountTitleOverride,
    earlyAccessTitleOverride: (parent: any) => parent.earlyAccessTitleOverride,
    shippingProtectionTitleOverride: (parent: any) => parent.shippingProtectionTitleOverride,
    disableWelcomeEmails: (parent: any) => parent.disableWelcomeEmails,
    disableAvailableEmails: (parent: any) => parent.disableAvailableEmails,
    disableExpirationEmails: (parent: any) => parent.disableExpirationEmails,
    makeNewDiscountsCombinable: (parent: any) => parent.makeNewDiscountsCombinable,
    freeShippingPosition: (parent: any) => parent.freeShippingPosition,
    creditBackDiscountPosition: (parent: any) => parent.creditBackDiscountPosition,
    earlyAccessPosition: (parent: any) => parent.earlyAccessPosition,
    shippingProtectionPosition: (parent: any) => parent.shippingProtectionPosition,
    perks: (parent: any) => parent.perks,
    lootBoxClickPreference: (parent: any) => parent.lootBoxClickPreference,
    useCollapsedLootBoxForMobile: (parent: any) => parent.useCollapsedLootBoxForMobile,
    isSubscriptionStore: (parent: any) => parent.isSubscriptionStore,
    subscriptionSellingPlanId: (parent: any) => parent.subscriptionSellingPlanId,
    subscriptionVariantId: (parent: any) => parent.subscriptionVariantId,
    autoApplyBoostDiscountsToCartAtCheckout: (parent: any) => parent.autoApplyBoostDiscountsToCartAtCheckout,
    useV2Extension: (parent: any) => parent.useV2Extension,
    autoAddDiscountsFromLink: (parent: any) => parent.autoAddDiscountsFromLink,
    autoAddDiscountsAtCheckout: (parent: any) => parent.autoAddDiscountsAtCheckout,
    returnWindow: (parent: any) => parent.returnWindow,
    alwaysShowReturnsInWallet: (parent: any) => parent.alwaysShowReturnsInWallet,
    allowOrderSearchByEmail: (parent: any) => parent.allowOrderSearchByEmail,
    useV2Cart: (parent: any) => parent.useV2Cart,
    cardCartImageUrl: (parent: any) => parent.cardCartImageUrl,
    boostCheckoutImageForDesktopUrl: (parent: any) => parent.boostCheckoutImageForDesktopUrl,
    boostCheckoutImageForMobileUrl: (parent: any) => parent.boostCheckoutImageForMobileUrl,
    boostCartImageForDesktopUrl: (parent: any) => parent.boostCartImageForDesktopUrl,
    boostCartImageForMobileUrl: (parent: any) => parent.boostCartImageForMobileUrl,
    useCardCartImage: (parent: any) => parent.useCardCartImage,
    boostCartImageUrlForCheckoutRemoveDesktop: (parent: any) => parent.boostCartImageUrlForCheckoutRemoveDesktop,
    boostCartImageUrlForCheckoutAddDesktop: (parent: any) => parent.boostCartImageUrlForCheckoutAddDesktop,
    v2CheckoutImageIsBlack: (parent: any) => parent.v2CheckoutImageIsBlack,
    boostCartImageUrlForCheckoutAddMobile: (parent: any) => parent.boostCartImageUrlForCheckoutAddMobile,
    boostCartImageUrlForCheckoutRemoveMobile: (parent: any) => parent.boostCartImageUrlForCheckoutRemoveMobile,
    modalImageUrl: (parent: any) => parent.modalImageUrl,
    useV2Modal: (parent: any) => parent.useV2Modal,
    returnShippingAndHandlingPriceCents: (parent: any) => parent.returnShippingAndHandlingPriceCents,
    boostWalletAdEnabled: (parent: any) => parent.boostWalletAdEnabled,
    boostWalletAdImageUrl: (parent: any) => parent.boostWalletAdImageUrl,
    boostWalletAdTitle: (parent: any) => parent.boostWalletAdTitle,
    boostWalletAdDescription: (parent: any) => parent.boostWalletAdDescription,
    boostWalletAdLink: (parent: any) => parent.boostWalletAdLink,
    useCheckoutPlusInCart: (parent: any) => parent.useCheckoutPlusInCart,
    imageForCheckoutPlusInCartUrl: (parent: any) => parent.imageForCheckoutPlusInCartUrl,
    checkoutPlusTitle: (parent: any) => parent.checkoutPlusTitle,
    checkoutPlusSubtitle: (parent: any) => parent.checkoutPlusSubtitle,
    filterOutUsersByTags: (parent: any) => parent.filterOutUsersByTags,
    tagsToFilterUsersOut: (parent: any) => parent.tagsToFilterUsersOut,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadById(parent.shopifyStoreId);
    },
    shopifyProduct: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyProduct.loadById(parent.shopifyProductId);
    },
    shopifyUpsellProductVariants: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProductVariant.getByShopifyUpsellProductId(parent.id);
    },
    creditBackPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.creditBackPerk(parent);
    },
    freeShippingPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.freeShippingPerk(parent);
    },
    shippingProtectionPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.shippingProtectionPerk(parent);
    },
    earlyAccessPerk: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.earlyAccessPerk(parent);
    },
    hasFreeShipping: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.hasFreeShipping(parent);
    },
    discountStartDate: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.shopifyUpsellProduct.discountStartDate(parent).toISOString();
    },
  },
  Query: {
    hasFreeShipping: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      return context.services.shopifyUpsellProduct.hasFreeShipping(product);
    },
  },
  Mutation: {
    setupUpsellProduct: async (
      _parent: any,
      args: { businessProfileId: string; params: any },
      context: GraphQLContext
    ) => {
      const businessProfile = await context.services.businessProfile.getById(args.businessProfileId);
      return context.services.shopifyUpsellProduct.setup({ businessProfile, ...args.params });
    },
    updateUpsellProductInShopify: async (
      _parent: any,
      args: { shopifyUpsellProductId: string; upsellProductInput: any },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      await context.services.shopifyUpsellProduct.updateInShopify(product, args.upsellProductInput);
      return await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
    },
    destroyUpsellProduct: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      await context.services.shopifyUpsellProduct.destroyUpsellProduct(product);
      return true;
    },
    createAutomaticShippingDiscount: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      return context.services.shopifyUpsellProduct.createAutomaticShippingDiscount(product);
    },
    destroyAutomaticShippingDiscount: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      await context.services.shopifyUpsellProduct.destroyAutomaticShippingDiscount(product);
      return true;
    },
    createPurchasedSegmentInShopify: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      await context.services.shopifyUpsellProduct.createPurchasedSegmentInShopify(product);
      return true;
    },
    syncUpsellProductWithShopify: async (
      _parent: any,
      args: { shopifyUpsellProductId: string },
      context: GraphQLContext
    ) => {
      const product = await context.services.shopifyUpsellProduct.getById(args.shopifyUpsellProductId);
      await context.services.shopifyUpsellProduct.syncWithShopifyGraphql(product);
      return true;
    },
  },
};

