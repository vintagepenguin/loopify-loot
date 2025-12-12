export const shopifyOrderTypeDefs = `
  extend type Query {
    shopifyOrder(id: ID!): ShopifyOrder
    shopifyOrders: [ShopifyOrder!]!
    shopifyOrdersByShopifyStore(shopifyStoreId: ID!): [ShopifyOrder!]!
    shopifyOrdersByUser(userId: ID!): [ShopifyOrder!]!
    shopifyOrdersByEmail(email: String!): [ShopifyOrder!]!
    shopifyOrderByShopifyId(shopifyId: String!): ShopifyOrder
  }

  extend type Mutation {
    addFinalizedTagToOrder(shopifyOrderId: ID!): Boolean!
    addStaqDiscountTagToOrder(shopifyOrderId: ID!): Boolean!
    fulfillUpsellProductOrder(shopifyOrderId: ID!): Boolean!
    updateOrderFromApi(shopifyOrderId: ID!): Boolean!
    processShopifyOrder(shopifyOrderId: ID!): Boolean!
  }

  type ShopifyOrder {
    id: ID!
    shopifyStoreId: ID!
    shopifyId: String!
    status: Int!
    subtotalCents: Int
    totalCents: Int
    email: String
    cancelledAt: String
    userId: ID!
    creationSource: String
    fulfillmentStatus: String
    discountCodeUsed: Boolean!
    finalizedAt: String
    rawData: JSON!
    ip: String
    userAgent: String
    productsCreated: Boolean!
    confirmationNumber: String
    shippingZipCode: String
    returnStatus: Int!
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore!
    user: User!
    orders: [Order!]!
    shopifySessions: [ShopifySession!]!
    shopifyDiscounts: [ShopifyDiscount!]!
    firstName: String
    shopifyProducts: [ShopifyProduct!]!
    shopifyGid: String!
    orderDiscountPercent: Int!
    orderOverDiscounted: Boolean!
    refundedUpsellProduct: Boolean!
    getVariantsFromLineItems: [JSON!]!
  }
`;

