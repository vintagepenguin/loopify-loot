// GraphQL schema definitions for DiscountCombinesWith
// This mirrors the Rails DiscountCombinesWithType

export const discountCombinesWithTypeDefs = `
  type DiscountCombinesWith {
    order_discounts: Boolean!
    product_discounts: Boolean!
    shipping_discounts: Boolean!
  }
`;

