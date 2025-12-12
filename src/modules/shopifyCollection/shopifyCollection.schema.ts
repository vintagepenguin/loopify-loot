export const shopifyCollectionTypeDefs = `
  extend type Query {
    shopifyCollection(id: ID!): ShopifyCollection
    shopifyCollections: [ShopifyCollection!]!
    shopifyCollectionsByShopifyStore(shopifyStoreId: ID!): [ShopifyCollection!]!
    shopifyCollectionByShopifyId(shopifyId: String!): ShopifyCollection
  }

  extend type Mutation {
    syncCollectionProducts(shopifyCollectionId: ID!): Boolean!
    updateCollectionFromShopifyApi(shopifyCollectionId: ID!): Boolean!
  }

  type ShopifyCollection {
    id: ID!
    shopifyStoreId: ID
    shopifyId: String
    title: String
    bodyHtml: String
    handle: String
    image: JSON
    productIds: JSON!
    uuid: String!
    collectionType: String
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore
    shopifyCollectionsProducts: [ShopifyCollectionsProduct!]!
    shopifyGid: String!
    imageUrl: String
    products: [ShopifyProduct!]!
    formattedTitle: String!
    upsellProductInCollection: Boolean!
  }
`;

