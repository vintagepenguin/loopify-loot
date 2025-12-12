export const shopifyProductViewTypeDefs = `
  extend type Query {
    shopifyProductView(id: ID!): ShopifyProductView
    shopifyProductViews: [ShopifyProductView!]!
    shopifyProductViewsByProduct(shopifyProductId: ID!): [ShopifyProductView!]!
  }

  type ShopifyProductView {
    id: ID!
    viewOnlyUserUuid: String!
    shopifyProductId: ID!
    variantId: String
    createdAt: String!
    updatedAt: String!
    shopifyProduct: ShopifyProduct!
  }
`;

