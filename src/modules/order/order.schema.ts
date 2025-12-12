// GraphQL schema definitions for Order
// This mirrors the Rails Order model

export const orderTypeDefs = `
  extend type Query {
    order(id: ID!): Order
    orders: [Order!]!
    ordersByBusinessProfile(businessProfileId: ID!): [Order!]!
    ordersByUser(userId: ID!): [Order!]!
    ordersByEmail(email: String!): [Order!]!
    orderByShopifyOrderId(shopifyOrderId: String!): Order
  }

  type Order {
    id: ID!
    shopifyOrderId: String
    userId: ID
    businessProfileId: ID!
    uuid: String
    subtotalCents: Int
    totalCents: Int
    subtotal: Money
    total: Money
    discountAmount: Money
    discount_amount: Money
    orderNumber: String
    order_number: String
    status: String
    shopifyId: String
    shopify_id: String
    staqDiscountUsed: Boolean!
    invoiceId: ID
    email: String
    emailAddress: String
    email_address: String
    orderPlacedAt: String!
    order_placed_at: String!
    creditEligible: Boolean!
    fulfilled: Boolean!
    churnBucket: Int
    upsellRevenueCents: BigInt!
    creditBackPercent: Float
    upsellCreditAmountCents: Int
    usedDiscountIds: JSON!
    purchasedShopifyUpsellVariantId: Int
    userPurchasedFromLootLink: Boolean!
    boostWasPurchased: Boolean!
    boostWasRedeemed: Boolean!
    walletDropWasRedeemed: Boolean!
    ignoreForUpsellTakeRate: Boolean!
    businessName: String
    subscriptionProductWasPurchased: Boolean!
    boostPerksAtTimeOfOrder: JSON!
    confirmationNumber: String
    shippingZipCode: String
    freeReturnIncluded: Boolean!
    returnProcessedWithLoot: Boolean!
    returnProcessedAt: String
    returnStarted: Boolean!
    firstSubscriptionWasPurchased: Boolean!
    secondSubscriptionWasPurchased: Boolean!
    createdAt: String!
    updatedAt: String!
    user: User
    businessProfile: BusinessProfile!
    discounts: [Discount!]!
    shopifyOrder: ShopifyOrder
    orderProducts: [OrderProduct!]!
    shopifySessions: [ShopifySession!]!
    paginated_shopify_products: ShopifyProductConnection
    shopify_products: ShopifyProductConnection
  }

  type ShopifyProductConnection {
    edges: [ShopifyProductEdge!]!
    pageInfo: PageInfo!
  }

  type ShopifyProductEdge {
    node: ShopifyProduct!
    cursor: String!
  }

  type PageInfo {
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
    startCursor: String
    endCursor: String
  }

  scalar JSON
  scalar BigInt
`;

