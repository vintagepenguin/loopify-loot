export const shopifyProductTypeDefs = `
  extend type Query {
    shopifyProduct(id: ID!): ShopifyProduct
    shopifyProducts: [ShopifyProduct!]!
    shopifyProductsByShopifyStore(shopifyStoreId: ID!): [ShopifyProduct!]!
    shopifyProductByShopifyId(shopifyId: String!): ShopifyProduct
  }

  extend type Mutation {
    syncProductWithShopify(shopifyProductId: ID!): Boolean!
    checkOnlineSalesChannels(shopifyProductId: ID!): Boolean!
    publishToOnlineSalesChannel(shopifyProductId: ID!): Boolean!
    updateVariantsInventoryQuantities(shopifyProductId: ID!): Boolean!
  }

  type ShopifyProduct {
    id: ID!
    shopifyStoreId: ID
    shopifyId: String!
    title: String
    bodyHtml: String
    handle: String
    status: String
    tags: String
    vendor: String
    images: JSON
    options: JSON
    variants: JSON
    uuid: String!
    rawData: JSON
    inOnlineSalesChannel: Boolean!
    metafields: JSON!
    variantsInventoryQuantities: JSON!
    createdAt: String!
    updatedAt: String!
    shopifyStore: ShopifyStore
    shopifyUpsellProduct: ShopifyUpsellProduct
    shopifyCollectionsProducts: [ShopifyCollectionsProduct!]!
    shopifyProductViews: [ShopifyProductView!]!
    shopifyGid: String!
    image(variantId: Int): String
    price(variantId: Int): Money
    variant(variantId: Int!): JSON
    subProducts: [ShopifyProduct!]!
    priceFromCountryCode(countryCode: String!): Money
    daysOfSupply(startDate: String, endDate: String): [JSON!]!
    weeksOfSupply(startDate: String, endDate: String): [JSON!]!
    monthsOfSupply(startDate: String, endDate: String): [JSON!]!
    inventoryRunOutDate(startDate: String, endDate: String): [JSON!]!
    excessInventoryQuantities(startDate: String!, endDate: String!, targetDaysOfInventory: Int!): [JSON!]!
  }

  # Money type is defined in money/money.schema.ts - removed duplicate definition
`;

