export const shopifyUpsellVariantRuleTypeDefs = `
  extend type Query {
    shopifyUpsellVariantRule(id: ID!): ShopifyUpsellVariantRule
    shopifyUpsellVariantRules: [ShopifyUpsellVariantRule!]!
    shopifyUpsellVariantRulesByShopifyStore(shopifyStoreId: ID!): [ShopifyUpsellVariantRule!]!
    shopifyUpsellVariantRulesByVariant(shopifyUpsellProductVariantId: ID!): [ShopifyUpsellVariantRule!]!
    checkVariantRule(shopifyUpsellVariantRuleId: ID!, cart: JSON!, shopifyUserId: ID): Boolean!
  }

  type ShopifyUpsellVariantRule {
    id: ID!
    shopifyUpsellProductVariantId: ID!
    shopifyStoreId: ID!
    ruleType: Int
    name: String
    metric: String
    value: String
    operator: String
    uuid: String
    priority: Int
    createdAt: String!
    updatedAt: String!
    shopifyUpsellProductVariant: ShopifyUpsellProductVariant!
    shopifyStore: ShopifyStore!
    checkRule(cart: JSON!, shopifyUserId: ID): Boolean!
  }
`;

