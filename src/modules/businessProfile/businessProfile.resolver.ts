import { GraphQLContext } from '../index';

export const businessProfileResolvers = {
  Query: {
    businessProfile: async (
      _parent: any,
      args: { id: string },
      context: GraphQLContext
    ) => {
      return context.services.businessProfile.getById(args.id);
    },
    businessProfiles: async (
      _parent: any,
      _args: {},
      context: GraphQLContext
    ) => {
      return context.services.businessProfile.list();
    },
    businessProfileByUuid: async (
      _parent: any,
      args: { uuid: string },
      context: GraphQLContext
    ) => {
      return context.services.businessProfile.getByUuid(args.uuid);
    },
    businessProfileByShopifyDomain: async (
      _parent: any,
      args: { shopifyDomain: string },
      context: GraphQLContext
    ) => {
      return context.services.businessProfile.getByShopifyDomain(args.shopifyDomain);
    },
  },
  BusinessProfile: {
    id: (parent: any) => parent.id,
    userId: (parent: any) => parent.userId,
    uuid: (parent: any) => parent.uuid,
    username: (parent: any) => parent.username,
    displayName: (parent: any) => parent.displayName,
    formattedUsername: (parent: any) => parent.formattedUsername,
    email: (parent: any) => parent.email,
    website: (parent: any) => parent.website,
    avatarUrl: (parent: any) => parent.avatarUrl,
    settings: (parent: any) => parent.settings,
    paymentPreferences: (parent: any) => parent.paymentPreferences,
    apiSecretGeneratedAt: (parent: any) => parent.apiSecretGeneratedAt?.toISOString(),
    coverImageUrl: (parent: any) => parent.coverImageUrl,
    rewardsSettings: (parent: any) => parent.rewardsSettings,
    closedAt: (parent: any) => parent.closedAt?.toISOString(),
    feeSettings: (parent: any) => parent.feeSettings,
    isActive: (parent: any) => parent.isActive,
    autoCollectionAccepted: (parent: any) => parent.autoCollectionAccepted,
    tosAcceptedAt: (parent: any) => parent.tosAcceptedAt?.toISOString(),
    bio: (parent: any) => parent.bio,
    authlessInvoicesEnabled: (parent: any) => parent.authlessInvoicesEnabled,
    shopifyDomain: (parent: any) => parent.shopifyDomain,
    checkoutDisabled: (parent: any) => parent.checkoutDisabled,
    claimCode: (parent: any) => parent.claimCode,
    host: (parent: any) => parent.host,
    klaviyoApiKey: (parent: any) => parent.klaviyoApiKey,
    disabledAt: (parent: any) => parent.disabledAt?.toISOString(),
    installedApp: (parent: any) => parent.installedApp,
    internalBccEnabled: (parent: any) => parent.internalBccEnabled,
    addressOne: (parent: any) => parent.addressOne,
    addressTwo: (parent: any) => parent.addressTwo,
    sendlaneToken: (parent: any) => parent.sendlaneToken,
    attentiveToken: (parent: any) => parent.attentiveToken,
    defaultEmailSettings: (parent: any) => parent.defaultEmailSettings,
    adIdParameter: (parent: any) => parent.adIdParameter,
    extendDiscountDays: (parent: any) => parent.extendDiscountDays,
    usesStripe: (parent: any) => parent.usesStripe,
    stripeCustomerId: (parent: any) => parent.stripeCustomerId,
    postscriptToken: (parent: any) => parent.postscriptToken,
    omnisendApiKey: (parent: any) => parent.omnisendApiKey,
    sendlaneIntegrationToken: (parent: any) => parent.sendlaneIntegrationToken,
    sendlaneIntegrationSetupCompletedAt: (parent: any) => parent.sendlaneIntegrationSetupCompletedAt?.toISOString(),
    postscriptCustomEventSetupComplete: (parent: any) => parent.postscriptCustomEventSetupComplete,
    postscriptCustomEventSetupCompletedAt: (parent: any) => parent.postscriptCustomEventSetupCompletedAt?.toISOString(),
    attentiveCustomEventSetupComplete: (parent: any) => parent.attentiveCustomEventSetupComplete,
    attentiveCustomEventSetupCompletedAt: (parent: any) => parent.attentiveCustomEventSetupCompletedAt?.toISOString(),
    omnisendCustomEventSetupComplete: (parent: any) => parent.omnisendCustomEventSetupComplete,
    omnisendCustomEventSetupCompletedAt: (parent: any) => parent.omnisendCustomEventSetupCompletedAt?.toISOString(),
    sendlaneCustomEventSetupComplete: (parent: any) => parent.sendlaneCustomEventSetupComplete,
    cannotTurnBoostActiveWithoutCreditCard: (parent: any) => parent.cannotTurnBoostActiveWithoutCreditCard,
    clientTimeZone: (parent: any) => parent.clientTimeZone,
    constantContactAccessToken: (parent: any) => parent.constantContactAccessToken,
    constantContactRefreshToken: (parent: any) => parent.constantContactRefreshToken,
    constantContactContactCustomFields: (parent: any) => parent.constantContactContactCustomFields,
    pauseBoostTriggerEvent: (parent: any) => parent.pauseBoostTriggerEvent,
    pausedBoostTriggerEventAt: (parent: any) => parent.pausedBoostTriggerEventAt?.toISOString(),
    boostApiTriggerEventTime: (parent: any) => parent.boostApiTriggerEventTime?.toISOString(),
    billingIsPaused: (parent: any) => parent.billingIsPaused,
    boostIsActive: (parent: any) => parent.boostIsActive,
    autoAddBoostToCart: (parent: any) => parent.autoAddBoostToCart,
    hasReturnOptionForLootBox: (parent: any) => parent.hasReturnOptionForLootBox,
    hasV2CheckoutCartOptionsInLootBox: (parent: any) => parent.hasV2CheckoutCartOptionsInLootBox,
    allowedToOnboard: (parent: any) => parent.allowedToOnboard,
    hasOptionForCheckoutPlusInCart: (parent: any) => parent.hasOptionForCheckoutPlusInCart,
    usesUgcContent: (parent: any) => parent.usesUgcContent,
    ugcCreditAmountForPosting: (parent: any) => parent.ugcCreditAmountForPosting,
    ugcContentActive: (parent: any) => parent.ugcContentActive,
    tariffTitle: (parent: any) => parent.tariffTitle,
    tariffSubtitle: (parent: any) => parent.tariffSubtitle,
    tariffBoostPriceCents: (parent: any) => parent.tariffBoostPriceCents,
    tariffTaxActive: (parent: any) => parent.tariffTaxActive,
    tariffTaxProductId: (parent: any) => parent.tariffTaxProductId,
    tariffTaxProductVariantId: (parent: any) => parent.tariffTaxProductVariantId,
    autoAddTariffTax: (parent: any) => parent.autoAddTariffTax,
    autoSwitchTariffTaxToBoost: (parent: any) => parent.autoSwitchTariffTaxToBoost,
    usesTariffTax: (parent: any) => parent.usesTariffTax,
    hideTariffBoxAtCheckout: (parent: any) => parent.hideTariffBoxAtCheckout,
    showUserTagsFilterInMerchPortal: (parent: any) => parent.showUserTagsFilterInMerchPortal,
    autoAddPercent: (parent: any) => parent.autoAddPercent,
    hideLootboxInCart: (parent: any) => parent.hideLootboxInCart,
    showProductInCart: (parent: any) => parent.showProductInCart,
    createdAt: (parent: any) => parent.createdAt.toISOString(),
    updatedAt: (parent: any) => parent.updatedAt.toISOString(),
    user: async (parent: any, _args: {}, context: GraphQLContext) => {
      if (!parent.userId) return null;
      return context.loaders.user.loadById(parent.userId);
    },
    shopifyStore: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.loaders.shopifyStore.loadByBusinessProfileId(parent.id);
    },
    businessRelations: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.fastify.prisma.businessRelation.findMany({
        where: { businessProfileId: parent.id },
      });
    },
    discounts: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.discount.getByBusinessProfileId(parent.id);
    },
    orders: async (parent: any, _args: {}, context: GraphQLContext) => {
      return context.services.order.getByBusinessProfileId(parent.id);
    },
  },
};
