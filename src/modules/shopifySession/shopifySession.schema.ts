export const shopifySessionTypeDefs = `
  extend type Query {
    shopifySession(id: ID!): ShopifySession
    shopifySessions: [ShopifySession!]!
    shopifySessionsByShopifyStore(shopifyStoreId: ID!): [ShopifySession!]!
    shopifySessionsByUser(userId: ID!): [ShopifySession!]!
  }

  extend type Mutation {
    createShopifySession(
      shopifyStoreId: ID!
      userId: ID!
      shopifyUserId: ID!
      shopifyOrderId: ID
      orderId: ID
      shopifySessionToken: JSON
    ): ShopifySession!
  }

  type ShopifySession {
    id: ID!
    uuid: String!
    shopifyStoreId: ID!
    businessProfileId: ID!
    shopifyUserId: ID!
    userId: ID!
    shopifyId: String
    shopifySessionToken: JSON
    shopifyOrderId: ID
    orderId: ID
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore!
    businessProfile: BusinessProfile!
    shopifyUser: ShopifyUser!
    user: User!
    shopifyOrder: ShopifyOrder
    order: Order
  }
`;

