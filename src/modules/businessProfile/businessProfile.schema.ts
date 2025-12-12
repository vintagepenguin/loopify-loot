// GraphQL schema definitions for BusinessProfile
// This mirrors the Rails BusinessProfile model

export const businessProfileTypeDefs = `
  extend type Query {
    businessProfile(id: ID!): BusinessProfile
    businessProfiles: [BusinessProfile!]!
    businessProfileByUuid(uuid: String!): BusinessProfile
    businessProfileByShopifyDomain(shopifyDomain: String!): BusinessProfile
  }

  type BusinessProfile {
    id: ID!
    userId: ID
    uuid: String!
    username: String!
    displayName: String
    formattedUsername: String!
    email: String!
    website: String!
    avatarUrl: String
    settings: JSON
    paymentPreferences: JSON
    apiSecretGeneratedAt: String
    coverImageUrl: String
    rewardsSettings: JSON
    closedAt: String
    feeSettings: JSON
    isActive: Boolean!
    autoCollectionAccepted: Boolean!
    tosAcceptedAt: String
    bio: String
    authlessInvoicesEnabled: Boolean!
    shopifyDomain: String
    checkoutDisabled: Boolean!
    claimCode: String
    host: String
    klaviyoApiKey: String
    disabledAt: String
    installedApp: Boolean!
    internalBccEnabled: Boolean!
    addressOne: String
    addressTwo: String
    sendlaneToken: String
    attentiveToken: String
    defaultEmailSettings: JSON!
    adIdParameter: String
    extendDiscountDays: Int!
    usesStripe: Boolean!
    stripeCustomerId: String
    postscriptToken: String
    omnisendApiKey: String
    sendlaneIntegrationToken: String
    sendlaneIntegrationSetupCompletedAt: String
    postscriptCustomEventSetupComplete: Boolean!
    postscriptCustomEventSetupCompletedAt: String
    attentiveCustomEventSetupComplete: Boolean!
    attentiveCustomEventSetupCompletedAt: String
    omnisendCustomEventSetupComplete: Boolean!
    omnisendCustomEventSetupCompletedAt: String
    sendlaneCustomEventSetupComplete: Boolean!
    cannotTurnBoostActiveWithoutCreditCard: Boolean!
    clientTimeZone: String!
    constantContactAccessToken: String
    constantContactRefreshToken: String
    constantContactContactCustomFields: JSON!
    pauseBoostTriggerEvent: Boolean!
    pausedBoostTriggerEventAt: String
    boostApiTriggerEventTime: String
    billingIsPaused: Boolean!
    boostIsActive: Boolean!
    autoAddBoostToCart: Boolean!
    hasReturnOptionForLootBox: Boolean!
    hasV2CheckoutCartOptionsInLootBox: Boolean!
    allowedToOnboard: Boolean!
    hasOptionForCheckoutPlusInCart: Boolean!
    usesUgcContent: Boolean
    ugcCreditAmountForPosting: Float
    ugcContentActive: Boolean
    tariffTitle: String
    tariffSubtitle: String
    tariffBoostPriceCents: Int
    tariffTaxActive: Boolean
    tariffTaxProductId: String
    tariffTaxProductVariantId: String
    autoAddTariffTax: Boolean
    autoSwitchTariffTaxToBoost: Boolean
    usesTariffTax: Boolean
    hideTariffBoxAtCheckout: Boolean
    showUserTagsFilterInMerchPortal: Boolean
    autoAddPercent: Float
    hideLootboxInCart: Boolean
    showProductInCart: Boolean
    createdAt: String!
    updatedAt: String!
    user: User
    shopifyStore: ShopifyStore
    businessRelations: [BusinessRelation!]!
    discounts: [Discount!]!
    orders: [Order!]!
  }

  scalar JSON
`;
