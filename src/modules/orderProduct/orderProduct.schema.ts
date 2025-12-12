export const orderProductTypeDefs = `
  extend type Query {
    orderProduct(id: ID!): OrderProduct
    orderProducts: [OrderProduct!]!
    orderProductsByOrder(orderId: ID!): [OrderProduct!]!
    orderProductsByBusinessProfile(businessProfileId: ID!): [OrderProduct!]!
    orderProductsByShopifyStore(shopifyStoreId: ID!): [OrderProduct!]!
  }

  type OrderProduct {
    id: ID!
    orderId: ID!
    businessProfileId: ID!
    shopifyStoreId: ID!
    userId: ID!
    shopifyOrderId: String!
    lineItemId: String!
    shopifyProductId: String
    shopifyVariantId: String
    sku: String
    title: String
    variantTitle: String
    quantity: Int
    price: Float
    totalDiscount: Float!
    taxable: Boolean!
    requiresShipping: Boolean!
    fulfillmentStatus: String
    vendor: String
    grams: Int
    taxLines: JSON!
    priceSet: JSON!
    preTaxPrice: Float
    createdAt: String!
    updatedAt: String!
    order: Order!
    businessProfile: BusinessProfile!
    shopifyStore: ShopifyStore!
    user: User!
  }
`;

