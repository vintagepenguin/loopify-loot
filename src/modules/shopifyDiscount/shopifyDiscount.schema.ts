export const shopifyDiscountTypeDefs = `
  extend type Query {
    shopifyDiscount(id: ID!): ShopifyDiscount
    shopifyDiscounts: [ShopifyDiscount!]!
    shopifyDiscountsByShopifyStore(shopifyStoreId: ID!): [ShopifyDiscount!]!
    shopifyDiscountsByUser(userId: ID!): [ShopifyDiscount!]!
    shopifyDiscountByCode(discountCode: String!): ShopifyDiscount
    getDiscountFromShopifyApi(shopifyDiscountId: ID!): JSON
  }

  extend type Mutation {
    generateDiscountCode(shopifyDiscountId: ID!, userIds: [ID!]): ShopifyDiscount!
    createUnlimitedUseDiscount(shopifyDiscountId: ID!, userIds: [ID!]): ShopifyDiscount!
    deleteDiscountInShopify(shopifyDiscountId: ID!): Boolean!
  }

  type ShopifyDiscount {
    id: ID!
    discountCode: String
    shopifyDiscountCodeId: String
    shopifyOrderId: String
    userId: ID
    shopifyStoreId: ID
    amountCents: Int
    uuid: String
    discountType: Int!
    deletedInShopify: Boolean!
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore
    user: User
    shopifyOrder: ShopifyOrder
    discount: Discount
    discountCodeNodeGid: String!
    getFromShopifyApi: JSON
  }
`;

