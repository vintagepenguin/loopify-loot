export const shopifyWebhookTypeDefs = `
  extend type Query {
    shopifyWebhook(id: ID!): ShopifyWebhook
    shopifyWebhooks: [ShopifyWebhook!]!
    shopifyWebhooksByShopifyStore(shopifyStoreId: ID!): [ShopifyWebhook!]!
    shopifyWebhookByShopifyId(shopifyId: String!): ShopifyWebhook
  }

  extend type Mutation {
    createWebhookForStore(shopifyStoreId: ID!, topic: String!): ShopifyWebhook!
    syncWebhooksForStore(shopifyStoreId: ID!): Boolean!
    removeWebhookFromShopify(shopifyWebhookId: ID!): Boolean!
    createAllWebhooksForStore(shopifyStoreId: ID!): Boolean!
  }

  type ShopifyWebhook {
    id: ID!
    shopifyStoreId: ID!
    shopifyId: String!
    apiVersion: String!
    topic: String!
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore!
  }
`;

