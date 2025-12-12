// GraphQL schema definitions for ShopifyUpsellProduct
// This mirrors the Rails ShopifyUpsellProduct model

export const shopifyUpsellProductTypeDefs = `
  extend type Query {
    shopifyUpsellProduct(id: ID!): ShopifyUpsellProduct
    shopifyUpsellProducts: [ShopifyUpsellProduct!]!
    shopifyUpsellProductByStore(shopifyStoreId: ID!): ShopifyUpsellProduct
    hasFreeShipping(shopifyUpsellProductId: ID!): Boolean!
  }

  extend type Mutation {
    setupUpsellProduct(businessProfileId: ID!, params: JSON!): ShopifyUpsellProduct!
    updateUpsellProductInShopify(shopifyUpsellProductId: ID!, upsellProductInput: JSON!): ShopifyUpsellProduct!
    destroyUpsellProduct(shopifyUpsellProductId: ID!): Boolean!
    createAutomaticShippingDiscount(shopifyUpsellProductId: ID!): String
    destroyAutomaticShippingDiscount(shopifyUpsellProductId: ID!): Boolean!
    createPurchasedSegmentInShopify(shopifyUpsellProductId: ID!): Boolean!
    syncUpsellProductWithShopify(shopifyUpsellProductId: ID!): Boolean!
  }

  type ShopifyUpsellProduct {
    id: ID!
    shopifyStoreId: ID!
    shopifyProductId: String!
    creditBoostCents: Int!
    creditBoostCurrency: String!
    isActive: Boolean!
    shippingRefund: Boolean!
    freeShipping: Boolean!
    initialHtmlTemplateId: ID
    reminderHtmlTemplateId: ID
    creditBackDiscountEnabled: Boolean!
    earlyAccessInclusionEnabled: Boolean!
    productName: String
    discountTitle: String
    productDescription: String
    discountImageUrl: String
    rewardCodePrefix: String
    discountAdvancedSettings: JSON
    shopifyMetafields: JSON
    customBenefits: JSON
    discountIssuanceTiming: DiscountIssuanceTiming!
    discountIssuanceCustomIntervalDays: Int
    discountExpirationIntervalDays: Int
    cartToggleEnabled: Boolean!
    shippingDiscountShopifyId: String
    shippingProtectionEnabled: Boolean!
    carbonOffsetEnabled: Boolean!
    programName: String
    productImageUrl: String
    productImageShopifyId: String
    discountType: Int!
    discountPercentage: Int
    freeShippingCountryCodes: JSON!
    exemptStateCodes: JSON!
    priceCents: Int
    customBenefitObjects: JSON!
    upsellLocations: JSON!
    offerStrategy: OfferStrategy!
    disableLootEmails: Boolean!
    checkboxEnabledByDefault: Boolean!
    freeShippingDescriptionOverride: String
    creditBackDiscountDescriptionOverride: String
    earlyAccessDescriptionOverride: String
    shippingProtectionDescriptionOverride: String
    eligibleShippingRates: JSON!
    freeShippingMaximumCostCents: Int
    vipMemberDurationDays: Int
    freeShippingTitleOverride: String
    creditBackDiscountTitleOverride: String
    earlyAccessTitleOverride: String
    shippingProtectionTitleOverride: String
    disableWelcomeEmails: Boolean!
    disableAvailableEmails: Boolean!
    disableExpirationEmails: Boolean!
    makeNewDiscountsCombinable: Boolean!
    freeShippingPosition: Int
    creditBackDiscountPosition: Int
    earlyAccessPosition: Int
    shippingProtectionPosition: Int
    perks: JSON!
    lootBoxClickPreference: LootBoxClickPreference!
    useCollapsedLootBoxForMobile: Boolean!
    isSubscriptionStore: Boolean!
    subscriptionSellingPlanId: String
    subscriptionVariantId: String
    autoApplyBoostDiscountsToCartAtCheckout: Boolean!
    useV2Extension: Boolean!
    autoAddDiscountsFromLink: Boolean!
    autoAddDiscountsAtCheckout: Boolean!
    returnWindow: Int!
    alwaysShowReturnsInWallet: Boolean!
    allowOrderSearchByEmail: Boolean!
    useV2Cart: Boolean!
    cardCartImageUrl: String
    boostCheckoutImageForDesktopUrl: String
    boostCheckoutImageForMobileUrl: String
    boostCartImageForDesktopUrl: String
    boostCartImageForMobileUrl: String
    useCardCartImage: Boolean!
    boostCartImageUrlForCheckoutRemoveDesktop: String
    boostCartImageUrlForCheckoutAddDesktop: String
    v2CheckoutImageIsBlack: Boolean!
    boostCartImageUrlForCheckoutAddMobile: String
    boostCartImageUrlForCheckoutRemoveMobile: String
    modalImageUrl: String
    useV2Modal: Boolean!
    returnShippingAndHandlingPriceCents: Int
    boostWalletAdEnabled: Boolean!
    boostWalletAdImageUrl: String
    boostWalletAdTitle: String
    boostWalletAdDescription: String
    boostWalletAdLink: String
    useCheckoutPlusInCart: Boolean!
    imageForCheckoutPlusInCartUrl: String
    checkoutPlusTitle: String
    checkoutPlusSubtitle: String
    filterOutUsersByTags: Boolean
    tagsToFilterUsersOut: String
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore!
    shopifyProduct: ShopifyProduct!
    shopifyUpsellProductVariants: [ShopifyUpsellProductVariant!]!
    creditBackPerk: JSON
    freeShippingPerk: JSON
    shippingProtectionPerk: JSON
    earlyAccessPerk: JSON
    hasFreeShipping: Boolean!
    discountStartDate: String!
  }

  enum DiscountIssuanceTiming {
    ORDER_PAID
    ORDER_FULFILLED
    CUSTOM_INTERVAL
  }

  enum OfferStrategy {
    UNLIMITED_PURCHASES
    ONE_TIME_PURCHASE
  }

  enum LootBoxClickPreference {
    TOGGLE
    BUTTON
  }

  scalar JSON
`;

