export const shopifyCollectionsProductTypeDefs = `
  extend type Query {
    shopifyCollectionsProduct(id: ID!): ShopifyCollectionsProduct
    shopifyCollectionsProducts: [ShopifyCollectionsProduct!]!
    shopifyCollectionsProductsByCollection(shopifyCollectionId: ID!): [ShopifyCollectionsProduct!]!
    shopifyCollectionsProductsByProduct(shopifyProductId: ID!): [ShopifyCollectionsProduct!]!
  }

  type ShopifyCollectionsProduct {
    id: ID!
    shopifyCollectionId: ID
    shopifyProductId: ID
    createdAt: String!
    updatedAt: String!
    shopifyCollection: ShopifyCollection
    shopifyProduct: ShopifyProduct
  }
`;

