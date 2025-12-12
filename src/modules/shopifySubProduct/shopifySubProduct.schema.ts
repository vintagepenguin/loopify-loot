// GraphQL schema definitions for ShopifySubProduct
// This mirrors the Rails ShopifySubProductType

export const shopifySubProductTypeDefs = `
  type ShopifySubProduct {
    id: String!
    image: String
    price: Money
    title: String
    variant_id: String
  }
`;

