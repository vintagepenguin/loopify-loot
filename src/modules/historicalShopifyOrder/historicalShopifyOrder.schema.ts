export const historicalShopifyOrderTypeDefs = `
  extend type Query {
    historicalShopifyOrder(id: ID!): HistoricalShopifyOrder
    historicalShopifyOrders: [HistoricalShopifyOrder!]!
    historicalShopifyOrdersByShopifyStore(shopifyStoreId: ID!): [HistoricalShopifyOrder!]!
  }

  type HistoricalShopifyOrder {
    id: ID!
    shopifyStoreId: ID
    shopifyId: String
    shopifyCustomerId: String
    totalCents: Int
    financialStatus: String
    orderPlacedAt: String
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore
  }
`;

