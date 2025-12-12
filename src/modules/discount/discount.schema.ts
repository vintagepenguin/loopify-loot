// GraphQL schema definitions for Discount
// This mirrors the Rails Discount model

export const discountTypeDefs = `
  extend type Query {
    discount(id: ID!): Discount
    discounts: [Discount!]!
    discountsByBusinessProfile(businessProfileId: ID!): [Discount!]!
    discountsByUser(userId: ID!): [Discount!]!
    discountsByOrder(orderId: ID!): [Discount!]!
  }

  type Discount {
    id: ID!
    shopifyDiscountId: String
    discountType: DiscountType
    discount_type: String!
    discountCode: String
    discount_code: String
    amountCents: Int
    amount: Money
    orderPercentage: Float
    order_percentage: Float
    expiresAt: String
    expires_at: String!
    redeemedAt: String
    orderId: ID
    businessProfileId: ID
    userId: ID
    airdropped: Boolean
    uuid: String!
    expired: Boolean!
    campaignId: ID
    productType: ProductType
    product_type: ProductType
    productId: String
    product_id: String
    productVariantIds: JSON
    product_variant_ids: [String!]!
    productVariants: [ShopifyProduct!]!
    product_variants: [ShopifyProduct!]!
    minimumPurchaseRequirements: JSON
    minimum_purchase_requirements: DiscountMinimumPurchaseRequirements
    combinesWith: JSON
    combines_with: DiscountCombinesWith
    availableAt: String!
    available_at: String!
    extendedAt: String
    extended_at: String
    deletedInExternalPlatform: Boolean!
    minimumPurchaseAmountCents: Int
    minimum_purchase_amount_cents: Int
    minimumQuantityOfItems: Int
    minimum_quantity_of_items: Int
    combinesWithProductDiscounts: Boolean!
    combines_with_product_discounts: Boolean!
    combinesWithOrderDiscounts: Boolean!
    combines_with_order_discounts: Boolean!
    combinesWithShippingDiscounts: Boolean!
    combines_with_shipping_discounts: Boolean!
    orderIdForBoostPurchased: ID
    lastSyncedWithShopifyAt: String
    createdInShopify: Boolean!
    createdInShopifyAt: String
    isFromSubscriptionVariantPurchase: Boolean!
    is_from_subscription_variant_purchase: Boolean!
    createdAt: String!
    updatedAt: String!
    businessProfile: BusinessProfile
    user: User
    order: Order
    shopifyDiscount: ShopifyDiscount
    image_url: String
    initiator_type: String
    specific_discount: SpecificDiscount
  }

  enum DiscountType {
    FIXED_AMOUNT
    PERCENTAGE
    FREE_SHIPPING
  }

  enum ProductType {
    COLLECTION
    PRODUCT
    SHOPIFY_COLLECTION
    SHOPIFY_PRODUCT
  }

  scalar JSON
`;

