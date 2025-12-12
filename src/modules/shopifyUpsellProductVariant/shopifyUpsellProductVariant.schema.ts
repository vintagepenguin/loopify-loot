export const shopifyUpsellProductVariantTypeDefs = `
  extend type Query {
    shopifyUpsellProductVariant(id: ID!): ShopifyUpsellProductVariant
    shopifyUpsellProductVariants: [ShopifyUpsellProductVariant!]!
    shopifyUpsellProductVariantsByProduct(shopifyUpsellProductId: ID!): [ShopifyUpsellProductVariant!]!
  }

  extend type Mutation {
    createVariantFromInput(businessProfileId: ID!, createParams: JSON!): ShopifyUpsellProductVariant!
    updateVariantFromInput(shopifyUpsellProductVariantId: ID!, updateParams: JSON!): ShopifyUpsellProductVariant!
    destroyVariantInShopify(shopifyUpsellProductVariantId: ID!): Boolean!
    syncVariantWithShopify(shopifyUpsellProductVariantId: ID!): Boolean!
  }

  type ShopifyUpsellProductVariant {
    id: ID!
    shopifyUpsellProductId: ID!
    uuid: String!
    offerConditions: JSON
    perks: JSON!
    imageUrl: String
    imageShopifyId: String
    discountType: Int!
    discountAmountCents: Int
    discountPercentage: Int
    priceCents: Int
    shopifyVariantId: String
    shopifyProductId: String
    discountIssuanceTiming: Int!
    discountIssuanceCustomIntervalDays: Int
    discountExpirationIntervalDays: Int
    name: String
    description: String
    discountTitle: String
    rewardCodePrefix: String
    discountAdvancedSettings: JSON!
    shopifyMetafields: JSON!
    rawData: JSON
    fixedDiscountStartDate: String
    optionName: String!
    subscriptionVariantId: String
    sellingPlanId: String
    isForSubscriptionVariant: Boolean!
    boostSubtitle: String
    isOptionalBoost: Boolean!
    isFirstSubscription: Boolean!
    isSecondSubscription: Boolean!
    createdAt: String!
    updatedAt: String!
    shopifyUpsellProduct: ShopifyUpsellProduct!
    shopifyUpsellVariantRules: [ShopifyUpsellVariantRule!]!
    creditBackPerk: JSON
    earlyAccessPerk: JSON
    carbonOffsetPerk: JSON
    shippingProtectionPerk: JSON
    freeShippingPerk: JSON
    customPerks: [JSON!]!
    freeReturnsPerk: JSON
    discountStartDate: String!
    buildGenericUpsellAttributes: JSON!
    checkRules(cart: JSON!, userId: ID): Boolean!
  }
`;

