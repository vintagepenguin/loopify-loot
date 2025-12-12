// GraphQL schema definitions for ShopifyStore
// This mirrors the Rails ShopifyStore model

export const shopifyStoreTypeDefs = `
  extend type Query {
    shopifyStore(id: ID!): ShopifyStore
    shopifyStores: [ShopifyStore!]!
    shopifyStoreByUuid(uuid: String!): ShopifyStore
    shopifyStoreByDomain(shopifyDomain: String!): ShopifyStore
    shopifyStoreByBusinessProfile(businessProfileId: ID!): ShopifyStore
    shopifyApiOrderCount(shopifyStoreId: ID!): Int!
    onlineStoreSalesChannelId(shopifyStoreId: ID!): String
    accessScopes(shopifyStoreId: ID!): [String!]!
    appEnabledOnTheme(shopifyStoreId: ID!): Boolean!
  }

  extend type Mutation {
    syncProducts(shopifyStoreId: ID!): Boolean!
    syncOrders(shopifyStoreId: ID!, syncOrdersMaximumDate: String, persist: Boolean, crawl: Boolean): Boolean!
    syncUsers(shopifyStoreId: ID!, nextPageInfo: String): Boolean!
    generateDiscount(shopifyStoreId: ID!, amountCents: Int!): ShopifyDiscount!
    createRecurringApplicationCharge(shopifyStoreId: ID!): String
    startSegmentSync(shopifyStoreId: ID!): Boolean!
    checkAppAgent(shopifyStoreId: ID!, staqAgentHeader: String!): Boolean!
    getAndStoreCurrencyCode(shopifyStoreId: ID!): Boolean!
    calculateHistoricalMetrics(shopifyStoreId: ID!): Boolean!
    getHistoricalOrders(shopifyStoreId: ID!, createdAtMin: String, createdAtMax: String): Boolean!
    getMissingOrderShopifyIds(shopifyStoreId: ID!, limit: Int, startDate: String): [String!]!
    syncMissingOrdersFromShopifyIds(shopifyStoreId: ID!, missingOrderIds: [String!]!): Boolean!
    uninstallAppFromStore(shopifyStoreId: ID!): Boolean!
    updateShopifyStoreAccessToken(shopifyStoreId: ID!, accessToken: String!): ShopifyStore!
  }

  type ShopifyStore {
    id: ID!
    businessProfileId: ID
    uuid: String!
    shopifyDomain: String!
    accessToken: String
    shopifyApplicationChargeId: String
    applicationAccepted: Boolean!
    finalizedTag: String!
    walletLastSeenAt: String
    productDealBlockLastSeenAt: String
    upsellLastSeenAt: String
    checkoutLastSeenAt: String
    currencyCode: String
    historicalOrderMetrics: JSON
    isSubscriptionStore: Boolean!
    firstTimeCustomersOnly: Boolean!
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile
    shopifyUpsellProduct: ShopifyUpsellProduct
    upsellCartToggleEnabled: Boolean
    clientTimeZone: String
    shopifyApiOrderCount: Int!
    onlineStoreSalesChannelId: String
    accessScopes: [String!]!
    appEnabledOnTheme: Boolean!
    shopifyUpsellProductVariantForSubscription: ShopifyUpsellProductVariant
  }

  scalar JSON
`;

