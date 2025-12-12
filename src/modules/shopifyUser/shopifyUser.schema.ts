export const shopifyUserTypeDefs = `
  extend type Query {
    shopifyUser(id: ID!): ShopifyUser
    shopifyUsers: [ShopifyUser!]!
    shopifyUsersByShopifyStore(shopifyStoreId: ID!): [ShopifyUser!]!
    shopifyUsersByUser(userId: ID!): [ShopifyUser!]!
    shopifyUserByShopifyId(shopifyId: String!): ShopifyUser
  }

  extend type Mutation {
    createShopifyUser(email: String!, shopifyStoreId: ID!): ShopifyUser
    syncUserToKlaviyo(shopifyUserId: ID!): Boolean!
  }

  type ShopifyUser {
    id: ID!
    shopifyStoreId: ID!
    userId: ID!
    shopifyId: String!
    firstName: String
    acceptsMarketing: Boolean!
    uuid: String!
    emailOptedOut: Boolean!
    firstTimeUpsellPurchaseComplete: Boolean!
    vipExpiresAt: String
    integrationIds: JSON!
    isSubscriptionUser: Boolean!
    hasSecondSubscription: Boolean!
    hasFirstSubscription: Boolean!
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore!
    user: User!
    shopifySessions: [ShopifySession!]!
    email: String!
    shopifyGid: String!
    discounts: [Discount!]!
    klaviyoId: String
    omnisendId: String
    vipActive: Boolean!
    isStillASubscriptionUser: Boolean!
    stillHasSecondSubscription: Boolean!
    discountsFromSubscriptionVariantPurchase: [Discount!]!
    subscriptionFreeShippingDiscount: Discount
    subscriptionPercentOffDiscount: Discount
  }
`;

