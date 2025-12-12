export const combinedDiscountEventTypeDefs = `
  extend type Query {
    combinedDiscountEvent(id: ID!): CombinedDiscountEvent
    combinedDiscountEvents: [CombinedDiscountEvent!]!
    combinedDiscountEventsByShopifyStore(shopifyStoreId: ID!): [CombinedDiscountEvent!]!
  }

  type CombinedDiscountEvent {
    id: ID!
    shopifyStoreId: ID
    discountNodeId: String
    discountType: String
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore
  }
`;

