// GraphQL schema definitions for SpecificDiscount
// This mirrors the Rails SpecificDiscountType

export const specificDiscountTypeDefs = `
  type SpecificDiscount {
    handle: String
    id: String
    image: String
    price: Money
    shopify_id: String
    sub_products: [ShopifySubProduct!]!
    title: String
    type: SpecificDiscountTypeEnum
  }

  enum SpecificDiscountTypeEnum {
    SHOPIFY_COLLECTION
    SHOPIFY_PRODUCT
  }
`;

